"use client";

import { ArrowUpRight, BookOpen, GraduationCap } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { UniversityLink } from "@/components/university/UniversityLink";
import { MyLearning, useMyEnrollments } from "@/components/university/MyLearning";
import { LeaderAccess } from "@/components/university/LeaderAccess";
import { UniversityCatalogue } from "@/components/university/UniversityCatalogue";

/** Leading Lights University inside the Global Network: your learning, the way in, and (for National Leaders) free places. */
export default function UniversityHub() {
  const { profile } = useAuth();
  const mine = useMyEnrollments(profile?.id);
  const canRequest = profile?.role === "national_leader" || profile?.role === "global_admin";

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">Learn</p>
          <h1 className="page-title">Leading Lights University</h1>
          <p className="mt-1 text-sm text-slate-500">The Venture Pathway and courses from leaders across the network. You&rsquo;re signed in there with this account.</p>
        </div>
        <UniversityLink path="/courses" className="btn-primary">
          <GraduationCap className="h-4 w-4" /> Open the University <ArrowUpRight className="h-3.5 w-3.5" />
        </UniversityLink>
      </div>

      {mine && !mine.length ? (
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#8b2635]/10 text-[#8b2635]">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">You haven&rsquo;t started a course yet</p>
            <p className="mt-0.5 text-sm text-slate-500">
              Pick any course below. Many leaders begin with{" "}
              <UniversityLink path="/courses/venture-100" className="font-semibold text-[#8b2635] hover:underline">Venture 100</UniversityLink>, where you discover your purpose and write your LAMP.
            </p>
          </div>
        </div>
      ) : (
        <MyLearning uid={profile?.id} />
      )}

      <UniversityCatalogue variant="featured" />
      <UniversityCatalogue variant="new" skipFeatured />

      {profile && canRequest && (
        <section className="space-y-3">
          <div>
            <p className="eyebrow mb-1">For National Leaders</p>
            <h2 className="text-lg font-bold text-slate-900">Free places for your members</h2>
          </div>
          <LeaderAccess leader={profile} />
        </section>
      )}
    </div>
  );
}
