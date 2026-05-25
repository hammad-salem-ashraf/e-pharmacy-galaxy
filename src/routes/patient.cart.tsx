import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { fmtMoney } from "@/lib/format";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/patient/cart")({
  component: Cart,
});

type Row = {
  id: string;
  quantity: number;
  medicine: {
    id: string;
    name: string;
    price: number;
    stock: number;
    pharmacy_id: string;
    requires_prescription: boolean;
    image_url: string | null;
  };
};

function Cart() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("cart_items")
      .select("id, quantity, medicine:medicines(id,name,price,stock,pharmacy_id,requires_prescription,image_url)")
      .eq("user_id", user.id);
    if (error) toast.error(error.message);
    setRows((data ?? []).filter((r: any) => r.medicine) as Row[]);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const updateQty = async (id: string, q: number) => {
    if (q <= 0) return removeItem(id);
    await supabase.from("cart_items").update({ quantity: q }).eq("id", id);
    load();
  };
  const removeItem = async (id: string) => {
    await supabase.from("cart_items").delete().eq("id", id);
    load();
  };

  const subtotal = rows.reduce((s, r) => s + Number(r.medicine.price) * r.quantity, 0);

  // Group by pharmacy → one order per pharmacy
  const byPharmacy = rows.reduce<Record<string, Row[]>>((acc, r) => {
    (acc[r.medicine.pharmacy_id] ||= []).push(r);
    return acc;
  }, {});

  const checkout = async () => {
    if (!user || rows.length === 0) return;
    if (!address.trim()) return toast.error("Delivery address is required");
    setPlacing(true);

    try {
      for (const [pharmacy_id, items] of Object.entries(byPharmacy)) {
        const sub = items.reduce((s, r) => s + Number(r.medicine.price) * r.quantity, 0);
        const { data: order, error } = await supabase
          .from("orders")
          .insert({
            patient_id: user.id,
            pharmacy_id,
            subtotal: sub,
            total: sub,
            delivery_address: address,
            phone,
            notes,
          })
          .select()
          .single();
        if (error) throw error;
        const orderItems = items.map((r) => ({
          order_id: order.id,
          medicine_id: r.medicine.id,
          name_snapshot: r.medicine.name,
          price_snapshot: r.medicine.price,
          quantity: r.quantity,
        }));
        const { error: oiErr } = await supabase.from("order_items").insert(orderItems);
        if (oiErr) throw oiErr;
        // decrement stock
        for (const r of items) {
          await supabase.from("medicines").update({ stock: r.medicine.stock - r.quantity }).eq("id", r.medicine.id);
        }
      }
      await supabase.from("cart_items").delete().eq("user_id", user.id);
      toast.success("Order placed!");
      navigate({ to: "/patient/orders" });
    } catch (e: any) {
      toast.error(e.message ?? "Checkout failed");
    } finally {
      setPlacing(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (rows.length === 0)
    return <p className="text-sm text-muted-foreground text-center py-12">Your cart is empty.</p>;

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-3">
        {rows.map((r) => (
          <Card key={r.id} className="p-4 flex items-center gap-4">
            <div className="h-16 w-16 rounded bg-muted overflow-hidden flex-shrink-0">
              {r.medicine.image_url && <img src={r.medicine.image_url} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="flex-1">
              <div className="font-medium">{r.medicine.name}</div>
              <div className="text-sm text-muted-foreground">{fmtMoney(r.medicine.price)} each</div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" onClick={() => updateQty(r.id, r.quantity - 1)}><Minus className="h-3 w-3" /></Button>
              <span className="w-8 text-center">{r.quantity}</span>
              <Button size="icon" variant="outline" onClick={() => updateQty(r.id, r.quantity + 1)} disabled={r.quantity >= r.medicine.stock}><Plus className="h-3 w-3" /></Button>
            </div>
            <div className="w-20 text-right font-semibold">{fmtMoney(Number(r.medicine.price) * r.quantity)}</div>
            <Button size="icon" variant="ghost" onClick={() => removeItem(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </Card>
        ))}
      </div>

      <Card className="p-5 space-y-4 h-fit">
        <h3 className="font-semibold">Checkout</h3>
        <div className="space-y-2">
          <Label>Delivery address *</Label>
          <Textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, postcode" />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contact number" />
        </div>
        <div className="space-y-2">
          <Label>Notes</Label>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </div>
        <div className="flex justify-between border-t pt-3 font-semibold">
          <span>Total</span><span>{fmtMoney(subtotal)}</span>
        </div>
        <Button className="w-full" onClick={checkout} disabled={placing}>
          {placing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Place order"}
        </Button>
        {Object.keys(byPharmacy).length > 1 && (
          <p className="text-xs text-muted-foreground">Items from {Object.keys(byPharmacy).length} pharmacies will be split into separate orders.</p>
        )}
      </Card>
    </div>
  );
}
