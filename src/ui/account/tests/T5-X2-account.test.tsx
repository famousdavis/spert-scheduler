// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * T5 (integration), T3, X2, F21, F23 and F24 (v0.93.0, ACCT26 WP4c; design 1d §7.1–§7.3, 1e §7.1, §7.3), through the
 * REAL frame and, for T5, the REAL `AccountProvider`: the session's controller, the account's first load, the
 * per-account phase, the move and the end step, over WP4b's auth fake and WP2's rules-aware Firestore fake.
 *
 * - T5: D10 opens the upload dialog once (with the first-visit line) when its four conditions hold, each negated alone
 *   keeps it shut; it is consumed once; an invite token defers it; an uncounted row alone leaves it shut (E4). After an
 *   interactive sign-in it opens only for a counted row touched in this page or held for the account.
 * - T3: I8's must-find enumerator after each of the four sign-outs and a cold boot that settles signed out, with the
 *   named exceptions and a planted positive control.
 * - X2: two people in one page; a session ending mid-phase and mid-move; a stop after every write of the move.
 * - F21 (ruling 27), F23 (ruling 37), F24 (ruling 40).
 *
 * Each case names its falsifier; each was run once (WP4c report).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, screen, within } from "@testing-library/react";

vi.mock("firebase/auth", async () => (await import("./fakes/auth")).fakeAuth.module);
vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => (await import("./fakes/firebase-module")).firebaseModule);

import type { Project } from "@domain/models/types";
import { INVITE_SESSION_KEY } from "@app/constants";
import { useProjectStore } from "@ui/hooks/use-project-store";
import {
  BOOT_KEY, D10_KEY, DISMISSED_PREFIX, FIRST_REPORT_KEY, HINT_KEY, HOLD_PREFIX, UPLOAD_PREFIX, activeScenariosKey,
  collapsedSectionsKey, judgedKey, parseProjectKey, preferencesKey, projectIndexKey, uploadKey,
} from "../core/keys";
import { listHolds } from "../core/holds";
import { runBootPhase } from "../core/boot";
import { fingerprint } from "../core/content-form";
import { getRecord } from "../core/records";
import { _setAccountLockForTests, moveTicked } from "../session/account-phase";
import { useAccountStateStore } from "../session/account-state";
import { popupSignIn, resolveUnsent, signOutByChoice, _setFlushBoundForTests } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import { fakeAuth } from "./fakes/auth";
import { fakeFirestore, projectPath } from "./fakes/firestore";
import { fakeLock, makeProject, put } from "./support";
import { A, B, acceptHere, newPage, recordOnServer, restore, settle } from "./session-support";
import { freshPage, mount, restoreAt, seedOwn } from "./frame-support";

const V = "uid-v";
const FIRST_VISIT = "upload-first-visit";

/** Everything in localStorage now. */
const snapshot = (): Record<string, string> => ({ ...localStorage });

/** A reload: a new page with this browser's storage as it is (and a remembered session of `u`). */
async function reload(u = A): Promise<void> {
  const keep = snapshot();
  const server = [...fakeFirestore.server.entries()].map(([p, d]) => [p, JSON.parse(JSON.stringify(d))] as const);
  cleanup();
  freshPage(u);
  for (const [k, v] of Object.entries(keep)) localStorage.setItem(k, v);
  for (const [p, d] of server) fakeFirestore.seed(p, d);
  fakeFirestore.ctl.uid = u.uid;
  await restoreAt("/projects", u);
  await act(async () => settle());
}

async function signOut(): Promise<void> {
  await act(async () => {
    await signOutByChoice();
    await settle();
  });
}

const accountDocs = (name: string) =>
  [...fakeFirestore.server.entries()].filter(([p, d]) => p.startsWith("spertscheduler_projects/") && (d as { name?: string }).name === name);

const uploadOpen = (): boolean => useAccountStateStore.getState().upload.open;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  _setAccountLockForTests(null);
  _setFlushBoundForTests(5000);
  vi.restoreAllMocks();
});

// ── T5 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

interface D10Case {
  oldMode: "local" | "cloud";
  liveSignal: boolean;
  consumed: boolean;
  token: boolean;
}
const D10_OPEN: D10Case = { oldMode: "local", liveSignal: true, consumed: false, token: false };

