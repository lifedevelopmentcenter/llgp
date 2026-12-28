#!/usr/bin/env node
/**
 * Invite people from the Leading Lights contact lists (Breeze, Constant Contact, Drive sheets,
 * Frontline forms) who are NOT yet on the Network to create an account.
 *
 * Each person gets their own admin invite (invitations/{token}, adminInvite: true, 60 days),
 * so their account is switched on as soon as they sign up: no approval queue.
 *
 *   node scripts/send-network-invites.js <list.csv>                    dry run (sends nothing)
 *   node scripts/send-network-invites.js <list.csv> --preview-to=x@y   sample to yourself (no invite made)
 *   node scripts/send-network-invites.js <list.csv> --send [--limit=N] send
 *
 * list.csv columns: email,first_name,last_name,country,sources
 * Skips anyone already on the Network (profile or sign-in), anyone sent before
 * (scripts/.network-invites-sent.json, gitignored) and anyone in scripts/.unsubscribed.txt.
 * Resend key: scripts/.resend-key (gitignored) or RESEND_API_KEY.
 */
const admin = require("firebase-admin");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const CSV = args.find((a) => !a.startsWith("--"));
const SEND = args.includes("--send");
const PREVIEW = (args.find((a) => a.startsWith("--preview-to=")) || "").slice(13).trim();
const LIMIT = Number((args.find((a) => a.startsWith("--limit=")) || "--limit=100000").slice(8));
const FROM = "Leading Lights Network <leadinglights@hello.thelifedevelopmentcenter.org>";
const REPLY_TO = "ldc@thelifedevelopmentcenter.org";
const SITE = "https://leadinglightsnetwork.org";
const SENT_FILE = path.join(__dirname, ".network-invites-sent.json");
const UNSUB_FILE = path.join(__dirname, ".unsubscribed.txt");
const keyFile = path.join(__dirname, ".resend-key");
const RESEND_KEY = (process.env.RESEND_API_KEY || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, "utf8") : "")).trim();

if (!CSV) { console.error("Usage: node scripts/send-network-invites.js <list.csv> [--preview-to=x] [--send]"); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(require("./serviceAccount.json")) });
const db = admin.firestore();
// Frontline Contacts is the master opt-out list (one-click links + unsubscribe@ mailbox land there).
const FRONTLINE_KEY = path.join(process.env.HOME, "Documents/APPS/LDC ONBOARDING PLATFORM/ldc-platform/ldc-workforce-onboarding-firebase-adminsdk-fbsvc-6929145d3c.json");
const fl = admin.initializeApp({ credential: admin.credential.cert(require(FRONTLINE_KEY)) }, "frontline").firestore();
const UNSUB_MAILBOX = "unsubscribe@hello.thelifedevelopmentcenter.org";
const FRONTLINE = "https://frontline.thelifedevelopmentcenter.org";
const flTokens = new Map(); // email -> unsubToken

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tidy = (s) => {
  const t = String(s || "").replace(/\b(pastor|rev|dr|apostle|bishop|mrs?|ms|prof)\.?\s+/gi, "").trim().split(/\s+/)[0] || "";
  if (!/^[A-Za-zÀ-ÿ'-]{2,}$/.test(t) || /unknown|uknown/i.test(t)) return "";
  return t[0].toUpperCase() + t.slice(1).toLowerCase();
};

function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ""])));
}

function unsubLink(email) {
  const t = flTokens.get(email);
  return t ? `${FRONTLINE}/unsubscribe?t=${encodeURIComponent(t)}` : `mailto:${UNSUB_MAILBOX}?subject=Unsubscribe`;
}

function emailHtml(name, link, email) {
  const unsub = unsubLink(email);
  return `<!doctype html><html><body style="margin:0;background:#f5f2ea;font-family:Georgia,'Times New Roman',serif;color:#161617">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f2ea;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#161617;padding:26px;text-align:center"><img src="${SITE}/brand/logo-mark.png" alt="Leading Lights" width="52" height="52" style="display:inline-block;border-radius:6px"><div style="font-family:Arial,sans-serif;color:#ffffff;font-weight:bold;font-size:18px;margin-top:10px">Leading Lights</div><div style="font-family:Arial,sans-serif;color:#e2c274;font-size:10px;letter-spacing:3px;margin-top:4px">GLOBAL NETWORK</div></td></tr>
<tr><td style="padding:32px 32px 8px;font-size:17px;line-height:1.6">
<p style="margin:0 0 16px">${name ? `Dear ${esc(name)},` : "Dear friend,"}</p>
<p style="margin:0 0 16px">You have been part of the Leading Lights journey, and we would love for you to stay connected. Leading Lights now has a new home: the <b>Leading Lights Global Network</b> at <b>leadinglightsnetwork.org</b>.</p>
<p style="margin:0 0 16px">It is free. You can share updates and stories, pray with leaders around the world, connect with leaders in your nation, watch live broadcasts, and take free courses at Leading Lights University.</p>
<p style="margin:0 0 24px">Your personal invitation is below. It takes about a minute to join:</p>
</td></tr>
<tr><td align="center" style="padding:0 32px 24px"><a href="${link}" style="display:inline-block;background:#8b2635;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px">Join the Network</a></td></tr>
<tr><td style="padding:0 32px 28px;font-size:15px;line-height:1.6;color:#4a5161">
<p style="margin:0 0 12px">Please sign up with this email address: <b>${esc(email)}</b>${/@(gmail|googlemail)\.com$/i.test(email) ? ` (or choose <b>Continue with Google</b>)` : ""}.</p>
<p style="margin:0">Questions? Just reply to this email.</p>
<p style="margin:20px 0 0;color:#161617">With love,<br>Dr. Gregory Lan Ijiwola<br>Life Development Center</p>
</td></tr>
</table>
<p style="font-family:Arial,sans-serif;font-size:12px;color:#8a8f99;margin:16px 0 0;line-height:1.5">You're receiving this because you took part in or signed up for a Leading Lights event.<br>Leading Lights is a programme of Life Development Center. <a href="${unsub}" style="color:#8a8f99">Unsubscribe</a></p>
</td></tr></table></body></html>`;
}

