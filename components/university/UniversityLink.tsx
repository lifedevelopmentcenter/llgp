"use client";

import { UNIVERSITY, openUniversity } from "@/lib/university/link";

/** A link to a University page that opens it with the member already signed in. */
export function UniversityLink({ path = "/", className, children }: { path?: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={UNIVERSITY + path} target="_blank" rel="noopener noreferrer" onClick={(e) => openUniversity(e, path)} className={className}>
      {children}
    </a>
  );
}
