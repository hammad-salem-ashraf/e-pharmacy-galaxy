
-- 1. get_user_roles: revoke from authenticated + add self/admin check
REVOKE EXECUTE ON FUNCTION public.get_user_roles(uuid) FROM authenticated, anon, public;

CREATE OR REPLACE FUNCTION public.get_user_roles(_user_id uuid)
RETURNS SETOF app_role
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  IF _user_id <> auth.uid() AND NOT public.has_role(auth.uid(), 'super_admin') THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT role FROM public.user_roles WHERE user_id = _user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_roles(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_roles(uuid) TO authenticated;

-- 2. user_roles: explicit restrictive policy — only super admins may insert/update/delete
--    (handle_new_user trigger is SECURITY DEFINER and bypasses RLS for initial patient role)
CREATE POLICY "Only super admins may write roles"
ON public.user_roles AS RESTRICTIVE
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'super_admin'))
WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- 3. prescriptions: restrict pharmacy admin to prescriptions used in their own pharmacy's orders
DROP POLICY IF EXISTS "Pharmacy admin views all prescriptions" ON public.prescriptions;
DROP POLICY IF EXISTS "Pharmacy admin updates prescriptions" ON public.prescriptions;

CREATE POLICY "Pharmacy admin views own pharmacy prescriptions"
ON public.prescriptions FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  JOIN public.pharmacies p ON p.id = o.pharmacy_id
  WHERE o.prescription_id = prescriptions.id AND p.admin_id = auth.uid()
));

CREATE POLICY "Pharmacy admin updates own pharmacy prescriptions"
ON public.prescriptions FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  JOIN public.pharmacies p ON p.id = o.pharmacy_id
  WHERE o.prescription_id = prescriptions.id AND p.admin_id = auth.uid()
));

-- 4. pharmacies license_no: restrict public policy to non-sensitive columns via role separation.
--    Simplest: keep only authenticated readers see full row; anonymous readers see a safe view.
DROP POLICY IF EXISTS "Public can view approved pharmacies" ON public.pharmacies;

CREATE POLICY "Authenticated view approved pharmacies"
ON public.pharmacies FOR SELECT TO authenticated
USING (status = 'approved');

CREATE OR REPLACE VIEW public.public_pharmacies
WITH (security_invoker = true) AS
SELECT id, name, location, status, created_at
FROM public.pharmacies
WHERE status = 'approved';

GRANT SELECT ON public.public_pharmacies TO anon, authenticated;

-- 5. medicines storage bucket: enforce {pharmacy_id}/... path ownership; drop broad listing policy
DROP POLICY IF EXISTS "Pharmacy admins manage medicines images" ON storage.objects;
DROP POLICY IF EXISTS "Pharmacy admins update medicines images" ON storage.objects;
DROP POLICY IF EXISTS "Pharmacy admins delete medicines images" ON storage.objects;
DROP POLICY IF EXISTS "Public read medicines images" ON storage.objects;

CREATE POLICY "Pharmacy admin uploads own medicines images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'medicines'
  AND (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.pharmacies p
      WHERE p.admin_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);

CREATE POLICY "Pharmacy admin updates own medicines images"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'medicines'
  AND (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.pharmacies p
      WHERE p.admin_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);

CREATE POLICY "Pharmacy admin deletes own medicines images"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'medicines'
  AND (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (
      SELECT 1 FROM public.pharmacies p
      WHERE p.admin_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);
-- Public read: bucket is public, direct URLs still work; no SELECT policy so listing is blocked.

-- 6. order price integrity: server-side triggers that recompute price_snapshot and totals
CREATE OR REPLACE FUNCTION public.enforce_order_item_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE m record;
BEGIN
  IF NEW.medicine_id IS NULL THEN
    RAISE EXCEPTION 'order_items.medicine_id is required';
  END IF;
  SELECT price, name, pharmacy_id, is_active, stock INTO m
    FROM public.medicines WHERE id = NEW.medicine_id;
  IF NOT FOUND OR NOT m.is_active THEN
    RAISE EXCEPTION 'Medicine not available';
  END IF;
  IF NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Invalid quantity';
  END IF;
  NEW.price_snapshot := m.price;
  NEW.name_snapshot := m.name;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_order_item_price() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_order_item_price ON public.order_items;
CREATE TRIGGER trg_enforce_order_item_price
BEFORE INSERT OR UPDATE ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_item_price();

CREATE OR REPLACE FUNCTION public.recompute_order_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE oid uuid; s numeric;
BEGIN
  oid := COALESCE(NEW.order_id, OLD.order_id);
  SELECT COALESCE(SUM(price_snapshot * quantity), 0) INTO s
    FROM public.order_items WHERE order_id = oid;
  UPDATE public.orders
    SET subtotal = s,
        total = s + COALESCE(delivery_fee, 0)
    WHERE id = oid;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.recompute_order_totals() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_recompute_order_totals ON public.order_items;
CREATE TRIGGER trg_recompute_order_totals
AFTER INSERT OR UPDATE OR DELETE ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.recompute_order_totals();

-- Also normalize delivery_fee/total on orders row itself (prevent negative fees / totals mismatch)
CREATE OR REPLACE FUNCTION public.enforce_order_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.delivery_fee IS NULL OR NEW.delivery_fee < 0 THEN
    NEW.delivery_fee := 0;
  END IF;
  -- always start at 0; recompute trigger will fill after items inserted
  IF TG_OP = 'INSERT' THEN
    NEW.subtotal := 0;
    NEW.total := COALESCE(NEW.delivery_fee, 0);
    NEW.status := 'pending';
    NEW.payment_status := 'unpaid';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_order_defaults() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_order_defaults ON public.orders;
CREATE TRIGGER trg_enforce_order_defaults
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_order_defaults();
