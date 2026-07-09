import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fmtMoney, fmtDateTime } from "@/lib/format";
import { Loader2, MessageSquare } from "lucide-react";
import { OrderChat } from "@/components/OrderChat";


export const Route = createFileRoute("/patient/orders")({
  component: Orders,
});

const statusColor: Record<string, string> = {
  pending: "secondary",
  confirmed: "default",
  packed: "default",
  shipped: "default",
  delivered: "default",
  cancelled: "destructive",
};

function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openChat, setOpenChat] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("orders")
        .select("*, items:order_items(*), pharmacy:pharmacies(name)")
        .eq("patient_id", user.id)
        .order("created_at", { ascending: false });
      setOrders(data ?? []);
      setLoading(false);
    })();
  }, [user]);

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (orders.length === 0) return <p className="text-sm text-muted-foreground text-center py-12">No orders yet.</p>;

  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <Card key={o.id} className="p-5">
          <div className="flex flex-wrap justify-between gap-4 mb-3">
            <div>
              <div className="font-medium">Order #{o.id.slice(0, 8)}</div>
              <div className="text-xs text-muted-foreground">{fmtDateTime(o.created_at)} · {o.pharmacy?.name}</div>
            </div>
            <div className="flex gap-2 items-center">
              <Badge variant={statusColor[o.status] as any}>{o.status}</Badge>
              <span className="font-semibold">{fmtMoney(o.total)}</span>
            </div>
          </div>
          <div className="text-sm border-t pt-3 space-y-1">
            {o.items.map((it: any) => (
              <div key={it.id} className="flex justify-between">
                <span>{it.name_snapshot} × {it.quantity}</span>
                <span className="text-muted-foreground">{fmtMoney(Number(it.price_snapshot) * it.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-3">
            <div className="text-xs text-muted-foreground">Deliver to: {o.delivery_address}</div>
            <Button variant="outline" size="sm" onClick={() => setOpenChat((p) => ({ ...p, [o.id]: !p[o.id] }))}>
              <MessageSquare className="h-4 w-4 mr-1" /> {openChat[o.id] ? "Hide chat" : "Chat with pharmacy"}
            </Button>
          </div>
          {openChat[o.id] && <div className="mt-3"><OrderChat orderId={o.id} /></div>}
        </Card>
      ))}
    </div>
  );
}

