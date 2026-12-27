// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.94.2 — falsification spec: the December 31, 2026 editions of the Terms of Service and Privacy Policy. A person
// whose record names the October 26 editions is asked again; one who already accepted the December 31 editions in
// another app is not, and that app's record is left as it was. Each straw is run ALONE against
// `terms-edition.test.tsx`; the named test must fail. (The consent window's and the sign-out banner's straws are in
// `falsify-spec-legal-words.mjs`; the consent version's is P41 in `falsify-spec-ai-progress.mjs`.)
//
//   node scripts/falsify.mjs scripts/falsify-spec-terms-edition.mjs
const p = (rel) => new URL(`../${rel}`, import.meta.url).pathname;
const LEGAL = p("src/app/legal-constants.ts");
const TERMS = p("src/ui/account/session/terms.ts");

export const testFile = "src/ui/account/tests/terms-edition.test.tsx";
export const mutations = [
  {
    id: "TE1 the Terms version stays October 26: a person on that record is not asked again",
    file: LEGAL,
    find: 'export const TOS_VERSION = "12-31-2026";',
    replace: 'export const TOS_VERSION = "10-26-2026";',
    expectFailing: /a stored acceptance and a record of the October 26 editions: signed out, to accept again/,
  },
  {
    id: "TE2 the Terms version stays October 26: a person who accepted in another app is asked again",
    file: LEGAL,
    find: 'export const TOS_VERSION = "12-31-2026";',
    replace: 'export const TOS_VERSION = "10-26-2026";',
    expectFailing: /already accepted in another app: let through, stored here, and that record untouched/,
  },
  {
    id: "TE3 the Privacy Policy version stays October 26",
    file: LEGAL,
    find: 'export const PRIVACY_POLICY_VERSION = "12-31-2026";',
    replace: 'export const PRIVACY_POLICY_VERSION = "10-26-2026";',
    expectFailing: /then accepted at the next sign-in: the record names the December 31 editions/,
  },
  {
    id: "TE4 a stored acceptance of any version passes",
    file: TERMS,
    find: "return localStorage.getItem(LS_TOS_ACCEPTED_VERSION) === TOS_VERSION;",
    replace: "return localStorage.getItem(LS_TOS_ACCEPTED_VERSION) !== null;",
    expectFailing: /a stored acceptance and a record of the October 26 editions: signed out, to accept again/,
  },
  {
    id: "TE5 a record of any version passes",
    file: TERMS,
    find: 'return snap.exists() && snap.data()?.tosVersion === TOS_VERSION ? "current" : "not-current";',
    replace: 'return snap.exists() ? "current" : "not-current";',
    expectFailing: /no stored acceptance and a record of the October 26 editions: signed out/,
  },
  {
    id: "TE6 the record is not read: a person who accepted in another app is asked again",
    file: TERMS,
    find: "    read = await readRecord(u.uid);",
    replace: '    read = "not-current";',
    expectFailing: /already accepted in another app: let through, stored here, and that record untouched/,
  },
  {
    id: "TE7 an owed acceptance of an older edition counts",
    file: TERMS,
    find: "  return pendingAcceptanceFor(localStorage, uid)?.version === TOS_VERSION;",
    replace: "  return pendingAcceptanceFor(localStorage, uid) !== null;",
    expectFailing: /still owed to the record: signed out, and never written as December 31/,
  },
  {
    id: "TE8 a sign-in writes over a record that is already current",
    file: TERMS,
    find: "  } else if (snap.data()?.tosVersion !== TOS_VERSION) {",
    replace: "  } else {",
    expectFailing: /a sign-in here after accepting the December 31 editions in another app: that record untouched/,
  },
  {
    id: "TE9 an outdated record is left as it is",
    file: TERMS,
    find: "  } else if (snap.data()?.tosVersion !== TOS_VERSION) {",
    replace: "  } else if (snap.data()?.tosVersion === undefined) {",
    expectFailing: /an acceptance owed over an October 26 record records the December 31 editions/,
  },
];
