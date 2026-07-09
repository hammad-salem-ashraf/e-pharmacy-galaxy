
-- Messages table for order chat
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_order ON public.messages(order_id, created_at);

GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Only patient or pharmacy admin on an order can read/send
CREATE POLICY "order participants can read messages"
ON public.messages FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
    AND (o.patient_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = o.pharmacy_id AND p.admin_id = auth.uid()))
  )
);

CREATE POLICY "order participants can send messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
    AND (o.patient_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.pharmacies p WHERE p.id = o.pharmacy_id AND p.admin_id = auth.uid()))
  )
);

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

-- Allow inserting notifications for other users via triggers (SECURITY DEFINER helpers)
-- Trigger: notify pharmacy admin on new order
CREATE OR REPLACE FUNCTION public.notify_new_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE admin uuid;
BEGIN
  SELECT admin_id INTO admin FROM public.pharmacies WHERE id = NEW.pharmacy_id;
  IF admin IS NOT NULL THEN
    INSERT INTO public.notifications(user_id, title, body)
    VALUES (admin, 'New order', 'Order #' || substr(NEW.id::text,1,8) || ' received');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_notify_new_order
AFTER INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_new_order();

-- Trigger: notify patient on status change
CREATE OR REPLACE FUNCTION public.notify_order_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.notifications(user_id, title, body)
    VALUES (NEW.patient_id, 'Order update', 'Order #' || substr(NEW.id::text,1,8) || ' is now ' || NEW.status);
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_notify_order_status
AFTER UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_order_status();

-- Trigger: notify patient on prescription review
CREATE OR REPLACE FUNCTION public.notify_prescription_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','rejected') THEN
    INSERT INTO public.notifications(user_id, title, body)
    VALUES (NEW.patient_id, 'Prescription ' || NEW.status, COALESCE(NEW.review_notes,'Your prescription was ' || NEW.status));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_notify_prescription_review
AFTER UPDATE ON public.prescriptions
FOR EACH ROW EXECUTE FUNCTION public.notify_prescription_review();

-- Trigger: notify counterparty on new message
CREATE OR REPLACE FUNCTION public.notify_new_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o record; recipient uuid;
BEGIN
  SELECT patient_id, pharmacy_id INTO o FROM public.orders WHERE id = NEW.order_id;
  IF NEW.sender_id = o.patient_id THEN
    SELECT admin_id INTO recipient FROM public.pharmacies WHERE id = o.pharmacy_id;
  ELSE
    recipient := o.patient_id;
  END IF;
  IF recipient IS NOT NULL AND recipient <> NEW.sender_id THEN
    INSERT INTO public.notifications(user_id, title, body)
    VALUES (recipient, 'New message', 'Order #' || substr(NEW.order_id::text,1,8) || ': ' || left(NEW.body, 80));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_notify_new_message
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.notify_new_message();