/** A restore through the REAL provider with D10's conditions as given and one counted `local` row. */
async function d10Restore(c: D10Case, local: Project = makeProject("Left here", 1)): Promise<void> {
  newPage({ hint: true, listen: false });
  fakeFirestore.ctl.uid = A.uid;
  acceptHere();
  localStorage.setItem(BOOT_KEY, JSON.stringify({ oldMode: c.oldMode, liveSignal: c.liveSignal, sameLoad: "earlier" }));
  if (c.consumed) localStorage.setItem(D10_KEY, "consumed");
  if (c.token) sessionStorage.setItem(INVITE_SESSION_KEY, "tok-1");
  put(localStorage, "local", local);
  mount("/projects", true);
  await act(async () => {
    await restore(A);
    await settle();
  });
}

describe("T5: D10 through the real provider", () => {
  // Falsifier: candidates.ts `d10Decision` · drop `boot.oldMode === "local"` → red ("oldMode cloud" opens).
  it("its four conditions hold: the dialog opens once, with the first-visit line; d10 is consumed", async () => {
    await d10Restore(D10_OPEN);
    expect(uploadOpen()).toBe(true);
    expect(await screen.findByTestId(FIRST_VISIT)).toBeInTheDocument();
    expect(localStorage.getItem(D10_KEY)).toBe("consumed");
  });

  // Falsifiers: drop each condition of `d10Decision` alone (oldMode, liveSignal, the d10 marker, the token) → its row red.
  it.each([
    ["oldMode cloud", { ...D10_OPEN, oldMode: "cloud" as const }],
    ["no live signal", { ...D10_OPEN, liveSignal: false }],
    ["already consumed", { ...D10_OPEN, consumed: true }],
    ["an invite token", { ...D10_OPEN, token: true }],
  ])("%s: it does not open", async (_w, c) => {
    await d10Restore(c);
    expect(uploadOpen()).toBe(false);
  });

  it("an invite token defers it: not consumed at that settle", async () => {
    await d10Restore({ ...D10_OPEN, token: true });
    expect(localStorage.getItem(D10_KEY)).toBeNull();
  });

  // Falsifier: account-phase.ts `openByItself` · `consumeD10` only when it opens → red.
  it("E4: an uncounted local row alone (an owner = V copy) leaves it shut, and it is consumed all the same", async () => {
    await d10Restore(D10_OPEN, makeProject("V's copy", 1, V));
    expect(uploadOpen()).toBe(false);
    expect(localStorage.getItem(D10_KEY)).toBe("consumed");
  });

  it("consumed once: the next settle in this browser does not open it again", async () => {
    await d10Restore(D10_OPEN);
    expect(uploadOpen()).toBe(true);
    await signOut();
    acceptHere(); // a sign-out removes the stored acceptance (§9.3); the next sign-in accepted again
    await act(async () => {
      fakeAuth.report(A);
      await settle();
    });
    expect(useSessionStore.getState().status).toBe("signedIn");
    expect(uploadOpen()).toBe(false);
  });
});

describe("T5: the interactive auto-open (contract §7.2; 1f ruling 50)", () => {
  async function signedOutPage(seed: () => void): Promise<void> {
    newPage({ status: "signedOut", listen: false });
    fakeFirestore.ctl.uid = A.uid;
    acceptHere();
    seed();
    mount("/projects", true);
    await act(async () => settle());
  }

  async function popupAs(u = A): Promise<void> {
    fakeAuth.ctl.popup = u;
    await act(async () => {
      await popupSignIn("google");
      await settle();
    });
    expect(useSessionStore.getState().status).toBe("signedIn");
  }

  // Falsifier: controller.ts `settleSignedIn` · take the touched set AFTER `forgetTouched()` → red.
  it("a project made in this page while signed out opens it after an interactive sign-in", async () => {
    await signedOutPage(() => {});
    act(() => {
      useProjectStore.getState().addProject("Made here", null);
    });
    await popupAs();
    expect(uploadOpen()).toBe(true);
  });

  it("an untouched counted local row does not open it (only the line and Review… list it)", async () => {
    await signedOutPage(() => put(localStorage, "local", makeProject("Old local", 1)));
    await popupAs();
    expect(uploadOpen()).toBe(false);
    expect(screen.getByTestId("account-notice-candidates")).toBeInTheDocument();
  });

  // Falsifier: candidates.ts `shouldOpenAfterInteractiveSignIn` · open for any held row (counted or not) → red.
  it("a counted held row opens it; an uncounted held row (owner = U, no row) does not", async () => {
    await signedOutPage(() => put(localStorage, A.uid, makeProject("Uncounted held", 1, A.uid)));
    await popupAs();
    expect(uploadOpen()).toBe(false);
    cleanup();
    await signedOutPage(() => put(localStorage, A.uid, makeProject("Counted held", 1)));
    await popupAs();
    expect(uploadOpen()).toBe(true);
  });
});

