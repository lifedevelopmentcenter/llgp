import { auth } from "@/lib/firebase/config";

/** Leading Lights University's public address. */
export const UNIVERSITY = "https://theleadinglights.org/university";

/**
 * Opens a University page in a new tab with the member already signed in. The ID token goes in a
 * form post to the University's /api/handoff (never in the URL); the University checks it (same
 * Firebase project) and signs the member in there. Signed out, or popup blocked: the plain link opens.
 * Use as the onClick of an <a href={UNIVERSITY + path} target="_blank">.
 */
export function openUniversity(e: { preventDefault(): void }, path: string) {
  const user = auth.currentUser;
  if (!user) return; // let the plain link open
  e.preventDefault();
  const name = `llu-${Date.now()}`;
  // Open the tab now, while the click still counts, so the browser doesn't block it.
  const w = window.open("about:blank", name);
  if (!w) {
    window.open(UNIVERSITY + path, "_blank", "noopener");
    return;
  }
  user
    .getIdToken()
    .then((idToken) => {
      const f = document.createElement("form");
      f.method = "POST";
      f.action = `${UNIVERSITY}/api/handoff`;
      f.target = name;
      f.style.display = "none";
      for (const [k, v] of Object.entries({ idToken, next: path || "/" })) {
        const i = document.createElement("input");
        i.type = "hidden";
        i.name = k;
        i.value = v;
        f.appendChild(i);
      }
      document.body.appendChild(f);
      f.submit();
      f.remove();
    })
    .catch(() => {
      w.location.href = UNIVERSITY + path;
    });
}

/** Path inside the University for a full University URL, or null if it isn't one. */
export function universityPath(href: string) {
  return href.startsWith(UNIVERSITY) ? href.slice(UNIVERSITY.length) || "/" : null;
}
