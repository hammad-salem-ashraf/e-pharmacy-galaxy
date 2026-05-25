import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmtMoney } from "@/lib/format";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/pharmacy-admin/medicines")({
  component: Medicines,
});

type Med = {
  id?: string;
  name: string;
  generic_name: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  requires_prescription: boolean;
  image_url: string;
  is_active: boolean;
};

const empty: Med = { name: "", generic_name: "", brand: "", category: "", description: "", price: 0, stock: 0, requires_prescription: false, image_url: "", is_active: true };

function Medicines() {
  const { user } = useAuth();
  const [pharmacyId, setPharmacyId] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Med>(empty);

  const load = async () => {
    if (!user) return;
    const { data: ph } = await supabase.from("pharmacies").select("id").eq("admin_id", user.id).maybeSingle();
    if (!ph) return;
    setPharmacyId(ph.id);
    const { data } = await supabase.from("medicines").select("*").eq("pharmacy_id", ph.id).order("created_at", { ascending: false });
    setItems(data ?? []);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const save = async () => {
    if (!pharmacyId) return;
    const payload = { ...form, pharmacy_id: pharmacyId, price: Number(form.price), stock: Number(form.stock) };
    const { error } = form.id
      ? await supabase.from("medicines").update(payload).eq("id", form.id)
      : await supabase.from("medicines").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    setOpen(false); setForm(empty); load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this medicine?")) return;
    await supabase.from("medicines").delete().eq("id", id);
    load();
  };

  if (!pharmacyId) return <p className="text-sm text-muted-foreground">No pharmacy assigned.</p>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <h3 className="font-semibold">Inventory ({items.length})</h3>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1" /> Add medicine</Button></DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-auto">
            <DialogHeader><DialogTitle>{form.id ? "Edit" : "Add"} medicine</DialogTitle></DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Generic name</Label><Input value={form.generic_name} onChange={(e) => setForm({ ...form, generic_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Brand</Label><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
              <div className="space-y-1"><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
              <div className="space-y-1"><Label>Image URL</Label><Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} /></div>
              <div className="space-y-1"><Label>Price</Label><Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label>Stock</Label><Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></div>
              <div className="space-y-1 sm:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <div className="flex items-center gap-2"><Switch checked={form.requires_prescription} onCheckedChange={(v) => setForm({ ...form, requires_prescription: v })} /><Label>Requires prescription</Label></div>
              <div className="flex items-center gap-2"><Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} /><Label>Active</Label></div>
            </div>
            <Button onClick={save} disabled={!form.name}>Save</Button>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Price</TableHead><TableHead>Stock</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.brand || m.generic_name}</div>
                </TableCell>
                <TableCell>{m.category || "—"}</TableCell>
                <TableCell>{fmtMoney(m.price)}</TableCell>
                <TableCell>{m.stock}</TableCell>
                <TableCell>
                  {m.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                  {m.requires_prescription && <Badge variant="outline" className="ml-1">Rx</Badge>}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  <Button size="icon" variant="ghost" onClick={() => { setForm({ ...m }); setOpen(true); }}><Pencil className="h-3 w-3" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(m.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No medicines yet. Add your first product.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
