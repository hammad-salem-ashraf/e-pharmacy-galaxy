import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/super-admin/users")({
  component: Users,
});

const ROLES = ["super_admin", "pharmacy_admin", "patient"] as const;

function Users() {
  const [users, setUsers] = useState<any[]>([]);
  const [roleMap, setRoleMap] = useState<Record<string, string[]>>({});

  const load = async () => {
    const { data: profiles } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    setUsers(profiles ?? []);
    const { data: roles } = await supabase.from("user_roles").select("user_id, role");
    const map: Record<string, string[]> = {};
    (roles ?? []).forEach((r: any) => { (map[r.user_id] ||= []).push(r.role); });
    setRoleMap(map);
  };
  useEffect(() => { load(); }, []);

  const addRole = async (user_id: string, role: string) => {
    const { error } = await supabase.from("user_roles").insert({ user_id, role: role as any });
    if (error) toast.error(error.message); else { toast.success("Role added"); load(); }
  };
  const removeRole = async (user_id: string, role: string) => {
    await supabase.from("user_roles").delete().eq("user_id", user_id).eq("role", role as any);
    load();
  };

  return (
    <Card>
      <Table>
        <TableHeader><TableRow>
          <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Roles</TableHead><TableHead>Add role</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id}>
              <TableCell><div className="font-medium">{u.full_name || "—"}</div><div className="text-xs text-muted-foreground">{u.id.slice(0,8)}</div></TableCell>
              <TableCell>{u.phone || "—"}</TableCell>
              <TableCell className="space-x-1">
                {(roleMap[u.id] ?? []).map((r) => (
                  <Badge key={r} variant="secondary" className="cursor-pointer" onClick={() => removeRole(u.id, r)} title="Click to remove">{r} ×</Badge>
                ))}
              </TableCell>
              <TableCell>
                <Select onValueChange={(v) => addRole(u.id, v)}>
                  <SelectTrigger className="h-8 w-40"><SelectValue placeholder="Add role" /></SelectTrigger>
                  <SelectContent>{ROLES.filter((r) => !(roleMap[u.id] ?? []).includes(r)).map((r) => <SelectItem key={r} value={r as string}>{r}</SelectItem>)}</SelectContent>
                </Select>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
