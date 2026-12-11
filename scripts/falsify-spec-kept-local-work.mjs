// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// v0.92.3 (ACCT26 hotfix 2) — falsification spec: in a signed-in (uid) namespace, the cloud's answer (sweepOrphans) and
// clearAll remove only a PROVEN cloud copy — a stored object with a non-empty string `owner` — so nothing the user made
// in local storage is deleted when this browser's storage mode was already "cloud".
// K1 breaks the sweep half alone; K2 the clear half alone; K3–K5 and K8 the rule; K6 the index; K7 the signed-out
// namespace. Against the whole suite.
//
// ⚠️ Every straw is one needle, with no `also`. `falsify.mjs` passes a straw on ANY named match: the `[expect N]` in
// each id is the count measured when this spec was written, for the reader.
//
//   node scripts/falsify.mjs scripts/falsify-spec-kept-local-work.mjs
const REPO = new URL("../src/infrastructure/persistence/local-storage-repository.ts", import.meta.url).pathname;
const escape = (s) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
const only = (...titles) => new RegExp(`> (?:${titles.map(escape).join("|")})$`);

// StorageProvider.signed-in-local.test.tsx — Path C.
const C1 = "C1 the first cloud answer keeps what he made in local storage, out of the list, and still sweeps the revoked copy";
const C2 = "C2 a first cloud answer with no projects keeps what he made in local storage, and still sweeps every cloud copy";
const C3 = "C3 an invitation's re-fetch keeps it too, and still sweeps a copy the cloud no longer names";
const C4 = "C4 signing out with cloud storage chosen keeps it, and still clears every cloud copy";
const C5 = "C5 a different user signing in with no sign-out between keeps it, never shows it, and still clears the first user's cloud copies";
const C6 = "C6 Discard on the switch to local storage keeps it, and still removes the cloud copies";
const C7 = "C7 Keep on the switch to local storage keeps it stored and lists the cloud's copies only, so it stays out of sight";
const C8 = "C8 a later switch to Cloud does not upload it (it is not in the list), and it stays stored";

// local-storage-repository.test.ts — the unit table, one row per stored value, for each remover.
const SWEEP = "replaceIndex, for a key the cloud does not name: ";
const CLEAR = "clearAll: ";
const KEPT = [
  "owner null (made in local storage) is kept",
  "owner absent is kept",
  "owner an empty string is kept",
  "a value that is not an object is kept",
  "a value that will not parse is kept",
];
const REMOVED = ["owner this user (their cloud copy) is removed", "owner another user (a shared copy) is removed"];
const ALL_ROWS = [...KEPT, ...REMOVED];
const SIGNED_OUT_CLEAR = "clearAll in this browser's signed-out storage still removes every project, whatever its owner";

// The six SD-3 / SD-1 tests re-fixtured in v0.92.3 with a string owner, assertions unchanged.
const SD3_SWEEP = "SD-3: replaceIndex sweeps a UID-namespace data key the cloud no longer names — indexed or orphaned";
const SD3_CLEAR = "SD-3: clearAll sweeps an unindexed orphan in a UID namespace";
const SD3_NAMESPACE = "clearAll wipes only the current namespace, not other users' data";
const SD3_C2 =
  "C2 SD-3: clearing a signed-in user's storage (sign-out cleanup / Discard) now removes a key its list does not name too — an orphaned cloud-mirror copy must not outlive the wipe; other namespaces stay untouched";
const SD3_T4 =
  "T4 SD-3: the cloud's answer replaces this browser's copy of the signed-in user's list, and a project it no longer names is swept from the device, not merely unlisted";
const SD1 = "SD-1: Discard clears the signed-in (UID) namespace — the cloud mirror — and leaves the signed-out 'local' copy alone";
// v0.92.2's own SD-3 controls (StorageProvider.signed-in-local.test.tsx), which K5 also breaks.
const A2C = "control: a session ended from outside the app with cloud storage chosen says what it said before";
const A6 = "control: signing out with cloud storage still clears this browser's copy of the user's cloud projects";
const B4 = "the mixture: uploads what the user made in local storage, skips their own cloud project, and never uploads another person's";
// The signed-out namespace's existing clearAll tests, which K7 also breaks.
const LOCAL_CLEAR = "removes every indexed project and the index itself";
const LOCAL_EXPLICIT = "explicit 'local' clearAll clears local even when active namespace is UID";
const LOCAL_TWO_TABS = "C1 clearing this browser's signed-out storage (Discard local copy) removes the projects its index left out as well";

