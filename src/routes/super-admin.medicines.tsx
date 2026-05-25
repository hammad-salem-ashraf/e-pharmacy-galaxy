import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmtMoney } from "@/lib/format";

export const Route = createFileRoute("/super-admin/medicines")({
  component: AllMedicines,
});

function AllMedicines() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    supabase.from("medicines").select("*, pharmacy:pharmacies(name)").order("created_at", { ascending: false }).limit(200).then(({ data }) => setItems(data ?? []));
  }, []);
  return (
    <Card>
      <Table>
        <TableHeader><TableRow>
          <TableHead>Name</TableHead><TableHead>Pharmacy</TableHead><TableHead>Price</TableHead><TableHead>Stock</TableHead><TableHead>Status</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {items.map((m) => (
            <TableRow key={m.id}>
              <TableCell><div className="font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{m.brand || m.generic_name}</div></TableCell>
              <TableCell>{m.pharmacy?.name}</TableCell>
              <TableCell>{fmtMoney(m.price)}</TableCell>
              <TableCell>{m.stock}</TableCell>
              <TableCell>{m.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Inactive</Badge>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
