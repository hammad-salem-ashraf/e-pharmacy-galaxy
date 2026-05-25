import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Search, ShoppingCart, ClipboardList, Upload } from "lucide-react";

export const Route = createFileRoute("/patient/")({
  component: Overview,
});

function Overview() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ orders: 0, cart: 0, prescriptions: 0 });

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [o, c, p] = await Promise.all([
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("patient_id", user.id),
        supabase.from("cart_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("prescriptions").select("id", { count: "exact", head: true }).eq("patient_id", user.id),
      ]);
      setStats({ orders: o.count ?? 0, cart: c.count ?? 0, prescriptions: p.count ?? 0 });
    })();
  }, [user]);

  const tiles = [
    { label: "Browse medicines", to: "/patient/browse", icon: Search, count: null },
    { label: "Cart items", to: "/patient/cart", icon: ShoppingCart, count: stats.cart },
    { label: "Orders placed", to: "/patient/orders", icon: ClipboardList, count: stats.orders },
    { label: "Prescriptions", to: "/patient/prescriptions", icon: Upload, count: stats.prescriptions },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Welcome back</h2>
        <p className="text-sm text-muted-foreground">Manage your medicines, orders and prescriptions in one place.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <Link key={t.to} to={t.to}>
            <Card className="p-5 hover:bg-accent transition">
              <t.icon className="h-5 w-5 text-primary mb-3" />
              <div className="text-sm text-muted-foreground">{t.label}</div>
              <div className="text-2xl font-semibold mt-1">{t.count ?? "→"}</div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
