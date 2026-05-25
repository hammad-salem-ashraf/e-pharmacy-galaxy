import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/pharmacy-admin/profile")({
  component: Profile,
});

function Profile() {
  const { user } = useAuth();
  const [ph, setPh] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("pharmacies").select("*").eq("admin_id", user.id).maybeSingle().then(({ data }) => setPh(data));
  }, [user]);

  const save = async () => {
    if (!ph) return;
    setSaving(true);
    const { error } = await supabase.from("pharmacies").update({
      name: ph.name, location: ph.location, license_no: ph.license_no,
    }).eq("id", ph.id);
    if (error) toast.error(error.message); else toast.success("Saved");
    setSaving(false);
  };

  if (!ph) return <p className="text-sm text-muted-foreground">No pharmacy assigned yet.</p>;

  return (
    <Card className="p-6 max-w-xl space-y-4">
      <div className="flex justify-between items-start">
        <h3 className="font-semibold">Pharmacy details</h3>
        <Badge variant={ph.status === "approved" ? "default" : "secondary"}>{ph.status}</Badge>
      </div>
      <div className="space-y-2"><Label>Name</Label><Input value={ph.name ?? ""} onChange={(e) => setPh({ ...ph, name: e.target.value })} /></div>
      <div className="space-y-2"><Label>Location</Label><Input value={ph.location ?? ""} onChange={(e) => setPh({ ...ph, location: e.target.value })} /></div>
      <div className="space-y-2"><Label>License number</Label><Input value={ph.license_no ?? ""} onChange={(e) => setPh({ ...ph, license_no: e.target.value })} /></div>
      <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
    </Card>
  );
}