// ── T3: I8's enumerator ─────────────────────────────────────────────────────────────────────────────────────────

/** The live cache of A (boot cloud, first report A): entries equal to the account's rows, an owner = V entry, and A's
 *  index, settings and view state. Returns the account's ids. */
function seedLiveCache(): string[] {
  localStorage.setItem(BOOT_KEY, JSON.stringify({ oldMode: "cloud", liveSignal: true, sameLoad: "earlier" }));
  localStorage.setItem(FIRST_REPORT_KEY, JSON.stringify(A.uid));
  const own = makeProject("Own", 1, A.uid);
  const nullOwner = makeProject("No owner", 1);
  const theirs = makeProject("Theirs", 1, V);
  seedOwn(own);
  seedOwn(nullOwner);
  seedOwn(theirs, V, { [V]: "owner", [A.uid]: "editor" });
  for (const p of [own, nullOwner, theirs]) put(localStorage, A.uid, p);
  localStorage.setItem(projectIndexKey(A.uid), JSON.stringify([own.id, nullOwner.id, theirs.id]));
  localStorage.setItem(preferencesKey(A.uid), JSON.stringify({ dateFormat: "YYYY/MM/DD" }));
  localStorage.setItem(activeScenariosKey(A.uid), JSON.stringify({ [own.id]: own.scenarios[0]!.id }));
  localStorage.setItem(collapsedSectionsKey(A.uid), JSON.stringify({ [own.id]: ["grid"] }));
  return [own.id, nullOwner.id, theirs.id];
}

/** I8's named exceptions: holds, upload records, dismissal flags, held namespaces (uid ≠ L), `local` entries. */
function excepted(key: string, L: string): boolean {
  if (key.startsWith(HOLD_PREFIX) || key.startsWith(UPLOAD_PREFIX) || key.startsWith(DISMISSED_PREFIX)) return true;
  if (key === projectIndexKey("local")) return true;
  const pk = parseProjectKey(key);
  return pk !== null && pk.ns !== L;
}

/** I8 (ruling 32): every key and value naming an account id outside the named exceptions, and anything of L's. */
function i8Violations(accountIds: readonly string[], L: string): string[] {
  const all = Object.entries(snapshot());
  const naming = all
    .filter(([key, value]) => !excepted(key, L) && accountIds.some((id) => key.includes(id) || value.includes(id)))
    .map(([key]) => key);
  const ofL = [projectIndexKey(L), preferencesKey(L), activeScenariosKey(L), collapsedSectionsKey(L), judgedKey(L)]
    .filter((key) => localStorage.getItem(key) !== null);
  const entriesOfL = all.map(([key]) => key).filter((key) => parseProjectKey(key)?.ns === L);
  return [...new Set([...naming, ...ofL, ...entriesOfL])];
}

