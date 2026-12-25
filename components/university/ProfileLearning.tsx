"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Award, BookOpen, GraduationCap, Share2 } from "lucide-react";
import toast from "react-hot-toast";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/hooks/useAuth";
import { hideAchievement, shareAchievement } from "@/lib/university/share";
import { UniversityLink } from "@/components/university/UniversityLink";
import { lessonPath, progressOf, useMyEnrollments } from "@/components/university/MyLearning";

interface Achievement { id: string; courseId: string; courseTitle: string; postId?: string | null; sharedAt?: { toDate(): Date } }

function useAchievements(userId: string) {
  const [list, setList] = useState<Achievement[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "uniAchievements"), where("userId", "==", userId)),
        (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, "id">) }))),
        () => setList([])
      ),
    [userId]
  );
  return list;
}

const empty = (text: string) => (
  <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
    <GraduationCap className="w-8 h-8 text-slate-200 mx-auto mb-2" />
    <p className="text-sm text-slate-400">{text}</p>
  </div>
);

/** Profile "Learning" tab. Your own profile: all your courses. Someone else's: the courses they chose to share. */
export function ProfileLearning({ userId, isMe }: { userId: string; isMe: boolean }) {
  const shared = useAchievements(userId);
  if (!isMe) {
    if (!shared) return null;
    if (!shared.length) return empty("No finished courses shared yet");
    return (
      <div className="space-y-3">
        {shared.map((a) => (
          <div key={a.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#c9a24b]/15 text-[#a07f2f]"><Award className="h-[18px] w-[18px]" /></span>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 text-sm">{a.courseTitle}</p>
              <p className="text-xs text-slate-400">Finished at Leading Lights University{a.sharedAt ? ` · ${a.sharedAt.toDate().toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : ""}</p>
            </div>
          </div>
        ))}
      </div>
    );
  }
  return <MyCourses userId={userId} shared={shared ?? []} />;
}

function MyCourses({ userId, shared }: { userId: string; shared: Achievement[] }) {
  const list = useMyEnrollments(userId);
  const { profile } = useAuth();
  const [busy, setBusy] = useState("");
  if (!list) return null;
  if (!list.length)
    return (
      <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
        <GraduationCap className="w-8 h-8 text-slate-200 mx-auto mb-2" />
        <p className="text-sm text-slate-400">You haven&rsquo;t started a University course yet.</p>
        <UniversityLink path="/courses/venture-100" className="mt-3 inline-block text-sm font-semibold text-[#8b2635]">Start with Venture 100</UniversityLink>
      </div>
    );

  async function share(courseId: string, courseTitle: string, toFeed: boolean) {
    if (!profile) return;
    setBusy(courseId);
    try {
      await shareAchievement(profile, { courseId, courseTitle }, toFeed);
      toast.success(toFeed ? "Shared on your profile and in the feed" : "Shown on your profile");
    } catch {
      toast.error("Couldn't share it. Please try again.");
    }
    setBusy("");
  }

  async function hide(courseId: string, a: Achievement) {
    if (a.postId && !confirm("Hide this course? The post you shared in the feed will be deleted too.")) return;
    setBusy(courseId);
    try {
      await hideAchievement(a);
      toast.success(a.postId ? "Hidden, and the feed post was removed" : "Hidden from your profile");
    } catch {
      toast.error("Couldn't hide it. Please try again.");
    }
    setBusy("");
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-400">Only you see your progress. Finished courses you share appear on your profile for other members.</p>
      {list.map((e) => {
        const pct = progressOf(e);
        const s = shared.find((a) => a.courseId === e.courseId);
        return (
          <div key={e.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2 mb-2">
              <p className="font-bold text-slate-900 text-sm flex items-center gap-2">
                {e.completedAt ? <Award className="w-4 h-4 text-[#a07f2f]" /> : <BookOpen className="w-4 h-4 text-[#8b2635]" />}
                {e.courseTitle}
              </p>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${e.completedAt ? "bg-green-100 text-green-700" : pct ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                {e.completedAt ? "Finished" : pct ? "In progress" : "Not started"}
              </span>
            </div>
            {!e.completedAt && (
              <>
                <div className="w-full bg-slate-100 rounded-full h-1.5"><div className="bg-[#c9a24b] h-1.5 rounded-full" style={{ width: `${pct}%` }} /></div>
                <UniversityLink path={lessonPath(e)} className="mt-2 inline-block text-xs font-semibold text-[#8b2635]">{pct ? `Continue · ${pct}%${e.lamp ? " of LAMP" : ""}` : "Start"}</UniversityLink>
              </>
            )}
            {e.completedAt && (
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                <UniversityLink path={`/certificate/${e.id}`} className="font-semibold text-[#8b2635]">Certificate</UniversityLink>
                {s ? (
                  <>
                    <span className="text-slate-400">Shown on your profile{s.postId ? " · shared in the feed" : ""}</span>
                    <button disabled={busy === e.courseId} onClick={() => hide(e.courseId, s)} className="text-slate-400 hover:text-slate-600">Hide</button>
                  </>
                ) : (
                  <>
                    <button disabled={busy === e.courseId} onClick={() => share(e.courseId, e.courseTitle, true)} className="inline-flex items-center gap-1 font-semibold text-[#8b2635]">
                      <Share2 className="w-3.5 h-3.5" /> Share with the network
                    </button>
                    <button disabled={busy === e.courseId} onClick={() => share(e.courseId, e.courseTitle, false)} className="text-slate-500 hover:text-slate-700">Profile only</button>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
