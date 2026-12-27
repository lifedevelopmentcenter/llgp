#!/usr/bin/env node
/**
 * Branded invites for members moved over from the old BuddyBoss app.
 *
 * Each email comes from leadinglights@hello.thelifedevelopmentcenter.org (Resend). It carries a
 * Firebase "set your password" link and, for Gmail users, a note that "Continue with Google"
 * works with no password at all.
 *
 *   node scripts/send-invites.js                      list who would be invited (sends nothing)
 *   node scripts/send-invites.js --only=a@b.com --send  send one test invite
 *   node scripts/send-invites.js --send [--limit=90]    send to everyone not yet invited
 *
 * Skipped: anyone who has already signed in, anyone already invited (invitedAt on the profile),
 * and the internal/test accounts below. Resend is on a paid plan now, so --limit=500 sends everyone at once.
 *   node scripts/send-invites.js --preview-to=me@x.com  send a sample to yourself (touches no account)
 * Resend key: read from scripts/.resend-key (gitignored) or RESEND_API_KEY.
 */
const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

const SEND = process.argv.includes("--send");
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).trim().toLowerCase();
const PREVIEW = (process.argv.find((a) => a.startsWith("--preview-to=")) || "").slice(13).trim();
const LIMIT = Number((process.argv.find((a) => a.startsWith("--limit=")) || "--limit=90").slice(8));
const FROM = "Leading Lights Network <leadinglights@hello.thelifedevelopmentcenter.org>";
const REPLY_TO = "ldc@thelifedevelopmentcenter.org"; // Leading Lights is a Life Development Center programme
const SITE = "https://leadinglightsnetwork.org";
const SKIP = new Set([
  "test@gmail.com",
  "appstore@thelifedevelopmentcenter.org",
]);

const keyFile = path.join(__dirname, ".resend-key");
const RESEND_KEY = (process.env.RESEND_API_KEY || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, "utf8") : "")).trim();

admin.initializeApp({ credential: admin.credential.cert(require("./serviceAccount.json")) });
const db = admin.firestore();
const auth = admin.auth();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function firstName(p) {
  const n = (p.firstName || p.displayName || "").trim();
  if (!n || /unknown member|^user$/i.test(n)) return "friend";
  return n.split(/\s+/)[0].replace(/^./, (c) => c.toUpperCase());
}

function emailHtml(name, link, email) {
  const gmail = /@(gmail|googlemail)\.com$/i.test(email);
  return `<!doctype html><html><body style="margin:0;background:#f5f2ea;font-family:Georgia,'Times New Roman',serif;color:#161617">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f2ea;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#161617;padding:26px;text-align:center"><img src="${SITE}/brand/logo-mark.png" alt="Leading Lights" width="52" height="52" style="display:inline-block;border-radius:6px"><div style="font-family:Arial,sans-serif;color:#ffffff;font-weight:bold;font-size:18px;margin-top:10px">Leading Lights</div><div style="font-family:Arial,sans-serif;color:#e2c274;font-size:10px;letter-spacing:3px;margin-top:4px">GLOBAL NETWORK</div></td></tr>
<tr><td style="padding:32px 32px 8px;font-size:17px;line-height:1.6">
<p style="margin:0 0 16px">Dear ${esc(name)},</p>
<p style="margin:0 0 16px">We are moving the Leading Lights platform to a new home. The old Leading Lights app is being retired, and our whole community now lives at <b>leadinglightsnetwork.org</b>. Your account has already been moved for you.</p>
<p style="margin:0 0 16px">On the new platform you can share updates and stories, pray with leaders around the world, connect with leaders in your nation, watch live broadcasts, and take free courses at Leading Lights University.</p>
<p style="margin:0 0 24px">Passwords couldn't move across, so please set a new one to get in:</p>
</td></tr>
<tr><td align="center" style="padding:0 32px 24px"><a href="${link}" style="display:inline-block;background:#8b2635;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px">Set my password</a></td></tr>
<tr><td style="padding:0 32px 28px;font-size:15px;line-height:1.6;color:#4a5161">
${gmail ? `<p style="margin:0 0 12px">Using Gmail? You can skip the password: go to <a href="${SITE}/login" style="color:#8b2635">${SITE.replace("https://", "")}</a> and choose <b>Continue with Google</b>.</p>` : ""}
<p style="margin:0 0 12px">Sign in with this email address: <b>${esc(email)}</b></p>
<p style="margin:0">Questions? Just reply to this email.</p>
<p style="margin:20px 0 0;color:#161617">With love,<br>Dr. Gregory Lan Ijiwola<br>Life Development Center</p>
</td></tr>
</table>
<p style="font-family:Arial,sans-serif;font-size:12px;color:#8a8f99;margin:16px 0 0">You're receiving this because you were a member of the Leading Lights app. Leading Lights is a programme of Life Development Center.</p>
</td></tr></table></body></html>`;
}