export const testFile = "src/";

export const mutations = [
  {
    id: "K1 the cloud's answer sweeps every key it does not name again, as before v0.92.3 [expect 13]",
    file: REPO,
    find: `      if (id !== "" && !keepSet.has(id) && isCloudCopy(localStorage.getItem(key))) localStorage.removeItem(key);`,
    replace: `      if (id !== "" && !keepSet.has(id)) localStorage.removeItem(key);`,
    expectFailing: only(C1, C2, C3, C4, C5, C6, C7, C8, ...KEPT.map((r) => SWEEP + r)),
  },
  {
    id: "K2 clearAll removes every key in a signed-in user's storage again, as before v0.92.3 [expect 8]",
    file: REPO,
    find: `      if (!signedIn || isCloudCopy(localStorage.getItem(key))) localStorage.removeItem(key);`,
    replace: `      localStorage.removeItem(key);`,
    expectFailing: only(C4, C5, C6, ...KEPT.map((r) => CLEAR + r)),
  },
  {
    id: "K3 only a null owner counts as made in local storage: an absent or empty one is taken for a cloud copy [expect 4]",
    file: REPO,
    find: `    return typeof owner === "string" && owner !== "";`,
    replace: `    return owner !== null;`,
    expectFailing: only(SWEEP + KEPT[1], CLEAR + KEPT[1], SWEEP + KEPT[2], CLEAR + KEPT[2]),
  },
  {
    id: "K4 a value that will not parse is taken for a cloud copy [expect 2]",
    file: REPO,
    find: `    return typeof owner === "string" && owner !== "";\n  } catch {\n    return false;`,
    replace: `    return typeof owner === "string" && owner !== "";\n  } catch {\n    return true;`,
    expectFailing: only(SWEEP + KEPT[4], CLEAR + KEPT[4]),
  },
  {
    id: "K5 nothing is ever a cloud copy: SD-3 no longer removes a revoked or deleted copy [expect 21]",
    file: REPO,
    find: `    return typeof owner === "string" && owner !== "";`,
    replace: `    return false;`,
    expectFailing: only(
      C1, C2, C3, C4, C5, C6, C7, C8, A2C, A6, B4,
      ...REMOVED.map((r) => SWEEP + r),
      ...REMOVED.map((r) => CLEAR + r),
      SD3_SWEEP, SD3_CLEAR, SD3_NAMESPACE, SD3_C2, SD3_T4, SD1,
    ),
  },
  {
    id: "K6 the cloud's answer leaves this browser's list as it was, so kept work stays listed [expect 14]",
    file: REPO,
    find: `  replaceIndex(ids: string[]): void {\n    localStorage.setItem(this.indexKey, JSON.stringify(ids));\n`,
    replace: `  replaceIndex(ids: string[]): void {\n`,
    expectFailing: only(C1, C2, C3, C7, C8, ...ALL_ROWS.map((r) => SWEEP + r), SD3_SWEEP, SD3_T4),
  },
  {
    id: "K7 this browser's signed-out storage keeps projects through clearAll too [expect 4]",
    file: REPO,
    find: `    const signedIn = this.namespace !== SIGNED_OUT_NAMESPACE;`,
    replace: `    const signedIn = true;`,
    expectFailing: only(SIGNED_OUT_CLEAR, LOCAL_CLEAR, LOCAL_EXPLICIT, LOCAL_TWO_TABS),
  },
  {
    id: "K8 an empty owner is taken for a cloud copy [expect 2]",
    file: REPO,
    find: `    return typeof owner === "string" && owner !== "";`,
    replace: `    return typeof owner === "string";`,
    expectFailing: only(SWEEP + KEPT[2], CLEAR + KEPT[2]),
  },
];
