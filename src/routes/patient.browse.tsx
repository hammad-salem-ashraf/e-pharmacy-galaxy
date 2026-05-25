import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtMoney } from "@/lib/format";
import { toast } from "sonner";
import { Loader2, Plus, Search as SearchIcon } from "lucide-react";

export const Route = createFileRoute("/patient/browse")({
  component: Browse,
});

type Medicine = {
  id: string;
  name: string;
  generic_name: string | null;
  brand: string | null;
  category: string | null;
  description: string | null;
  price: number;
  stock: number;
  requires_prescription: boolean;
  image_url: string | null;
  pharmacy_id: string;
};

function Browse() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    let query = supabase.from("medicines").select("*").eq("is_active", true).gt("stock", 0).order("name");
    if (q.trim()) query = query.or(`name.ilike.%${q}%,generic_name.ilike.%${q}%,brand.ilike.%${q}%`);
    const { data, error } = await query.limit(60);
    if (error) toast.error(error.message);
    setItems((data ?? []) as Medicine[]);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const addToCart = async (m: Medicine) => {
    if (!user) return;
    setAdding(m.id);
    const { data: existing } = await supabase.from("cart_items").select("id,quantity").eq("user_id", user.id).eq("medicine_id", m.id).maybeSingle();
    if (existing) {
      await supabase.from("cart_items").update({ quantity: existing.quantity + 1 }).eq("id", existing.id);
    } else {
      await supabase.from("cart_items").insert({ user_id: user.id, medicine_id: m.id, quantity: 1 });
    }
    setAdding(null);
    toast.success(`${m.name} added to cart`);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, brand, generic..." className="pl-9" />
        </div>
        <Button type="submit">Search</Button>
      </form>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-12 text-center">No medicines found.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((m) => (
            <Card key={m.id} className="p-4 flex flex-col">
              {m.image_url ? (
                <img src={m.image_url} alt={m.name} className="h-32 w-full object-cover rounded mb-3" />
              ) : (
                <div className="h-32 w-full rounded bg-muted mb-3 flex items-center justify-center text-xs text-muted-foreground">No image</div>
              )}
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-muted-foreground">{m.brand || m.generic_name || m.category}</div>
              {m.requires_prescription && <Badge variant="secondary" className="mt-1 w-fit">Rx required</Badge>}
              <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{m.description}</p>
              <div className="mt-auto pt-3 flex items-center justify-between">
                <div className="font-semibold">{fmtMoney(m.price)}</div>
                <Button size="sm" onClick={() => addToCart(m)} disabled={adding === m.id}>
                  {adding === m.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><Plus className="h-3 w-3 mr-1" /> Add</>}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
