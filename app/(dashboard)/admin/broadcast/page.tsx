"use client";
export const dynamic = "force-dynamic";
import React, { useEffect, useState } from "react";
import { addDoc, collection, doc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import toast from "react-hot-toast";

type Status = { state: "sending" | "sent" | "refused"; sent?: number; devices?: number; error?: string };

export default function BroadcastPage() {
  const { profile } = useAuth();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);

  // Follow the announcement until the server has pushed it.
  useEffect(() => {
    if (!sentId) return;
    const timeout = setTimeout(() => setStatus((s) => (s?.state === "sending" ? { state: "refused", error: "No reply from the server yet. Check again in a minute." } : s)), 60000);
    const unsub = onSnapshot(doc(db, "broadcasts", sentId), (snap) => {
      const d = snap.data();
      if (!d) return;
      if (d.status === "sent") { setStatus({ state: "sent", sent: d.sent, devices: d.devices }); setSending(false); }
      else if (d.status === "refused") { setStatus({ state: "refused", error: d.error }); setSending(false); }
    }, (err) => { console.error("broadcast status", err); setSending(false); });
    return () => { clearTimeout(timeout); unsub(); };
  }, [sentId]);

  if (profile?.role !== "global_admin") {
    return <div className="p-8 text-center text-slate-500">Admin only</div>;
  }

  const send = async () => {
    if (!title.trim() || !body.trim()) return;
    setSending(true);
    setStatus({ state: "sending" });
    try {
      const ref = await addDoc(collection(db, "broadcasts"), {
        title: title.trim(), body: body.trim(),
        createdBy: profile.id, createdByName: profile.displayName,
        status: "sending", createdAt: serverTimestamp(),
      });
      setSentId(ref.id);
      setReviewing(false);
      setTitle(""); setBody("");
    } catch (e) {
      console.error("broadcast", e);
      toast.error("Couldn't send the announcement.");
      setStatus(null); setSending(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div>
        <p className="eyebrow mb-1">Admin</p>
        <h1 className="page-title">Send Announcement</h1>
        <p className="text-sm text-slate-500 mt-0.5">A push notification to every member who has turned notifications on</p>
      </div>
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800 font-medium">
        ⚠️ This reaches everyone at once and can&apos;t be taken back. Use sparingly.
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
        <Input label="Notification title" value={title} maxLength={120} onChange={e => { setTitle(e.target.value); setReviewing(false); }} placeholder="e.g. New announcement from HQ" />
        <Textarea label="Message" value={body} maxLength={500} onChange={e => { setBody(e.target.value); setReviewing(false); }} placeholder="Write your message here…" rows={4} />
        {status?.state === "sending" && <p className="text-sm text-slate-500">Sending…</p>}
        {status?.state === "sent" && <p className="text-sm text-green-600 font-semibold">✓ Delivered to {status.sent} of {status.devices} device(s)</p>}
        {status?.state === "refused" && <p className="text-sm text-red-600 font-semibold">{status.error || "The announcement wasn't sent."}</p>}
        {!reviewing ? (
          <Button onClick={() => setReviewing(true)} disabled={!title.trim() || !body.trim() || sending} className="w-full">
            Review before sending
          </Button>
        ) : (
          <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">This is what members will see</p>
            <div className="rounded-xl bg-white p-3 shadow-sm">
              <p className="text-sm font-bold text-slate-900">{title.trim()}</p>
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{body.trim()}</p>
            </div>
            <div className="flex gap-2">
              <Button onClick={send} loading={sending} className="flex-1">Send to everyone now</Button>
              <Button variant="secondary" onClick={() => setReviewing(false)}>Edit</Button>
            </div>
          </div>
        )}
      </div>
      <p className="text-xs text-slate-400">Members who haven&apos;t allowed notifications won&apos;t get a push.</p>
    </div>
  );
}
