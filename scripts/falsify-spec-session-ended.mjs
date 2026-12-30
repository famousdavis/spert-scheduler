// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Falsification spec: signing out does not wait for the old Firestore instance, and an answer that comes after its
// session has ended changes nothing. Each rule undone alone. The filter below runs every test file with "session-ended"
// in its path.
//
//   node scripts/falsify.mjs scripts/falsify-spec-session-ended.mjs
const at = (path) => new URL(`../src/${path}`, import.meta.url).pathname;
const FIREBASE = at("infrastructure/firebase/firebase.ts");
const STEPS = at("ui/account/session/steps.ts");
const TERMS = at("ui/account/session/terms.ts");
const LEAVE = at("ui/hooks/leave-shared-project.ts");
const SYNC = at("ui/hooks/use-cloud-sync.ts");
const SHARING = at("ui/components/SharingSection.tsx");
const PAGE = at("ui/pages/ProjectsPage.tsx");
const CONNECT = at("ui/hooks/use-ai-connectivity.ts");

const SWAP = "  replaceFirestore();\n";
const WAIT = `  const { db: old } = await import("@infrastructure/firebase/firebase");
  replaceFirestore();
  if (old) await (await import("firebase/firestore")).terminate(old);
`;
const RACE = "await untilSessionEnds(driver.leaveProject(project.id), currentSessionEnd())";
const NO_RACE = "await driver.leaveProject(project.id)";
const ENDED = "if (outcome === SESSION_ENDED || sessionGeneration() !== session) return null;";
const OWN_MARK = "if (sessionGeneration() === session) clearLeaving(project.id);";
const GONE = "if (!result) return; // the session has ended";
const KEY = "key={user?.uid} ";
const NO_INSTANCE = "    db = null;\n";
const LATE = "      if (sessionGeneration() !== session) return; // answered after the session it was asked in\n";

const wait = (id, name) => ({ id, file: STEPS, find: SWAP, replace: WAIT, expectFailing: name });
const thrown = (id, name) => ({ id, file: FIREBASE, find: NO_INSTANCE, replace: "    throw e;\n", expectFailing: name });
const unchecked = (id, name) => ({
  id, file: LEAVE, find: RACE, replace: NO_RACE, also: { find: ENDED, replace: "" }, expectFailing: name,
});
const noKey = (id, name) => ({ id, file: SHARING, find: KEY, replace: "", expectFailing: name });

const SWITCHED = "    if (sessionGeneration() !== session) return true;\n";
const switched = (id, name) => ({ id, file: CONNECT, find: SWITCHED, replace: "", expectFailing: name });

export const testFile = "session-ended";

