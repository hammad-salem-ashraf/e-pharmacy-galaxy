import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime } from "@/lib/format";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/patient/prescriptions")({
  component: Prescriptions,
});

function Prescriptions() {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [list, setList] = useState<any[]>([]);
  const [signed, setSigned] = useState<Record<string, string>>({});

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from("prescriptions").select("*").eq("patient_id", user.id).order("created_at", { ascending: false });
    setList(data ?? []);
    const urls: Record<string, string> = {};
    for (const p of data ?? []) {
      const { data: s } = await supabase.storage.from("prescriptions").createSignedUrl(p.image_url, 3600);
      if (s) urls[p.id] = s.signedUrl;
    }
    setSigned(urls);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const upload = async () => {
    if (!file || !user) return;
    setUploading(true);
    const path = `${user.id}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from("prescriptions").upload(path, file);
    if (upErr) { toast.error(upErr.message); setUploading(false); return; }
    const { error } = await supabase.from("prescriptions").insert({ patient_id: user.id, image_url: path, notes });
    if (error) toast.error(error.message);
    else toast.success("Prescription uploaded");
    setFile(null); setNotes("");
    setUploading(false);
    load();
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <Card className="p-5 space-y-3 h-fit">
        <h3 className="font-semibold flex items-center gap-2"><Upload className="h-4 w-4" /> Upload prescription</h3>
        <div className="space-y-2">
          <Label>Image / PDF</Label>
          <Input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <div className="space-y-2">
          <Label>Notes</Label>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Doctor name, hospital..." />
        </div>
        <Button onClick={upload} disabled={!file || uploading} className="w-full">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
        </Button>
      </Card>

      <div className="lg:col-span-2 space-y-3">
        {list.length === 0 && <p className="text-sm text-muted-foreground">No prescriptions uploaded yet.</p>}
        {list.map((p) => (
          <Card key={p.id} className="p-4 flex gap-4">
            {signed[p.id] && (
              <a href={signed[p.id]} target="_blank" rel="noreferrer">
                <img src={signed[p.id]} alt="prescription" className="h-20 w-20 object-cover rounded border" />
              </a>
            )}
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Badge variant={p.status === "approved" ? "default" : p.status === "rejected" ? "destructive" : "secondary"}>{p.status}</Badge>
                <span className="text-xs text-muted-foreground">{fmtDateTime(p.created_at)}</span>
              </div>
              {p.notes && <p className="text-sm mt-2">{p.notes}</p>}
              {p.review_notes && <p className="text-xs text-muted-foreground mt-1">Review: {p.review_notes}</p>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
