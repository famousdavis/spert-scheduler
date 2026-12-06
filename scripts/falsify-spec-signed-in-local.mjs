// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.92.2 (ACCT26 hotfix) — falsification spec: projects saved while signed in with LOCAL storage are never deleted by
// signing out or by switching to Cloud (owner ruling, 2026-12-06 (ACCT26 D5)).
// S1–S2 break the sign-out half (Path A) alone; S3–S6 break the upload half (Path B) alone, one part at a time;
// W1–W8 break one approved word change each, or the choice of words. Against the whole suite.
//
// ⚠️ Every straw is one needle, with no `also`. `falsify.mjs` passes a straw on ANY named match: the `[expect N]` in
// each id is the count measured when this spec was written, for the reader.
//
//   node scripts/falsify.mjs scripts/falsify-spec-signed-in-local.mjs
const PROVIDER = new URL("../src/ui/providers/StorageProvider.tsx", import.meta.url).pathname;
const UPLOAD = new URL("../src/infrastructure/firebase/firestore-migration.ts", import.meta.url).pathname;
const MODAL = new URL("../src/ui/components/SignOutConfirmModal.tsx", import.meta.url).pathname;
const ACCOUNT = new URL("../src/ui/components/StorageLoginModal.tsx", import.meta.url).pathname;
const AUTH = new URL("../src/ui/providers/AuthProvider.tsx", import.meta.url).pathname;
const escape = (s) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
const only = (...titles) => new RegExp(`> (?:${titles.map(escape).join("|")})$`);

// StorageProvider.signed-in-local.test.tsx — Path A.
const A1 = "the user's own Sign out keeps the projects and settings saved while signed in, and shows this browser's signed-out projects";
const A2 = "a session ended from outside the app keeps the projects saved while signed in";
const A2C = "control: a session ended from outside the app with cloud storage chosen says what it said before";
const A3 = "a different user signing in with no sign-out between keeps the first user's projects saved while signed in, and never shows them";
const A4 = "the mixture: copies kept from an earlier cloud session stay hidden in the user's own storage, never moved to this browser's signed-out storage";
const A5 = "signing in again, with local storage, finds the projects where they were";
const A6 = "control: signing out with cloud storage still clears this browser's copy of the user's cloud projects";
const ACCOUNT_LOCAL = `the account window's Sign out, with local storage chosen, asks "Sign out?"`;
const ACCOUNT_CLOUD = `the account window's Sign out, with cloud storage chosen, asks "Sign out of cloud storage?"`;
// AuthProvider.sign-out-namespaces.test.tsx — the rewritten WI-118 control.
const D5 = "control: an ordinary sign-out with local storage chosen KEEPS that user's own storage, hidden — owner ruling, 2026-12-06 (ACCT26 D5)";
// StorageProvider.signed-in-local.test.tsx — Path B.
const B1 = "uploads every project in the user's own storage to an empty cloud, and keeps them after the first cloud answer";
const B2 = "uploads this browser's signed-out projects too, once confirmed, as before";
const B3 = "uploads a project once when both namespaces hold it, even where a read of a missing document is refused";
const B4 = "the mixture: uploads what the user made in local storage, skips their own cloud project, and never uploads another person's";
// SignOutConfirmModal.test.tsx.
const TC_F = "TC-F: with cloud storage chosen, every word is as before";
// AuthProvider.test.tsx.
const TC_2 = "TC-2: silent null transition AFTER a signed-in session fires a persistent toast";
const TC_G = "TC-G: with local storage chosen, it says nothing is removed and the work saved while signed in stays hidden here";

export const testFile = "src/";

