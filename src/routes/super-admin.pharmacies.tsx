import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/super-admin/pharmacies")({
  component: Pharmacies,
});

function Pharmacies() {
  const [items, setItems] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", location: "", license_no: "", admin_id: "" });

  const load = async () => {
    const { data } = await supabase.from("pharmacies").select("*").order("created_at", { ascending: false });
    setItems(data ?? []);
    const { data: u } = await supabase.from("profiles").select("id, full_name");
    setUsers(u ?? []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name) return toast.error("Name required");
    const payload: any = { name: form.name, location: form.location, license_no: form.license_no };
    if (form.admin_id) payload.admin_id = form.admin_id;
    const { data: ph, error } = await supabase.from("pharmacies").insert(payload).select().single();
    if (error) return toast.error(error.message);
    // assign role
    if (form.admin_id) {
      await supabase.from("user_roles").insert({ user_id: form.admin_id, role: "pharmacy_admin", pharmacy_id: ph.id });
    }
    toast.success("Pharmacy created");
    setOpen(false); setForm({ name: "", location: "", license_no: "", admin_id: "" }); load();
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("pharmacies").update({ status: status as any }).eq("id", id);
    load();
  };
  const assignAdmin = async (ph: any, admin_id: string) => {
    if (!admin_id) return;
    await supabase.from("pharmacies").update({ admin_id }).eq("id", ph.id);
    await supabase.from("user_roles").insert({ user_id: admin_id, role: "pharmacy_admin", pharmacy_id: ph.id }).then(() => {});
    toast.success("Admin assigned"); load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <h3 className="font-semibold">Pharmacies ({items.length})</h3>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1" /> New pharmacy</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New pharmacy</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
              <div className="space-y-1"><Label>License #</Label><Input value={form.license_no} onChange={(e) => setForm({ ...form, license_no: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>Assign admin (optional)</Label>
                <Select value={form.admin_id} onValueChange={(v) => setForm({ ...form, admin_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Pick a user" /></SelectTrigger>
                  <SelectContent>{users.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name || u.id.slice(0,8)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button onClick={create} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Name</TableHead><TableHead>License</TableHead><TableHead>Location</TableHead><TableHead>Admin</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell>{p.license_no || "—"}</TableCell>
                <TableCell>{p.location || "—"}</TableCell>
                <TableCell>
                  {p.admin_id ? (
                    <span className="text-xs">{users.find((u) => u.id === p.admin_id)?.full_name || p.admin_id.slice(0,8)}</span>
                  ) : (
                    <Select onValueChange={(v) => assignAdmin(p, v)}>
                      <SelectTrigger className="h-8 w-32"><SelectValue placeholder="Assign" /></SelectTrigger>
                      <SelectContent>{users.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name || u.id.slice(0,8)}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell><Badge variant={p.status === "approved" ? "default" : p.status === "suspended" ? "destructive" : "secondary"}>{p.status}</Badge></TableCell>
                <TableCell className="text-right space-x-1">
                  {p.status !== "approved" && <Button size="sm" onClick={() => updateStatus(p.id, "approved")}>Approve</Button>}
                  {p.status !== "suspended" && <Button size="sm" variant="outline" onClick={() => updateStatus(p.id, "suspended")}>Suspend</Button>}
                </TableCell>
              </TableRow>
            ))}
            {items.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No pharmacies yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