export const mutations = [
  // -- the sign-out -------------------------------------------------------------------------------
  wait("W1  the steps wait for the old instance: by choice", /not answered > signing out by choice finishes/),
  wait("W2  the same, signed out in another tab", /not answered > a sign-out from another tab finishes/),
  wait("W3  the same, a change of person", /not answered > a change of person finishes/),
  wait("W4  the same, changed Terms", /not answered > a sign-out for changed Terms finishes/),
  wait("W5  the same, Continue without signing in", /not answered > "Continue without signing in" finishes/),
  { id: "W6  the Connect AI end is not waited for", file: STEPS, find: "await endAiSessionForSignOut();", replace: "endAiSessionForSignOut().catch(() => {});", expectFailing: /comes after the Connect AI session's end/ },
  { id: "W7  the instance is ended before the Connect AI session", file: STEPS, find: "  await endAiSessionForSignOut();\n", replace: "  replaceFirestore();\n  await endAiSessionForSignOut();\n", expectFailing: /comes after the Connect AI session's end/ },
  { id: "W8  a failed end is not caught", file: FIREBASE, find: "terminate(db).catch((e: unknown) => {", replace: "terminate(db).then((e: unknown) => {", expectFailing: /a failure is logged, and the sign-out finishes/ },
  // -- no new instance ----------------------------------------------------------------------------
  thrown("N1  the failure goes to the caller: by choice", /can be made > signing out by choice finishes/),
  thrown("N2  the same, signed out in another tab", /can be made > a sign-out from another tab finishes/),
  thrown("N3  the same, changed Terms", /can be made > a sign-out for changed Terms finishes/),
  thrown("N4  the same, a change of person", /can be made > a change of person finishes/),
  { id: "N5  the ended instance is kept", file: FIREBASE, find: NO_INSTANCE, replace: "", expectFailing: /can be made > signing out by choice finishes/ },
  { id: "N6  without an instance, the record reads as current", file: TERMS, find: '  const snap = await getDoc(doc(requireDb(), "users", uid));\n', replace: '  if (!db) return "current";\n  const snap = await getDoc(doc(db, "users", uid));\n', expectFailing: /nothing is stored as accepted without a read/ },
  { id: "N7  without an instance, the record counts as written", file: TERMS, find: '  const ref = doc(requireDb(), "users", u.uid);\n', replace: '  if (!db) return;\n  const ref = doc(db, "users", u.uid);\n', expectFailing: /keeps the Terms record owed/ },
  { id: "N8  a second sign-out ends an instance that is not there", file: FIREBASE, find: "if (!app || !db) return;", replace: "if (!app) return;", also: { find: "terminate(db)", replace: "terminate(db!)" }, expectFailing: /a second sign-out, with no instance to end/ },
  // -- a Leave ------------------------------------------------------------------------------------
  { id: "L1  the session is not compared after the answer", file: LEAVE, find: ENDED, replace: "if (outcome === SESSION_ENDED) return null;", expectFailing: /made just before the session ends/ },
  { id: "L2  the answer is not raced with the session's end", file: LEAVE, find: RACE, replace: NO_RACE, expectFailing: /never answered > ends with its session/ },
  unchecked("L3  neither: made", /a Leave answered after its session has ended > made: nothing/),
  unchecked("L4  neither: refused", /a Leave answered after its session has ended > refused: nothing/),
  unchecked("L5  neither: the listener refused first", /after the project's listener was refused/),
  unchecked("L6  neither: from the Sharing section, made", /from the Sharing section.* > made/),
  unchecked("L7  neither: from the Sharing section, refused", /from the Sharing section.* > refused/),
  unchecked("L8  neither: from a tile, made", /from a tile.* > made/),
  unchecked("L9  neither: from a tile, refused", /from a tile.* > refused/),
  { id: "L10 the Sharing section goes on as after a Leave", file: SHARING, find: GONE, replace: 'if (!result) return void navigate("/projects");', expectFailing: /from the Sharing section.* > made/ },
  { id: "L11 the tile goes on as after a Leave", file: PAGE, find: GONE, replace: "if (!result) return void newProjectRef.current?.focus();", expectFailing: /from a tile.* > made/ },
  // -- its mark -----------------------------------------------------------------------------------
  { id: "M1  a session's end keeps the marks", file: STEPS, find: "  forgetLeaving();\n", replace: "", expectFailing: /does not silence a loss of access/ },
  { id: "M2  the mark goes before the listeners stop", file: LEAVE, find: OWN_MARK, replace: "clearLeaving(project.id);", expectFailing: /stays on until the listeners stop/ },
  { id: "M3  a late answer clears a newer mark", file: LEAVE, find: OWN_MARK, replace: "clearLeaving(project.id);", also: { find: RACE, replace: NO_RACE }, expectFailing: /belongs to its own session/ },
  // -- the Terms record ---------------------------------------------------------------------------
  { id: "T1  a late refusal sets the flag", file: TERMS, find: "      if (sessionGeneration() !== session) return;\n", replace: "", expectFailing: /sets nothing on the page/ },
  { id: "T2  a late success pays a newer debt", file: TERMS, find: "if (sessionGeneration() === session) removePending", replace: "removePending", expectFailing: /leaves a record owed since then/ },
  // -- the other answers --------------------------------------------------------------------------
  noKey("S1  the section is not the person's: removing", /removing a person, refused/),
  noKey("S2  the same: a role", /changing a role, refused/),
  noKey("S3  the same: the members, a success", /the list of members, a success/),
  noKey("S4  the same: the members, a refusal", /the list of members, a refusal/),
  { id: "P1  Export: read", file: PAGE, find: `${LATE}      if (!raw) {`, replace: "      if (!raw) {", expectFailing: /Export.* > read/ },
  { id: "P2  Export: not read", file: PAGE, find: `${LATE}      if (!raw) {`, replace: "      if (!raw) {", expectFailing: /Export.* > not read/ },
  { id: "P3  Delete: made", file: PAGE, find: `${LATE}      removeCorruptedProject(projectId);`, replace: "      removeCorruptedProject(projectId);", expectFailing: /Delete.* > made/ },
  { id: "P4  Delete: refused", file: PAGE, find: "          if (sessionGeneration() !== session) return;\n", replace: "", expectFailing: /Delete.* > refused/ },
  { id: "D1  a save refused", file: SYNC, find: "if (!stopped) reportCloudSyncError();", replace: "reportCloudSyncError();", expectFailing: /a save refused says nothing/ },
  { id: "D5  a save refused is quiet only once the steps are done", file: SYNC, find: "if (!stopped) reportCloudSyncError();", replace: "if (useSessionStore.getState().user?.uid === uid) reportCloudSyncError();", expectFailing: /a save refused while the sign-out's steps still run/ },
  { id: "D2  a create refused", file: SYNC, find: "              if (sessionEnded()) return;\n", replace: "", expectFailing: /a create refused removes nothing/ },
  { id: "D3  a create made", file: SYNC, find: "if (!sessionEnded() && getProject(project.id)) {", replace: "if (getProject(project.id)) {", expectFailing: /a create made adds no listener/ },
  { id: "D4  a delete refused", file: SYNC, find: "if (!sessionEnded()) reportCloudSyncError();", replace: "reportCloudSyncError();", expectFailing: /a delete refused says nothing/ },
  // -- the Read Mode switch -----------------------------------------------------------------------
  switched("R1  the switch, on: the page still there", /on \(true\), made, the page still there/),
  switched("R2  the switch, off: the page still there", /off \(false\), made, the page still there/),
  switched("R3  the switch, on: in the next session", /on \(true\), made, in the next session/),
  switched("R4  the switch, off: in the next session", /off \(false\), made, in the next session/),
  { id: "R5  a refusal after the end is shown", file: CONNECT, find: "return sessionGeneration() !== session;", replace: "return false;", expectFailing: /on \(true\), refused, the page still there/ },
  { id: "R6  a page that was only left stores no choice", file: CONNECT, find: SWITCHED, replace: "    if (activeSessionIdRef.current !== sessionId) return true;\n", expectFailing: /off, the project page left before the answer/ },
  { id: "R7  a change made after the end is shown as an error", file: CONNECT, find: SWITCHED, replace: SWITCHED.replace("true", "false"), expectFailing: /made after the session has ended: no error line/ },
  { id: "R8  a refusal after the end is shown as an error", file: CONNECT, find: "return sessionGeneration() !== session;", replace: "return false;", expectFailing: /refused after the session has ended: no error line/ },
  { id: "R9  a refusal in its own session is not shown (control)", file: CONNECT, find: "return sessionGeneration() !== session;", replace: "return true;", expectFailing: /control: refused in its own session, the error line is shown/ },
];
