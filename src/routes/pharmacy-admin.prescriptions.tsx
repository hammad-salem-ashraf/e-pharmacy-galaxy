import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { fmtDateTime } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/pharmacy-admin/prescriptions")({
  component: PrescriptionsReview,
});

function PrescriptionsReview() {
  const [list, setList] = useState<any[]>([]);
  const [signed, setSigned] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => {
    const { data } = await supabase.from("prescriptions").select("*").order("created_at", { ascending: false });
    setList(data ?? []);
    const urls: Record<string, string> = {};
    for (const p of data ?? []) {
      const { data: s } = await supabase.storage.from("prescriptions").createSignedUrl(p.image_url, 3600);
      if (s) urls[p.id] = s.signedUrl;
    }
    setSigned(urls);
  };
  useEffect(() => { load(); }, []);

  const review = async (id: string, status: "approved" | "rejected") => {
    const { error } = await supabase.from("prescriptions").update({ status, review_notes: notes[id] ?? null }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); load(); }
  };

  if (list.length === 0) return <p className="text-sm text-muted-foreground text-center py-12">No prescriptions to review.</p>;

  return (
    <div className="space-y-4">
      {list.map((p) => (
        <Card key={p.id} className="p-5 flex flex-col md:flex-row gap-4">
          {signed[p.id] && (
            <a href={signed[p.id]} target="_blank" rel="noreferrer" className="block">
              <img src={signed[p.id]} alt="rx" className="h-40 w-40 object-cover rounded border" />
            </a>
          )}
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Badge variant={p.status === "approved" ? "default" : p.status === "rejected" ? "destructive" : "secondary"}>{p.status}</Badge>
              <span className="text-xs text-muted-foreground">{fmtDateTime(p.created_at)}</span>
            </div>
            {p.notes && <p className="text-sm">{p.notes}</p>}
            {p.status === "pending" && (
              <>
                <Textarea placeholder="Review notes (optional)" value={notes[p.id] ?? ""} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => review(p.id, "approved")}>Approve</Button>
                  <Button size="sm" variant="destructive" onClick={() => review(p.id, "rejected")}>Reject</Button>
                </div>
              </>
            )}
            {p.review_notes && <p className="text-xs text-muted-foreground">Review: {p.review_notes}</p>}
          </div>
        </Card>
      ))}
    </div>
  );
}
