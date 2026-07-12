import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { fmtMoney } from "@/lib/format";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";

export const Route = createFileRoute("/super-admin/analytics")({
  component: Analytics,
});

const FULFILLED = ["confirmed", "packed", "shipped", "delivered"] as const;

function Analytics() {
  const [daily, setDaily] = useState<{ date: string; revenue: number; orders: number }[]>([]);
  const [topPharmacies, setTopPharmacies] = useState<{ name: string; revenue: number }[]>([]);
  const [topMedicines, setTopMedicines] = useState<{ name: string; qty: number }[]>([]);
  const [summary, setSummary] = useState({ revenue30: 0, orders30: 0, avg: 0 });

  useEffect(() => {
    (async () => {
      const since = new Date();
      since.setDate(since.getDate() - 29);
      since.setHours(0, 0, 0, 0);

      const { data: orders } = await supabase
        .from("orders")
        .select("id,total,status,pharmacy_id,created_at,pharmacies(name)")
        .in("status", FULFILLED)
        .gte("created_at", since.toISOString());

      const { data: items } = await supabase
        .from("order_items")
        .select("quantity,name_snapshot,order_id,orders!inner(status,created_at)")
        .in("orders.status", FULFILLED)
        .gte("orders.created_at", since.toISOString());

      // Build daily buckets
      const buckets = new Map<string, { revenue: number; orders: number }>();
      for (let i = 0; i < 30; i++) {
        const d = new Date(since);
        d.setDate(since.getDate() + i);
        buckets.set(d.toISOString().slice(0, 10), { revenue: 0, orders: 0 });
      }
      let totalRev = 0;
      (orders ?? []).forEach((o: any) => {
        const k = o.created_at.slice(0, 10);
        const b = buckets.get(k);
        if (b) {
          b.revenue += Number(o.total);
          b.orders += 1;
        }
        totalRev += Number(o.total);
      });
      setDaily(Array.from(buckets, ([date, v]) => ({ date: date.slice(5), ...v })));

      // Top pharmacies
      const pMap = new Map<string, number>();
      (orders ?? []).forEach((o: any) => {
        const name = o.pharmacies?.name ?? "Unknown";
        pMap.set(name, (pMap.get(name) ?? 0) + Number(o.total));
      });
      setTopPharmacies(
        Array.from(pMap, ([name, revenue]) => ({ name, revenue }))
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 8)
      );

      // Top medicines by qty
      const mMap = new Map<string, number>();
      (items ?? []).forEach((it: any) => {
        const name = it.name_snapshot ?? "Unknown";
        mMap.set(name, (mMap.get(name) ?? 0) + Number(it.quantity));
      });
      setTopMedicines(
        Array.from(mMap, ([name, qty]) => ({ name, qty }))
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 8)
      );

      const oc = orders?.length ?? 0;
      setSummary({ revenue30: totalRev, orders30: oc, avg: oc ? totalRev / oc : 0 });
    })();
  }, []);

  const tiles = [
    { l: "Revenue (30d)", v: fmtMoney(summary.revenue30) },
    { l: "Orders (30d)", v: summary.orders30 },
    { l: "Avg order value", v: fmtMoney(summary.avg) },
  ];

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-3 gap-4">
        {tiles.map((t) => (
          <Card key={t.l} className="p-5">
            <div className="text-sm text-muted-foreground">{t.l}</div>
            <div className="text-2xl font-semibold mt-1">{t.v}</div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h3 className="font-semibold mb-4">Revenue — last 30 days</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={daily}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: any) => fmtMoney(Number(v))} />
              <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold mb-4">Top pharmacies by revenue</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPharmacies} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={100} />
                <Tooltip formatter={(v: any) => fmtMoney(Number(v))} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold mb-4">Top medicines by units sold</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topMedicines} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={100} />
                <Tooltip />
                <Bar dataKey="qty" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