describe("T3: I8 after the four sign-outs and a cold boot that settles signed out", () => {
  async function liveSession(): Promise<string[]> {
    freshPage();
    const ids = seedLiveCache();
    await restoreAt();
    await act(async () => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    return ids;
  }

  // Falsifier T3-F1: steps.ts `runEndStepAfterSettle` · return at once (skip the end step) → red on every row.
  it("the positive control: a planted account id is found, and a run with it fails", async () => {
    const ids = await liveSession();
    await signOut();
    expect(i8Violations(ids, A.uid)).toEqual([]);
    localStorage.setItem("spert-scheduler:zz-planted", JSON.stringify({ id: ids[0] }));
    expect(i8Violations(ids, A.uid)).toEqual(["spert-scheduler:zz-planted"]);
  });

  it("by choice", async () => {
    const ids = await liveSession();
    await signOut();
    expect(i8Violations(ids, A.uid)).toEqual([]);
  });

  it("signed out elsewhere", async () => {
    const ids = await liveSession();
    await act(async () => {
      fakeAuth.report(null);
      await settle();
    });
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(i8Violations(ids, A.uid)).toEqual([]);
  });

  // F24 also: `writeFirstReport` moved to the settle (1e's falsifier) → red (`first-report` reads null).
  it("the Terms sign-out (F24: the release load restores A, then the Terms check signs A out)", async () => {
    freshPage();
    const ids = seedLiveCache();
    // The release load: v0.92.3's state (cloud mode, an older acceptance), and THIS load's boot phase.
    localStorage.removeItem(BOOT_KEY);
    localStorage.removeItem(FIRST_REPORT_KEY);
    localStorage.setItem("spert:storage-mode", "cloud");
    localStorage.setItem("spert_tos_accepted_version", "an-older-edition");
    runBootPhase(localStorage);
    recordOnServer(A.uid, "an-older-edition");
    await restoreAt();
    await act(async () => settle());
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(JSON.parse(localStorage.getItem(FIRST_REPORT_KEY)!)).toBe(A.uid);
    expect(i8Violations(ids, A.uid)).toEqual([]);
  });

  it("a change of person: A's live cache goes at B's settle", async () => {
    const ids = await liveSession();
    fakeFirestore.ctl.uid = B.uid;
    await act(async () => {
      fakeAuth.report(B);
      await settle();
    });
    expect(useSessionStore.getState().user?.uid).toBe(B.uid);
    expect(i8Violations(ids, A.uid)).toEqual([]);
  });

  it("a cold boot that settles signed out", async () => {
    freshPage(A, { hint: false });
    const ids = seedLiveCache();
    mount();
    await act(async () => {
      fakeAuth.report(null);
      await settle();
    });
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(i8Violations(ids, A.uid)).toEqual([]);
  });
});

// ── X2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

describe("X2: two people in one page", () => {
  // Falsifier X2-F2: use-cloud-sync.ts `runAccountSession`'s end · drop `resetAccountState()` → red in eleven other cases
  // of this file (an upload dialog or candidates that outlive their session); this case survives it, because B's phase
  // replaces the candidates. It pins B's list and that A's candidates are not B's.
  it("A's candidates and list leave at the change of person; B's are B's own", async () => {
    freshPage();
    put(localStorage, A.uid, makeProject("A's held", 1));
    seedOwn(makeProject("A's project", 1));
    await restoreAt();
    await act(async () => settle());
    expect(useAccountStateStore.getState().candidates.map((c) => c.name)).toEqual(["A's held"]);
    seedOwn(makeProject("B's project", 1, B.uid), B.uid);
    fakeFirestore.ctl.uid = B.uid;
    await act(async () => {
      fakeAuth.report(B);
      await settle();
    });
    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["B's project"]);
    expect(useAccountStateStore.getState()).toMatchObject({ uid: B.uid, candidates: [] });
  });
});

describe("X2: a session that ends mid-phase or mid-move", () => {
  // Falsifier: account-phase.ts `runPhaseForSession` · publish without the `current(r)` check → red.
  it("mid-phase: a phase still waiting on the lock at a sign-out publishes nothing for anyone", async () => {
    const { locks, lock } = fakeLock();
    _setAccountLockForTests(lock);
    let release: () => void = () => {};
    const held = locks.request(`spert-scheduler:account:${A.uid}`, {}, () => new Promise<void>((r) => (release = r)));
    freshPage();
    put(localStorage, A.uid, makeProject("Held", 1));
    await restoreAt();
    await act(async () => settle());
    expect(useAccountStateStore.getState().candidates).toEqual([]);
    await signOut();
    release();
    await held;
    await act(async () => settle());
    expect(useAccountStateStore.getState()).toMatchObject({ uid: null, candidates: [] });
    expect(uploadOpen()).toBe(false);
  });

  // Falsifier T4/X2-F1: account-phase.ts `whileSession` · race nothing (await the network step itself) → red (the
  // sign-out waits on the lock: the next session's phase never runs, and the record is not resumed).
  it("mid-move: a create that never settles ends with its session; the next session completes it once", async () => {
    freshPage();
    const local = makeProject("Moving", 1);
    put(localStorage, "local", local);
    await restoreAt();
    await act(async () => settle());
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === "Moving")!;
    fakeFirestore.ctl.hang = (w) => w.path.startsWith("spertscheduler_projects/");
    void moveTicked([c]);
    await act(async () => settle(5));
    _setFlushBoundForTests(20);
    await signOut();
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(getRecord(localStorage, A.uid, "local", local.id)?.state).toBe("pending");
    fakeFirestore.ctl.hang = false;
    await reload();
    expect(accountDocs("Moving")).toHaveLength(1);
    expect(localStorage.getItem(`spert:project:local:${local.id}`)).toBeNull();
    expect(getRecord(localStorage, A.uid, "local", local.id)).toBeNull();
  });
});

