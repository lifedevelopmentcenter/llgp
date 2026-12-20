"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { Gift, Search } from "lucide-react";
import toast from "react-hot-toast";
import { db } from "@/lib/firebase/config";
import type { UserProfile } from "@/lib/types";

interface Course { id: string; title: string }
interface Request {
  id: string; memberId: string; memberName: string; courseId: string; courseTitle: string;
  status: "pending" | "approved" | "declined"; note?: string; createdAt?: { toDate(): Date };
}

/**
 * National Leaders ask for free University access for members of their own nation.
 * Each request goes to the global admin, who approves it in University admin › Requests.
 */
export function LeaderAccess({ leader }: { leader: UserProfile }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [members, setMembers] = useState<UserProfile[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [note, setNote] = useState("");
  const [requests, setRequests] = useState<Request[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, "uniCourses"), where("status", "==", "published")))
      .then((s) => {
        const list = s.docs.filter((d) => d.get("official") === true).map((d) => ({ id: d.id, title: d.get("title") as string }))
          .sort((a, b) => a.id.localeCompare(b.id));
        setCourses(list);
        setCourseId((c) => c || list[0]?.id || "");
      })
      .catch(() => setCourses([]));
  }, []);

  useEffect(() => {
    if (!leader.nationId) return setMembers([]);
    getDocs(query(collection(db, "users"), where("nationId", "==", leader.nationId)))
      .then((s) => setMembers(s.docs.map((d) => ({ ...(d.data() as UserProfile), id: d.id })).filter((m) => m.id !== leader.id)
        .sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""))))
      .catch(() => setMembers([]));
  }, [leader.nationId, leader.id]);

  useEffect(
    () =>
      onSnapshot(query(collection(db, "uniAccessRequests"), where("requestedBy", "==", leader.id)), (s) =>
        setRequests(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Request, "id">) }))
          .sort((a, b) => (b.createdAt?.toDate().getTime() ?? 0) - (a.createdAt?.toDate().getTime() ?? 0)))
      , () => setRequests([])),
    [leader.id]
  );

  const asked = useMemo(() => new Set(requests.filter((r) => r.courseId === courseId).map((r) => r.memberId)), [requests, courseId]);
  const shown = (members ?? []).filter((m) => !find.trim() || `${m.displayName} ${m.email} ${m.cityName ?? ""}`.toLowerCase().includes(find.trim().toLowerCase()));
  const course = courses.find((c) => c.id === courseId);

  async function send() {
    if (!course || !picked.length) return;
    setBusy(true);
    try {
      const b = writeBatch(db);
      for (const id of picked) {
        const m = members!.find((x) => x.id === id)!;
        b.set(doc(db, "uniAccessRequests", `${id}_${course.id}`), {
          memberId: id, memberName: m.displayName || m.email, memberEmail: (m.email || "").toLowerCase(),
          courseId: course.id, courseTitle: course.title,
          nationId: leader.nationId, nationName: leader.nationName || "",
          requestedBy: leader.id, requestedByName: leader.displayName, note: note.trim(),
          status: "pending", createdAt: serverTimestamp(),
        });
      }
      await b.commit();
      toast.success(`Asked for ${picked.length} free ${picked.length === 1 ? "place" : "places"} on ${course.title}`);
      setPicked([]);
      setNote("");
    } catch {
      toast.error("Couldn't send the request. Please try again.");
    }
    setBusy(false);
  }

  if (!leader.nationId)
    return <p className="text-sm text-gray-500">Your profile has no nation yet, so there are no members to request access for. Ask the global admin to set it.</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="card p-5">
        <p className="flex items-center gap-2 font-semibold text-gray-900"><Gift className="h-4 w-4 text-[#a07f2f]" /> Ask for free access for your members</p>
        <p className="mt-1 text-sm text-gray-500">
          Pick members of {leader.nationName || "your nation"}. Dr. Lan&rsquo;s team approves each request; then the member can start the course free.
        </p>
        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-gray-500">Course</label>
        <select className="field mt-1" value={courseId} onChange={(e) => { setCourseId(e.target.value); setPicked([]); }}>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input className="field !pl-9" placeholder="Find a member" value={find} onChange={(e) => setFind(e.target.value)} />
        </div>
        <div className="mt-2 max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100">
          {members === null && <p className="p-4 text-sm text-gray-400">Loading members…</p>}
          {members && !shown.length && <p className="p-4 text-sm text-gray-400">No members found.</p>}
          {shown.map((m) => {
            const done = asked.has(m.id);
            return (
              <label key={m.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${done ? "opacity-50" : "cursor-pointer hover:bg-gray-50"}`}>
                <input type="checkbox" disabled={done} checked={picked.includes(m.id)}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, m.id] : picked.filter((x) => x !== m.id))} />
                <span className="min-w-0 flex-1 truncate">{m.displayName || m.email}{m.cityName ? <span className="text-gray-400"> · {m.cityName}</span> : null}</span>
                {done && <span className="text-xs text-gray-400">asked</span>}
              </label>
            );
          })}
        </div>
        <input className="field mt-3" placeholder="Why (optional), e.g. new leaders' cohort" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        <button onClick={send} disabled={busy || !picked.length} className="btn-primary mt-3 w-full">
          {busy ? "Sending…" : picked.length ? `Ask for ${picked.length} free ${picked.length === 1 ? "place" : "places"}` : "Pick members first"}
        </button>
      </div>

      <div className="card p-5">
        <p className="font-semibold text-gray-900">Your requests</p>
        {!requests.length && <p className="mt-2 text-sm text-gray-400">None yet.</p>}
        <ul className="mt-2 divide-y divide-gray-100">
          {requests.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium text-gray-900">{r.memberName}</span>
                <span className="block truncate text-xs text-gray-400">{r.courseTitle}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs ${r.status === "approved" ? "bg-green-100 text-green-700" : r.status === "declined" ? "bg-gray-100 text-gray-500" : "bg-amber-100 text-amber-700"}`}>
                  {r.status === "approved" ? "Approved" : r.status === "declined" ? "Not approved" : "Waiting"}
                </span>
                {r.status === "pending" && (
                  <button onClick={() => deleteDoc(doc(db, "uniAccessRequests", r.id))} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