export const mutations = [
  {
    id: "S1 a sign-out with local storage chosen clears the user's storage again, as before v0.92.2 [expect 6]",
    file: PROVIDER,
    find: `  if (getPersistedMode() === "cloud") {\n    new LocalStorageRepository().clearAll();`,
    replace: `  if (getPersistedMode() !== "never") {\n    new LocalStorageRepository().clearAll();`,
    expectFailing: only(A1, A2, A3, A4, A5, D5),
  },
  {
    id: "S2 no sign-out clears the user's storage, cloud storage included [expect 2]",
    file: PROVIDER,
    find: `  if (getPersistedMode() === "cloud") {\n    new LocalStorageRepository().clearAll();`,
    replace: `  if (getPersistedMode() === "never") {\n    new LocalStorageRepository().clearAll();`,
    expectFailing: only(A6, A2C),
  },
  {
    id: "S3 the switch to Cloud uploads only this browser's signed-out projects, as before v0.92.2 [expect 4]",
    file: UPLOAD,
    find: `  for (const namespace of [uid, "local"]) {`,
    replace: `  for (const namespace of ["local"]) {`,
    expectFailing: only(B1, B2, B3, B4),
  },
  {
    id: "S4 another person's copy is uploaded too [expect 1]",
    file: UPLOAD,
    find: `      if (project && project.owner !== null && project.owner !== uid) continue;\n`,
    replace: "",
    expectFailing: only(B4),
  },
  {
    id: "S5 a project held in both namespaces is uploaded twice [expect 1]",
    file: UPLOAD,
    find: `      if (seen.has(id)) continue;\n`,
    replace: "",
    expectFailing: only(B3),
  },
  {
    id: "S6 the signed-out copy wins over the one saved while signed in [expect 1]",
    file: UPLOAD,
    find: `  for (const namespace of [uid, "local"]) {`,
    replace: `  for (const namespace of ["local", uid]) {`,
    expectFailing: only(B3),
  },
  {
    id: "W1 the local title is the cloud one [expect 2]",
    file: MODAL,
    find: `        Sign out?\n`,
    replace: `        Sign out of cloud storage?\n`,
    expectFailing: only(TC_G, ACCOUNT_LOCAL),
  },
  {
    id: "W2 the local description loses a word [expect 1]",
    file: MODAL,
    find: `        saved in this browser while signed in stay here, hidden, and come back\n`,
    replace: `        saved in this browser while signed in stay here and come back\n`,
    expectFailing: only(TC_G),
  },
  {
    id: "W3 the local detail row is named as the cloud one was [expect 1]",
    file: MODAL,
    find: `                  What stays hidden:\n`,
    replace: `                  What stays safe:\n`,
    expectFailing: only(TC_G),
  },
  {
    id: "W4 the local detail row's sentence changes [expect 1]",
    file: MODAL,
    find: `                your other devices, and the next person who uses this device\n`,
    replace: `                your other devices, and the next person on this device\n`,
    expectFailing: only(TC_G),
  },
  {
    id: "W5 each storage gets the other's title and description [expect 4]",
    file: MODAL,
    find: `{storage === "cloud" ? <CloudStorageWords /> : <LocalStorageWords />}`,
    replace: `{storage === "cloud" ? <LocalStorageWords /> : <CloudStorageWords />}`,
    expectFailing: only(TC_F, TC_G, ACCOUNT_LOCAL, ACCOUNT_CLOUD),
  },
  {
    id: "W6 the account window always says cloud storage's words [expect 1]",
    file: ACCOUNT,
    find: `        storage={isSignedInLocal ? "local" : "cloud"}`,
    replace: `        storage="cloud"`,
    expectFailing: only(ACCOUNT_LOCAL),
  },
  {
    id: "W7 the local session-ended toast says cloud storage's words [expect 1]",
    file: AUTH,
    find: `  return readPersistedStorageMode() === "cloud" ? SESSION_ENDED_MESSAGE : SESSION_ENDED_LOCAL_MESSAGE;`,
    replace: `  return SESSION_ENDED_MESSAGE;`,
    expectFailing: only(A2),
  },
  {
    id: "W8 the local session-ended toast loses a word [expect 1]",
    file: AUTH,
    find: `are kept in this browser — sign in again to see them.";`,
    replace: `are kept — sign in again to see them.";`,
    expectFailing: only(A2),
  },
  {
    id: "W9 the cloud session-ended toast says local storage's words [expect 2]",
    file: AUTH,
    find: `  return readPersistedStorageMode() === "cloud" ? SESSION_ENDED_MESSAGE : SESSION_ENDED_LOCAL_MESSAGE;`,
    replace: `  return SESSION_ENDED_LOCAL_MESSAGE;`,
    expectFailing: only(A2C, TC_2),
  },
];