describe("X2: a stop after every write of the move", () => {
  type Stop = "after the pending record" | "after the create" | "after moved, before Close";

  async function stopAt(stop: Stop): Promise<Project> {
    freshPage();
    const local = makeProject(`Stop ${stop}`, 1);
    put(localStorage, "local", local);
    await restoreAt();
    await act(async () => settle());
    const c = useAccountStateStore.getState().candidates.find((x) => x.name === local.name)!;
    if (stop === "after the pending record") {
      const rec = { accountId: "minted-x", at: 1, fp: await fingerprint(local), state: "pending", name: local.name };
      localStorage.setItem(uploadKey(A.uid, "local", local.id), JSON.stringify(rec));
    } else {
      if (stop === "after the create") fakeFirestore.ctl.hang = (w) => w.path.startsWith("spertscheduler_settings/");
      void moveTicked([c]);
      await act(async () => settle());
    }
    _setFlushBoundForTests(20);
    await signOut();
    fakeFirestore.ctl.hang = false;
    return local;
  }

  // Falsifier: account-phase.ts `retryPending` · return without retrying → red on every row.
  it.each<Stop>(["after the pending record", "after the create", "after moved, before Close"])(
    "%s: the next settle leaves exactly one account item, and the browser copy goes",
    async (stop) => {
      const local = await stopAt(stop);
      await reload();
      expect(accountDocs(local.name)).toHaveLength(1);
      expect(localStorage.getItem(`spert:project:local:${local.id}`)).toBeNull();
      expect(getRecord(localStorage, A.uid, "local", local.id)).toBeNull();
    },
  );
});

// ── F21, F23 ────────────────────────────────────────────────────────────────────────────────────────────────────

describe("F21 (ruling 27): an unsent create held at a by-choice sign-out", () => {
  // Falsifier: phase.ts (WP1) `unsentLabel` · counted false → red (the line does not count it).
  it("next settle: 'Unsent changes to ‹name›', counted; once the account has it, equal, the hold goes", async () => {
    freshPage();
    await restoreAt();
    await act(async () => settle());
    fakeFirestore.ctl.hang = (w) => w.path.startsWith("spertscheduler_projects/");
    let created: Project | undefined;
    act(() => {
      created = useProjectStore.getState().addProject("Never arrived", A.uid);
    });
    _setFlushBoundForTests(20);
    await act(async () => {
      expect(await signOutByChoice()).toBe("unsent");
      await resolveUnsent("keep");
      await settle();
    });
    expect(listHolds(localStorage, A.uid).holds.map((h) => h.hold.kind)).toEqual(["unsent"]);
    fakeFirestore.ctl.hang = false;
    await reload();
    const c = useAccountStateStore.getState().candidates.find((x) => x.source === "hold")!;
    expect(c).toMatchObject({ label: "unsent", counted: true, name: "Never arrived" });
    expect(within(screen.getByTestId("account-notice-candidates")).getByText(/1 project/)).toBeInTheDocument();
    // The create reaches the account later, equal: the hold is recognised and removed at the next settle.
    seedOwn({ ...created!, owner: null });
    await reload();
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    expect(useAccountStateStore.getState().candidates).toEqual([]);
  });
});

describe("F23 (ruling 37): a live cache after one v0.93.0 settle, then a project edited and one deleted", () => {
  // Falsifier: phase.ts (WP1) · re-judge every settle (ignore the judged record) → red (the deleted one is rescued).
  it("reload: no hold; sign-out: every key gone, the record gone", async () => {
    freshPage();
    localStorage.setItem(BOOT_KEY, JSON.stringify({ oldMode: "cloud", liveSignal: true, sameLoad: "earlier" }));
    localStorage.setItem(FIRST_REPORT_KEY, JSON.stringify(A.uid));
    const p = makeProject("Edited later", 1, A.uid);
    const q = makeProject("Deleted later", 1, A.uid);
    for (const x of [p, q]) {
      seedOwn(x);
      put(localStorage, A.uid, x);
    }
    await restoreAt();
    await act(async () => settle());
    expect(localStorage.getItem(judgedKey(A.uid))).not.toBeNull();
    fakeFirestore.serverWrite(projectPath(p.id), { ...fakeFirestore.stored(projectPath(p.id))!, name: "Edited later 2" });
    fakeFirestore.serverWrite(projectPath(q.id), null);
    await reload();
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    await signOut();
    expect(Object.keys(snapshot()).filter((k) => parseProjectKey(k)?.ns === A.uid)).toEqual([]);
    expect(localStorage.getItem(judgedKey(A.uid))).toBeNull();
    expect(listHolds(localStorage, A.uid).holds).toEqual([]);
    expect(localStorage.getItem(HINT_KEY)).toBeNull();
  });
});
