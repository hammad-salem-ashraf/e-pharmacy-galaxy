import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { fmtMoney } from "@/lib/format";

export const Route = createFileRoute("/super-admin/")({
  component: Overview,
});

function Overview() {
  const [s, setS] = useState({ pharmacies: 0, pendingPharmacies: 0, users: 0, medicines: 0, orders: 0, revenue: 0 });

  useEffect(() => {
    (async () => {
      const [ph, php, pr, me, or, rev] = await Promise.all([
        supabase.from("pharmacies").select("id", { count: "exact", head: true }),
        supabase.from("pharmacies").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("medicines").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("total").in("status", ["confirmed","packed","shipped","delivered"]),
      ]);
      setS({
        pharmacies: ph.count ?? 0,
        pendingPharmacies: php.count ?? 0,
        users: pr.count ?? 0,
        medicines: me.count ?? 0,
        orders: or.count ?? 0,
        revenue: (rev.data ?? []).reduce((a: number, r: any) => a + Number(r.total), 0),
      });
    })();
  }, []);

  const tiles = [
    { l: "Pharmacies", v: s.pharmacies },
    { l: "Pending approvals", v: s.pendingPharmacies },
    { l: "Users", v: s.users },
    { l: "Medicines", v: s.medicines },
    { l: "Total orders", v: s.orders },
    { l: "Network revenue", v: fmtMoney(s.revenue) },
  ];
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {tiles.map((t) => (
        <Card key={t.l} className="p-5">
          <div className="text-sm text-muted-foreground">{t.l}</div>
          <div className="text-2xl font-semibold mt-1">{t.v}</div>
        </Card>
      ))}
    </div>
  );
}