function emailText(name, link, email) {
  return `${name ? `Dear ${name},` : "Dear friend,"}

You have been part of the Leading Lights journey, and we would love for you to stay connected. Leading Lights now has a new home: the Leading Lights Global Network at leadinglightsnetwork.org.

It is free. You can share updates and stories, pray with leaders around the world, connect with leaders in your nation, watch live broadcasts, and take free courses at Leading Lights University.

Your personal invitation (about a minute to join):
${link}

Please sign up with this email address: ${email}

Questions? Just reply to this email.

With love,
Dr. Gregory Lan Ijiwola
Life Development Center

You're receiving this because you took part in or signed up for a Leading Lights event. To unsubscribe: ${unsubLink(email)}`;
}

async function send(to, name, link) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM, to: [to], reply_to: REPLY_TO,
      subject: "Your invitation to the Leading Lights Global Network",
      html: emailHtml(name, link, to), text: emailText(name, link, to),
      headers: flTokens.get(to)
        ? { "List-Unsubscribe": `<${FRONTLINE}/api/unsubscribe?t=${encodeURIComponent(flTokens.get(to))}>, <mailto:${UNSUB_MAILBOX}?subject=Unsubscribe>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
        : { "List-Unsubscribe": `<mailto:${UNSUB_MAILBOX}?subject=Unsubscribe>` },
    }),
  });
  return { ok: res.ok, status: res.status, body: await res.text() };
}

async function main() {
  if ((SEND || PREVIEW) && !RESEND_KEY) { console.error("No Resend key. Put it in scripts/.resend-key first."); process.exit(1); }
  if (PREVIEW) {
    const r = await send(PREVIEW, "Gregory", `${SITE}/register`);
    console.log(r.status, r.body);
    return;
  }
  const people = parseCsv(fs.readFileSync(CSV, "utf8"));
  const on = new Set();
  (await db.collection("users").get()).docs.forEach((d) => { const e = (d.get("email") || "").toLowerCase().trim(); if (e) on.add(e); });
  let t; do { const r = await admin.auth().listUsers(1000, t); r.users.forEach((u) => u.email && on.add(u.email.toLowerCase())); t = r.pageToken; } while (t);
  const sent = fs.existsSync(SENT_FILE) ? JSON.parse(fs.readFileSync(SENT_FILE, "utf8")) : {};
  const unsub = new Set(fs.existsSync(UNSUB_FILE) ? fs.readFileSync(UNSUB_FILE, "utf8").split(/\s+/).map((s) => s.toLowerCase()).filter(Boolean) : []);
  // Opted out in Frontline, and give everyone else a one-click unsubscribe token.
  const flSnap = await fl.collection("newsletterContacts").get();
  const byEmail = new Map(flSnap.docs.map((d) => [(d.get("email") || "").toLowerCase(), d]));
  for (const [e, d] of byEmail) if (d.get("optOut")) unsub.add(e);
  const needTok = [];
  for (const p of people) {
    const d = byEmail.get((p.email || "").toLowerCase());
    if (!d) continue;
    if (d.get("unsubToken")) flTokens.set(p.email, d.get("unsubToken"));
    else needTok.push(d);
  }
  if (SEND) for (let i = 0; i < needTok.length; i += 400) {
    const b = fl.batch();
    for (const d of needTok.slice(i, i + 400)) {
      const tok = crypto.randomBytes(18).toString("base64url");
      flTokens.set((d.get("email") || "").toLowerCase(), tok);
      b.update(d.ref, { unsubToken: tok });
    }
    await b.commit();
  }
  const todo = people.filter((p) => p.email && !on.has(p.email) && !sent[p.email] && !unsub.has(p.email));
  console.log(`In list: ${people.length}  on Network: ${people.filter((p) => on.has(p.email)).length}  sent before: ${people.filter((p) => sent[p.email]).length}  unsubscribed: ${people.filter((p) => unsub.has(p.email)).length}  to invite: ${todo.length}`);
  if (!SEND) return;
  let n = 0, fail = 0;
  for (const p of todo.slice(0, LIMIT)) {
    const token = crypto.randomUUID();
    await db.collection("invitations").doc(token).set({
      email: p.email, adminInvite: true, status: "pending",
      invitedById: "network-invite-script", invitedByName: "Dr. Gregory Lan Ijiwola",
      expiresAt: admin.firestore.Timestamp.fromDate(new Date(Date.now() + 60 * 864e5)),
      createdAt: admin.firestore.FieldValue.serverTimestamp(), source: "network-invites-2026-12",
    });
    const r = await send(p.email, tidy(p.first_name), `${SITE}/join/${token}`);
    if (r.ok) { sent[p.email] = new Date().toISOString(); n++; console.log("  ✓", p.email); }
    else { fail++; console.log("  ✗", p.email, r.status, r.body.slice(0, 120)); await db.collection("invitations").doc(token).delete(); }
    fs.writeFileSync(SENT_FILE, JSON.stringify(sent), { mode: 0o600 });
    await new Promise((r2) => setTimeout(r2, 600));
  }
  console.log(`\nSent ${n}. Failed ${fail}.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