function emailText(name, link, email) {
  return `Dear ${name},

We are moving the Leading Lights platform to a new home. The old Leading Lights app is being retired, and our whole community now lives at leadinglightsnetwork.org. Your account has already been moved for you.

On the new platform you can share updates and stories, pray with leaders around the world, connect with leaders in your nation, watch live broadcasts, and take free courses at Leading Lights University.

Passwords couldn't move across, so please set a new one here:
${link}

Sign in with this email address: ${email}
${/@(gmail|googlemail)\.com$/i.test(email) ? `Using Gmail? Skip the password and choose "Continue with Google" at ${SITE}/login\n` : ""}
Questions? Just reply to this email.

With love,
Dr. Gregory Lan Ijiwola
Life Development Center`;
}

async function main() {
  if ((SEND || PREVIEW) && !RESEND_KEY) {
    console.error("No Resend key. Put it in scripts/.resend-key first.");
    process.exit(1);
  }
  if (PREVIEW) {
    // A sample for the sender to look at: the button goes to the login page, no member is touched.
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM, to: [PREVIEW], reply_to: REPLY_TO,
        subject: "[Preview] Leading Lights is moving to a new home",
        html: emailHtml("Gregory", `${SITE}/login`, "member@example.com"),
        text: emailText("Gregory", `${SITE}/login`, "member@example.com"),
      }),
    });
    console.log(r.status, JSON.stringify(await r.json().catch(() => ({}))));
    return;
  }
  const snap = await db.collection("users").where("migratedFrom", "==", "buddyboss").get();
  const todo = [];
  let signedIn = 0, invited = 0, skipped = 0;
  for (const doc of snap.docs) {
    const p = doc.data();
    const email = String(p.email || "").toLowerCase();
    if (ONLY && email !== ONLY) continue;
    if (!email || SKIP.has(email) || /apple review/i.test(p.displayName || "")) { skipped++; continue; }
    if (p.invitedAt && !ONLY) { invited++; continue; }
    let u;
    try { u = await auth.getUser(doc.id); } catch { skipped++; continue; }
    if (u.metadata.lastSignInTime) { signedIn++; continue; }
    todo.push({ id: doc.id, email, name: firstName(p) });
  }
  console.log(`Migrated profiles: ${snap.size}  already signed in: ${signedIn}  already invited: ${invited}  skipped: ${skipped}  to invite: ${todo.length}`);
  if (!SEND) {
    todo.forEach((t, i) => console.log(`  ${String(i + 1).padStart(3)}. ${t.email}  (${t.name})`));
    console.log("\nNothing sent. Add --send to send.");
    return;
  }
  let sent = 0;
  for (const t of todo.slice(0, LIMIT)) {
    const link = await auth.generatePasswordResetLink(t.email, { url: `${SITE}/login` });
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [t.email],
        reply_to: REPLY_TO,
        subject: "Leading Lights is moving to a new home",
        html: emailHtml(t.name, link, t.email),
        text: emailText(t.name, link, t.email),
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.log(`  ✗ ${t.email}: ${r.status} ${JSON.stringify(j)}`);
      if (r.status === 429) break;
      continue;
    }
    await db.collection("users").doc(t.id).set({ invitedAt: admin.firestore.Timestamp.now() }, { merge: true });
    sent++;
    console.log(`  ✓ ${t.email}  ${j.id}`);
    await new Promise((res) => setTimeout(res, 600)); // stay under 2 requests a second
  }
  console.log(`\nSent ${sent}. ${Math.max(0, todo.length - sent)} left for the next run.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
