import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { fmtMoney } from "@/lib/format";

export const Route = createFileRoute("/pharmacy-admin/")({
  component: Overview,
});

function Overview() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ medicines: 0, pendingOrders: 0, revenue: 0, prescriptions: 0 });
  const [pharmacy, setPharmacy] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: ph } = await supabase.from("pharmacies").select("*").eq("admin_id", user.id).maybeSingle();
      setPharmacy(ph);
      if (!ph) return;
      const [m, po, rev, pres] = await Promise.all([
        supabase.from("medicines").select("id", { count: "exact", head: true }).eq("pharmacy_id", ph.id),
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("pharmacy_id", ph.id).eq("status", "pending"),
        supabase.from("orders").select("total").eq("pharmacy_id", ph.id).in("status", ["confirmed","packed","shipped","delivered"]),
        supabase.from("prescriptions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      setStats({
        medicines: m.count ?? 0,
        pendingOrders: po.count ?? 0,
        revenue: (rev.data ?? []).reduce((s: number, r: any) => s + Number(r.total), 0),
        prescriptions: pres.count ?? 0,
      });
    })();
  }, [user]);

  if (!pharmacy) {
    return (
      <Card className="p-6">
        <h3 className="font-semibold">No pharmacy assigned</h3>
        <p className="text-sm text-muted-foreground mt-2">A super admin needs to create a pharmacy and assign you as its admin. Once that's done, this dashboard will activate.</p>
      </Card>
    );
  }

  const tiles = [
    { label: "Medicines", value: stats.medicines },
    { label: "Pending orders", value: stats.pendingOrders },
    { label: "Revenue", value: fmtMoney(stats.revenue) },
    { label: "Pending Rx reviews", value: stats.prescriptions },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{pharmacy.name}</h2>
        <p className="text-sm text-muted-foreground">Status: {pharmacy.status} · {pharmacy.location}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <div className="text-sm text-muted-foreground">{t.label}</div>
            <div className="text-2xl font-semibold mt-1">{t.value}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
