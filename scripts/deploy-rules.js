#!/usr/bin/env node
/**
 * Deploys firestore.rules through the Firebase Rules API with the service account,
 * for when the firebase CLI login has expired.  node scripts/deploy-rules.js [--check]  (--check compiles only)
 */
const { GoogleAuth } = require("google-auth-library");
const fs = require("fs");
const path = require("path");
const sa = require("./serviceAccount.json");
const P = sa.project_id;
const CHECK = process.argv.includes("--check");

(async () => {
  const auth = new GoogleAuth({ credentials: sa, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const client = await auth.getClient();
  const source = { files: [{ name: "firestore.rules", content: fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8") }] };
  const base = `https://firebaserules.googleapis.com/v1/projects/${P}`;
  // Creating a ruleset compiles it; errors come back as a 400 with the issues.
  const rs = await client.request({ url: `${base}/rulesets`, method: "POST", data: { source } }).catch((e) => {
    const d = e.response?.data?.error;
    console.log("Rules have errors; not deployed.\n", d?.message ?? e.message);
    process.exit(1);
  });
  console.log("Rules compile:", rs.data.name);
  if (CHECK) return;
  const name = `projects/${P}/releases/cloud.firestore`;
  await client.request({ url: `https://firebaserules.googleapis.com/v1/${name}`, method: "PATCH", data: { release: { name, rulesetName: rs.data.name } } });
  console.log("Deployed", rs.data.name);
})().catch((e) => { console.error(e.response?.data ?? e); process.exit(1); });
