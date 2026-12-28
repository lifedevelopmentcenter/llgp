#!/usr/bin/env node
/**
 * Keep Frontline Contacts' "Network: Joined" / "Network: Not yet joined" lists in step with
 * who has an account on leadinglightsnetwork.org.
 *
 *   NODE_PATH=node_modules node scripts/sync-frontline-joined.js          dry run
 *   NODE_PATH=node_modules node scripts/sync-frontline-joined.js --apply  update Frontline
 *
 * Only touches contacts on the "Leading Lights Network" list. Needs both service-account files
 * (this repo's scripts/serviceAccount.json and the Frontline repo's admin key).
 */
const admin = require("firebase-admin");
const path = require("path");

const APPLY = process.argv.includes("--apply");
const FRONTLINE_KEY = path.join(process.env.HOME, "Documents/APPS/LDC ONBOARDING PLATFORM/ldc-platform/ldc-workforce-onboarding-firebase-adminsdk-fbsvc-6929145d3c.json");

const net = admin.initializeApp({ credential: admin.credential.cert(require("./serviceAccount.json")) }, "net");
const fl = admin.initializeApp({ credential: admin.credential.cert(require(FRONTLINE_KEY)) }, "fl");

async function main() {
  const joined = new Set();
  (await net.firestore().collection("users").get()).docs.forEach((d) => {
    const e = (d.get("email") || "").toLowerCase().trim();
    if (e && d.get("lastLoginAt")) joined.add(e);
  });
  let t; do {
    const r = await net.auth().listUsers(1000, t);
    r.users.forEach((u) => u.email && u.metadata.lastSignInTime && joined.add(u.email.toLowerCase()));
    t = r.pageToken;
  } while (t);

  const snap = await fl.firestore().collection("newsletterContacts").where("tags", "array-contains", "Leading Lights Network").get();
  const ops = [];
  for (const d of snap.docs) {
    const tags = d.get("tags") || [];
    const want = joined.has((d.get("email") || "").toLowerCase()) ? "Network: Joined" : "Network: Not yet joined";
    const next = [...tags.filter((x) => x !== "Network: Joined" && x !== "Network: Not yet joined"), want];
    if (next.length !== tags.length || !tags.includes(want)) ops.push([d.ref, next]);
  }
  console.log(`Network contacts: ${snap.size}  joined: ${snap.docs.filter((d) => joined.has((d.get("email") || "").toLowerCase())).length}  to update: ${ops.length}`);
  if (!APPLY) return;
  for (let i = 0; i < ops.length; i += 400) {
    const b = fl.firestore().batch();
    ops.slice(i, i + 400).forEach(([ref, tags]) => b.update(ref, { tags, updatedAt: new Date().toISOString() }));
    await b.commit();
  }
  console.log("Updated.");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
