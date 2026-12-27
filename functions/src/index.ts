import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";

initializeApp();
const db = getFirestore();
const messaging = getMessaging();

const SITE = "https://leadinglightsnetwork.org";

/*
 * One path for phone/browser pushes: every in-app notification doc
 * (notifications/{id} with userId, title, body, link) is pushed to that
 * person's devices. New posts and comments create notification docs, so
 * they show in the bell AND arrive as a push, never twice.
 *
 * Field names match lib/types (Notification, Follow, Comment, Post).
 */

// ─── Push to one person's devices ─────────────────────────────────────────

async function pushToUser(userId: string, title: string, body: string, link: string): Promise<void> {
  const tokensSnap = await db.collection("fcmTokens").where("uid", "==", userId).get();
  if (tokensSnap.empty) return;
  const tokens = tokensSnap.docs.map((d) => d.data().token as string).filter(Boolean);
  if (!tokens.length) return;

  const result = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    webpush: {
      notification: { title, body, icon: "/icon-192.png" },
      fcmOptions: { link: `${SITE}${link}` },
    },
    data: { url: link },
  });

  // Forget devices that no longer accept pushes.
  const stale = result.responses
    .map((r, i) => (!r.success && isStaleToken(r.error?.code) ? tokens[i] : null))
    .filter((t): t is string => !!t);
  await Promise.all(
    stale.map((token) =>
      db.collection("fcmTokens").where("token", "==", token).get()
        .then((snap) => Promise.all(snap.docs.map((d) => d.ref.delete())))
    )
  );
}

function isStaleToken(code?: string): boolean {
  return code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token";
}

async function notify(n: {
  userId: string; type: string; title: string; body: string; link: string;
  fromId?: string; fromName?: string; fromPhoto?: string | null;
}): Promise<void> {
  await db.collection("notifications").add({
    ...n,
    fromPhoto: n.fromPhoto ?? null,
    isRead: false,
    createdAt: FieldValue.serverTimestamp(),
  });
}

// ─── Trigger 1: any new notification → push it ────────────────────────────

export const onNotificationCreated = onDocumentCreated("notifications/{notifId}", async (event) => {
  const data = event.data?.data();
  if (!data) return;
  const userId = (data.userId ?? data.uid) as string | undefined;
  const title = data.title as string | undefined;
  if (!userId || !title) return;
  await pushToUser(userId, title, (data.body as string) || "", (data.link ?? data.url ?? "/notifications") as string);
});

// ─── Trigger 2: new global post → tell the author's followers ─────────────

export const onPostCreated = onDocumentCreated("posts/{postId}", async (event) => {
  const post = event.data?.data();
  if (!post || post.scope !== "global") return;

  const authorId = post.authorId as string;
  const authorName = (post.authorName as string) || "Someone you follow";
  const body = ((post.body as string) || "").slice(0, 80);
  const postId = event.params.postId;

  const follows = await db.collection("follows").where("followeeId", "==", authorId).limit(500).get();
  await Promise.all(
    follows.docs
      .map((d) => d.data().followerId as string)
      .filter((id) => id && id !== authorId)
      .map((followerId: string) =>
        notify({
          userId: followerId, type: "group_activity",
          title: `${authorName} posted`, body, link: `/dashboard?post=${postId}`,
          fromId: authorId, fromName: authorName, fromPhoto: (post.authorPhoto as string) ?? null,
        })
      )
  );
});

// ─── Trigger 3: new comment on a post → tell the post's author ────────────

export const onCommentCreated = onDocumentCreated("comments/{commentId}", async (event) => {
  const c = event.data?.data();
  if (!c || c.parentType !== "post" || !c.parentId) return;

  const postSnap = await db.collection("posts").doc(c.parentId as string).get();
  const postAuthorId = postSnap.data()?.authorId as string | undefined;
  if (!postAuthorId || postAuthorId === c.authorId) return;

  const name = (c.authorName as string) || "Someone";
  await notify({
    userId: postAuthorId, type: "comment",
    title: `${name} commented on your post`, body: ((c.body as string) || "").slice(0, 80),
    link: `/dashboard?post=${c.parentId}`,
    fromId: c.authorId as string, fromName: name, fromPhoto: (c.authorPhoto as string) ?? null,
  });
});

// ─── Trigger 4: admin announcement → push to every device ─────────────────

export const onBroadcastCreated = onDocumentCreated("broadcasts/{id}", async (event) => {
  const snap = event.data;
  const b = snap?.data();
  if (!snap || !b) return;

  // The rules already limit this to global admins; check again server-side.
  const sender = await db.collection("users").doc(String(b.createdBy ?? "")).get();
  if (sender.data()?.role !== "global_admin") {
    await snap.ref.update({ status: "refused", error: "Only global admins can send announcements." });
    return;
  }
  const title = String(b.title ?? "").slice(0, 120);
  const body = String(b.body ?? "").slice(0, 500);
  if (!title || !body) {
    await snap.ref.update({ status: "refused", error: "Title and message are required." });
    return;
  }

  const tokens = (await db.collection("fcmTokens").get()).docs
    .map((d) => d.data().token as string)
    .filter(Boolean);
  let sent = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const res = await messaging.sendEachForMulticast({
      tokens: tokens.slice(i, i + 500),
      notification: { title, body },
      webpush: { notification: { title, body, icon: "/icon-192.png" }, fcmOptions: { link: `${SITE}/dashboard` } },
      data: { url: "/dashboard" },
    });
    sent += res.successCount;
  }
  await snap.ref.update({ status: "sent", sent, devices: tokens.length, sentAt: FieldValue.serverTimestamp() });
});

// ─── Who counts as a network member, for the online-status database ──────
// Realtime Database and Storage rules cannot read Firestore here, so approved members
// (users/{uid} with isActive) are mirrored to /members/{uid} and to a "member" token claim.
export const onUserWritten = onDocumentWritten("users/{uid}", async (event) => {
  const after = event.data?.after;
  const member = after?.exists === true && after.get("isActive") === true;
  const ref = getDatabase().ref(`members/${event.params.uid}`);
  await (member ? ref.set(true) : ref.remove());
  // The same mark on their sign-in token, for photo storage rules.
  const u = await getAuth().getUser(event.params.uid).catch(() => null);
  if (u && (u.customClaims?.member === true) !== member)
    await getAuth().setCustomUserClaims(u.uid, { ...(u.customClaims ?? {}), member });
});


/*
 * Sign-ups that never confirm their email are removed after 3 days, so fake
 * addresses don't pile up in the approval list. Only touches accounts that are
 * still unapproved AND were created with the email-confirmation step
 * (emailVerified: false on the profile), and double-checks the sign-in record.
 */
export const cleanupUnconfirmedSignups = onSchedule({ schedule: "every day 03:30", timeZone: "America/Chicago" }, async () => {
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  const snap = await db.collection("users").where("emailVerified", "==", false).get();
  let removed = 0;
  for (const d of snap.docs) {
    const x = d.data();
    const created = x.createdAt?.toMillis?.() ?? Date.now();
    if (x.isActive !== false || created > cutoff) continue;
    try {
      const u = await getAuth().getUser(d.id);
      if (u.emailVerified) { await d.ref.update({ emailVerified: true }); continue; }
      await getAuth().deleteUser(d.id);
    } catch (e: unknown) {
      if ((e as { code?: string }).code !== "auth/user-not-found") { console.error("cleanup", d.id, e); continue; }
    }
    await d.ref.delete();
    removed++;
  }
  console.log(`cleanupUnconfirmedSignups: removed ${removed}`);
});
