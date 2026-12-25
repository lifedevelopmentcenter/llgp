import { collection, deleteDoc, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { UNIVERSITY } from "./link";

/**
 * Shares a finished University course: a public achievement on the member's profile
 * (uniAchievements/{uid}_{courseId}) and, if they choose, a post in the network feed.
 * Firestore rules only allow it when the member's own enrolment in that course is finished.
 */
export async function shareAchievement(
  profile: Pick<UserProfile, "id" | "displayName" | "photoURL" | "nationName" | "cityName" | "nationId" | "cityId">,
  course: { courseId: string; courseTitle: string },
  toFeed: boolean
) {
  const b = writeBatch(db);
  const postRef = toFeed ? doc(collection(db, COLLECTIONS.POSTS)) : null;
  b.set(doc(db, "uniAchievements", `${profile.id}_${course.courseId}`), {
    userId: profile.id,
    userName: profile.displayName,
    courseId: course.courseId,
    courseTitle: course.courseTitle,
    postId: postRef?.id ?? null,
    sharedAt: serverTimestamp(),
  });
  if (postRef)
    b.set(postRef, {
      authorId: profile.id, authorName: profile.displayName, authorPhoto: profile.photoURL || null,
      nationName: profile.nationName || null, cityName: profile.cityName || null,
      body: `🎓 I finished ${course.courseTitle} at Leading Lights University.\n\n${UNIVERSITY}/courses/${course.courseId}`,
      type: "update", scope: "global",
      nationId: profile.nationId || null, cityId: profile.cityId || null,
      mediaUrls: [], commentCount: 0, reactionCounts: { like: 0, heart: 0, pray: 0 },
      linkPreview: null, achievement: { courseId: course.courseId },
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  await b.commit();
}

/**
 * Hides a shared course: removes the achievement from the profile and, if it was shared in the feed,
 * deletes that post too (the member is its author, so rules allow it). The post goes separately so a
 * post the member already deleted doesn't stop the achievement being hidden.
 */
export async function hideAchievement(a: { id: string; postId?: string | null }) {
  await deleteDoc(doc(db, "uniAchievements", a.id));
  if (a.postId) await deleteDoc(doc(db, COLLECTIONS.POSTS, a.postId)).catch(() => {});
}
