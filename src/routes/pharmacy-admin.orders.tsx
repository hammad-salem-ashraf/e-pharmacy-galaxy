import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtMoney, fmtDateTime } from "@/lib/format";
import { toast } from "sonner";
import { MessageSquare } from "lucide-react";
import { OrderChat } from "@/components/OrderChat";


export const Route = createFileRoute("/pharmacy-admin/orders")({
  component: Orders,
});

const STATUSES = ["pending","confirmed","packed","shipped","delivered","cancelled"];

function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [openChat, setOpenChat] = useState<Record<string, boolean>>({});

  const load = async () => {
    if (!user) return;
    const { data: ph } = await supabase.from("pharmacies").select("id").eq("admin_id", user.id).maybeSingle();
    if (!ph) return;
    const { data } = await supabase.from("orders").select("*, items:order_items(*)").eq("pharmacy_id", ph.id).order("created_at", { ascending: false });
    setOrders(data ?? []);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("orders").update({ status: status as any }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); load(); }
  };

  if (orders.length === 0) return <p className="text-sm text-muted-foreground text-center py-12">No orders yet.</p>;

  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <Card key={o.id} className="p-5">
          <div className="flex flex-wrap justify-between gap-4 mb-3">
            <div>
              <div className="font-medium">Order #{o.id.slice(0, 8)}</div>
              <div className="text-xs text-muted-foreground">{fmtDateTime(o.created_at)}</div>
            </div>
            <div className="flex gap-2 items-center">
              <Badge>{o.status}</Badge>
              <span className="font-semibold">{fmtMoney(o.total)}</span>
              <Select value={o.status} onValueChange={(v) => updateStatus(o.id, v)}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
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
            <div className="text-xs text-muted-foreground">
              Deliver to: {o.delivery_address}{o.phone && ` · ${o.phone}`}
            </div>
            <Button variant="outline" size="sm" onClick={() => setOpenChat((p) => ({ ...p, [o.id]: !p[o.id] }))}>
              <MessageSquare className="h-4 w-4 mr-1" /> {openChat[o.id] ? "Hide chat" : "Chat with patient"}
            </Button>
          </div>
          {openChat[o.id] && <div className="mt-3"><OrderChat orderId={o.id} /></div>}
        </Card>
      ))}
    </div>
  );
}

