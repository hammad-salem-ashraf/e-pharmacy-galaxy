import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/format";
import { Send } from "lucide-react";

type Msg = { id: string; order_id: string; sender_id: string; body: string; created_at: string };

export function OrderChat({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    supabase
      .from("messages")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true })
      .then(({ data }) => { if (mounted) setMessages((data ?? []) as Msg[]); });

    const channel = supabase
      .channel(`chat-${orderId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `order_id=eq.${orderId}` },
        (payload) => setMessages((prev) =>
          prev.some((m) => m.id === (payload.new as Msg).id) ? prev : [...prev, payload.new as Msg],
        ),
      )
      .subscribe();

    return () => { mounted = false; supabase.removeChannel(channel); };
  }, [orderId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const send = async () => {
    if (!user || !text.trim()) return;
    const body = text.trim();
    setText("");
    const { error, data } = await supabase
      .from("messages")
      .insert({ order_id: orderId, sender_id: user.id, body })
      .select()
      .single();
    if (!error && data) setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Msg]));
  };

  return (
    <div className="border rounded-md bg-muted/20">
      <div ref={scrollRef} className="max-h-64 overflow-auto p-3 space-y-2">
        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">No messages yet. Start the conversation.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === user?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-lg px-3 py-1.5 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-card border"}`}>
                <div>{m.body}</div>
                <div className={`text-[10px] mt-0.5 ${mine ? "opacity-80" : "text-muted-foreground"}`}>{fmtDateTime(m.created_at)}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 p-2 border-t bg-background">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send(); } }}
          placeholder="Type a message"
        />
        <Button onClick={send} size="icon" disabled={!text.trim()}><Send className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
