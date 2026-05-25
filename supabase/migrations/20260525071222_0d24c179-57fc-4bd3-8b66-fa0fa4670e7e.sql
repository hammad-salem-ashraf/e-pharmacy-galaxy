
-- Enums
CREATE TYPE public.order_status AS ENUM ('pending','confirmed','packed','shipped','delivered','cancelled');
CREATE TYPE public.payment_status AS ENUM ('unpaid','paid','refunded');
CREATE TYPE public.prescription_status AS ENUM ('pending','approved','rejected');

-- Medicines
CREATE TABLE public.medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES public.pharmacies(id) ON DELETE CASCADE,
  name text NOT NULL,
  generic_name text,
  brand text,
  category text,
  description text,
  price numeric(10,2) NOT NULL DEFAULT 0,
  stock integer NOT NULL DEFAULT 0,
  requires_prescription boolean NOT NULL DEFAULT false,
  image_url text,
  expiry_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_medicines_pharmacy ON public.medicines(pharmacy_id);
CREATE INDEX idx_medicines_name ON public.medicines(name);
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active medicines from approved pharmacies"
ON public.medicines FOR SELECT TO anon, authenticated
USING (is_active AND EXISTS (
  SELECT 1 FROM public.pharmacies p
  WHERE p.id = pharmacy_id AND p.status = 'approved'
));

CREATE POLICY "Pharmacy admin manages own medicines"
ON public.medicines FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = pharmacy_id AND p.admin_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = pharmacy_id AND p.admin_id = auth.uid()));

CREATE POLICY "Super admin manages medicines"
ON public.medicines FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER trg_medicines_updated BEFORE UPDATE ON public.medicines
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Cart
CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  medicine_id uuid NOT NULL REFERENCES public.medicines(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, medicine_id)
);
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own cart" ON public.cart_items FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Prescriptions
CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL,
  image_url text NOT NULL,
  notes text,
  status prescription_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patients manage own prescriptions" ON public.prescriptions FOR ALL TO authenticated
USING (patient_id = auth.uid()) WITH CHECK (patient_id = auth.uid());

CREATE POLICY "Pharmacy admin views all prescriptions" ON public.prescriptions FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'pharmacy_admin'));

CREATE POLICY "Pharmacy admin updates prescriptions" ON public.prescriptions FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(),'pharmacy_admin'));

CREATE POLICY "Super admin manages prescriptions" ON public.prescriptions FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'super_admin')) WITH CHECK (public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER trg_prescriptions_updated BEFORE UPDATE ON public.prescriptions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Orders
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL,
  pharmacy_id uuid NOT NULL REFERENCES public.pharmacies(id),
  status order_status NOT NULL DEFAULT 'pending',
  payment_status payment_status NOT NULL DEFAULT 'unpaid',
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  delivery_fee numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  delivery_address text NOT NULL,
  phone text,
  prescription_id uuid REFERENCES public.prescriptions(id),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_patient ON public.orders(patient_id);
CREATE INDEX idx_orders_pharmacy ON public.orders(pharmacy_id);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patients view own orders" ON public.orders FOR SELECT TO authenticated
USING (patient_id = auth.uid());
CREATE POLICY "Patients create own orders" ON public.orders FOR INSERT TO authenticated
WITH CHECK (patient_id = auth.uid());
CREATE POLICY "Pharmacy admin views own pharmacy orders" ON public.orders FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = pharmacy_id AND p.admin_id = auth.uid()));
CREATE POLICY "Pharmacy admin updates own pharmacy orders" ON public.orders FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = pharmacy_id AND p.admin_id = auth.uid()));
CREATE POLICY "Super admin manages orders" ON public.orders FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'super_admin')) WITH CHECK (public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Order items
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  medicine_id uuid REFERENCES public.medicines(id),
  name_snapshot text NOT NULL,
  price_snapshot numeric(10,2) NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View order items if can view order" ON public.order_items FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o WHERE o.id = order_id AND (
    o.patient_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = o.pharmacy_id AND p.admin_id = auth.uid())
    OR public.has_role(auth.uid(),'super_admin')
  )
));
CREATE POLICY "Patients insert items into own orders" ON public.order_items FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.patient_id = auth.uid()));

-- Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own notifications" ON public.notifications FOR SELECT TO authenticated
USING (user_id = auth.uid());
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid());
CREATE POLICY "Authenticated can create notifications" ON public.notifications FOR INSERT TO authenticated
WITH CHECK (true);

-- Storage bucket for prescriptions
INSERT INTO storage.buckets (id, name, public) VALUES ('prescriptions','prescriptions', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Patients upload own prescriptions" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'prescriptions' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Patients read own prescriptions" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'prescriptions' AND (
  auth.uid()::text = (storage.foldername(name))[1]
  OR public.has_role(auth.uid(),'pharmacy_admin')
  OR public.has_role(auth.uid(),'super_admin')
));
CREATE POLICY "Patients delete own prescriptions" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'prescriptions' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Medicines image storage bucket (public)
INSERT INTO storage.buckets (id, name, public) VALUES ('medicines','medicines', true)
ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Public read medicines images" ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'medicines');
CREATE POLICY "Pharmacy admins manage medicines images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'medicines' AND (public.has_role(auth.uid(),'pharmacy_admin') OR public.has_role(auth.uid(),'super_admin')));
CREATE POLICY "Pharmacy admins update medicines images" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'medicines' AND (public.has_role(auth.uid(),'pharmacy_admin') OR public.has_role(auth.uid(),'super_admin')));
CREATE POLICY "Pharmacy admins delete medicines images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'medicines' AND (public.has_role(auth.uid(),'pharmacy_admin') OR public.has_role(auth.uid(),'super_admin')));
