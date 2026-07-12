import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

export const Route = createFileRoute("/pharmacy-admin/analytics")({
  component: Analytics,
});

const FULFILLED = ["confirmed", "packed", "shipped", "delivered"] as const;
const LOW_STOCK = 10;

function Analytics() {
  const { user } = useAuth();
  const [daily, setDaily] = useState<{ date: string; revenue: number; orders: number }[]>([]);
  const [topMeds, setTopMeds] = useState<{ name: string; qty: number; revenue: number }[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [summary, setSummary] = useState({ revenue30: 0, orders30: 0, avg: 0, pending: 0 });
  const [pharmacy, setPharmacy] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: ph } = await supabase
        .from("pharmacies")
        .select("*")
        .eq("admin_id", user.id)
        .maybeSingle();
      setPharmacy(ph);
      if (!ph) return;

      const since = new Date();
      since.setDate(since.getDate() - 29);
      since.setHours(0, 0, 0, 0);

      const [{ data: orders }, { data: items }, { data: meds }, { count: pending }] = await Promise.all([
        supabase
          .from("orders")
          .select("id,total,status,created_at")
          .eq("pharmacy_id", ph.id)
          .in("status", FULFILLED)
          .gte("created_at", since.toISOString()),
        supabase
          .from("order_items")
          .select("quantity,price_snapshot,name_snapshot,orders!inner(pharmacy_id,status,created_at)")
          .eq("orders.pharmacy_id", ph.id)
          .in("orders.status", FULFILLED)
          .gte("orders.created_at", since.toISOString()),
        supabase
          .from("medicines")
          .select("id,name,stock,price")
          .eq("pharmacy_id", ph.id)
          .lte("stock", LOW_STOCK)
          .order("stock", { ascending: true })
          .limit(20),
        supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("pharmacy_id", ph.id)
          .eq("status", "pending"),
      ]);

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

      const mMap = new Map<string, { qty: number; revenue: number }>();
      (items ?? []).forEach((it: any) => {
        const name = it.name_snapshot ?? "Unknown";
        const cur = mMap.get(name) ?? { qty: 0, revenue: 0 };
        cur.qty += Number(it.quantity);
        cur.revenue += Number(it.quantity) * Number(it.price_snapshot);
        mMap.set(name, cur);
      });
      setTopMeds(
        Array.from(mMap, ([name, v]) => ({ name, ...v }))
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 8)
      );

      setLowStock(meds ?? []);
      const oc = orders?.length ?? 0;
      setSummary({ revenue30: totalRev, orders30: oc, avg: oc ? totalRev / oc : 0, pending: pending ?? 0 });
    })();
  }, [user]);

  if (!pharmacy) {
    return (
      <Card className="p-6">
        <h3 className="font-semibold">No pharmacy assigned</h3>
        <p className="text-sm text-muted-foreground mt-2">Analytics will appear once a pharmacy is assigned to your account.</p>
      </Card>
    );
  }

  const tiles = [
    { l: "Revenue (30d)", v: fmtMoney(summary.revenue30) },
    { l: "Orders (30d)", v: summary.orders30 },
    { l: "Avg order value", v: fmtMoney(summary.avg) },
    { l: "Pending orders", v: summary.pending },
  ];

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <Card key={t.l} className="p-5">
            <div className="text-sm text-muted-foreground">{t.l}</div>
            <div className="text-2xl font-semibold mt-1">{t.v}</div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h3 className="font-semibold mb-4">Sales — last 30 days</h3>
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
          <h3 className="font-semibold mb-4">Top medicines by revenue</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topMeds} layout="vertical" margin={{ left: 40 }}>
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
          <h3 className="font-semibold mb-4">Low-stock alerts (≤ {LOW_STOCK})</h3>
          {lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">All medicines are above the low-stock threshold.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-auto">
              {lowStock.map((m) => (
                <div key={m.id} className="flex items-center justify-between border rounded px-3 py-2">
                  <div>
                    <div className="font-medium text-sm">{m.name}</div>
                    <div className="text-xs text-muted-foreground">{fmtMoney(m.price)}</div>
                  </div>
                  <Badge variant={m.stock === 0 ? "destructive" : "secondary"}>
                    {m.stock === 0 ? "Out of stock" : `${m.stock} left`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
