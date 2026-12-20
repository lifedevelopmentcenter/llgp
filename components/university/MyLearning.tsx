"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Award, BookOpen, ChevronRight } from "lucide-react";
import { db } from "@/lib/firebase/config";
import { UniversityLink } from "@/components/university/UniversityLink";

/** A member's University enrolment, as the University stores it (uniEnrollments/{uid}_{courseId}). */
export interface UniEnrollment {
  id: string;
  courseId: string;
  courseTitle: string;
  percent: number;
  lastLessonId?: string | null;
  completedAt?: { toMillis(): number } | null;
  createdAt?: { toMillis(): number } | null;
  updatedAt?: { toMillis(): number } | null;
  lamp?: { complete: boolean; overall: number } | null;
}

/** The signed-in member's own University enrolments, kept live. */
export function useMyEnrollments(uid?: string | null) {
  const [list, setList] = useState<UniEnrollment[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, "uniEnrollments"), where("userId", "==", uid)),
      (s) => {
        const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UniEnrollment, "id">) }));
        const t = (e: UniEnrollment) => e.updatedAt?.toMillis() ?? e.createdAt?.toMillis() ?? 0;
        setList(rows.sort((a, b) => Number(!!a.completedAt) - Number(!!b.completedAt) || t(b) - t(a)));
      },
      () => setList([])
    );
  }, [uid]);
  return list;
}

export const progressOf = (e: UniEnrollment) => (e.lamp ? e.lamp.overall : e.percent) || 0;
export const lessonPath = (e: UniEnrollment) => `/learn/${e.courseId}${e.lastLessonId ? `?l=${e.lastLessonId}` : ""}`;

/** Dashboard card: courses in progress with "continue", and finished ones with their certificate. */
export function MyLearning({ uid }: { uid?: string | null }) {
  const list = useMyEnrollments(uid);
  if (!list?.length) return null;
  const going = list.filter((e) => !e.completedAt);
  const done = list.filter((e) => e.completedAt);

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">My learning</p>
        <UniversityLink path="/my" className="text-xs font-semibold text-[#8b2635] hover:text-[#a6303f]">
          All my courses
        </UniversityLink>
      </div>
      <ul className="mt-3 space-y-3">
        {going.map((e) => {
          const pct = progressOf(e);
          return (
            <li key={e.id}>
              <UniversityLink path={lessonPath(e)} className="group flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#8b2635]/10 text-[#8b2635]">
                  <BookOpen className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-gray-900">{e.courseTitle}</span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <span className="block h-full rounded-full bg-[#c9a24b]" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-16 text-right text-xs text-gray-500">{pct ? `${pct}%${e.lamp ? " LAMP" : ""}` : "Not started"}</span>
                  </span>
                </span>
                <span className="hidden shrink-0 items-center gap-0.5 text-xs font-semibold text-[#8b2635] sm:flex">
                  {pct ? "Continue" : "Start"} <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </UniversityLink>
            </li>
          );
        })}
        {done.map((e) => (
          <li key={e.id}>
            <UniversityLink path={`/certificate/${e.id}`} className="group flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#c9a24b]/15 text-[#a07f2f]">
                <Award className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-gray-900">{e.courseTitle}</span>
                <span className="text-xs text-gray-500">Finished · view your certificate</span>
              </span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-400" />
            </UniversityLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
