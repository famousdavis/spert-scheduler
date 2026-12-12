// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { Project } from "@domain/models/types";
import { TOS_VERSION } from "@app/legal-constants";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { BOOT_KEY, FIRST_REPORT_KEY, HINT_KEY, projectKey } from "../core/keys";
import { _resetBootLoadForTests } from "../core/boot";
import { onAuthReport } from "../session/controller";
import { setCollectionNavigator } from "../session/navigation";
import { registerAiDrain } from "../session/ai-drain";
import { registerSessionSync, type SessionDriver } from "../session/sync-handle";
import { resetAccountSessionForTests } from "../session/test-reset";
import type { AccountStatus } from "../session/session-store";
import type { HoldCandidate } from "@infrastructure/firebase/in-flight-registry";
import { fakeAuth, fakeUser, type FakeUser } from "./fakes/auth";
import { fakeFirestore } from "./fakes/firestore";
import { resetFirebaseModule } from "./fakes/firebase-module";
import { makeProject, stored } from "./support";

/**
 * The session tests' common ground (v0.93.0, ACCT26 WP4b). Each file mocks `firebase/auth`, `firebase/firestore` and
 * `@infrastructure/firebase/firebase` with the fakes in `./fakes/` (the mocks must be written in each file); this
 * module resets a page and drives the REAL controller through the auth fake's listener. One call log for every file:
 * `fakeAuth.log`.
 */

export const log = fakeAuth.log;

/** Lets every queued task run (the auth chain, the fakes' timers, WebCrypto). Real time. */
export async function settle(rounds = 25): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 2));
}

export const A: FakeUser = fakeUser("uid-a", "Alice Able");
export const B: FakeUser = fakeUser("uid-b", "Bob Baker");

let unsubscribe: (() => void) | null = null;

/**
 * A new page: the fakes, the stores, the session, the boot's page-load memory, localStorage and sessionStorage. With
 * `hint`, the hint is stored first and the page's status comes from it, as a load computes it.
 */
export function newPage(opts: { status?: AccountStatus; listen?: boolean; hint?: boolean } = {}): void {
  unsubscribe?.();
  unsubscribe = null;
  localStorage.clear();
  sessionStorage.clear();
  resetFirebaseModule();
  _resetBootLoadForTests();
  useProjectStore.getState().clearAllData();
  usePreferencesStore.getState().clearInMemory();
  if (opts.hint) localStorage.setItem(HINT_KEY, "1");
  resetAccountSessionForTests(opts.hint ? undefined : (opts.status ?? "signedOut"));
  setCollectionNavigator((p) => log.push(`nav:${p}`));
  registerAiDrain({
    stop: () => {
      log.push("aiStop");
      return "ai-1";
    },
    restart: (id) => log.push(`aiRestart:${id}`),
  });
  if (opts.listen !== false) {
    unsubscribe = fakeAuth.module.onAuthStateChanged(null, (u) => onAuthReport(u as never));
  }
}

/** The account's record of the person's acceptance (`users/{uid}`). */
export function recordOnServer(uid: string, version = TOS_VERSION): void {
  fakeFirestore.seed(`users/${uid}`, { tosVersion: version });
}

/** This browser holds a current acceptance. */
export function acceptHere(): void {
  localStorage.setItem("spert_tos_accepted_version", TOS_VERSION);
}

/** The restore of a remembered session: the SDK reports `u`; the page settles. */
export async function restore(u: FakeUser): Promise<void> {
  fakeAuth.report(u);
  await settle();
}

/** A live cache of L in this browser (the boot record says cloud; auth's first report was L) with one entry. */
export function liveCacheOf(L: string): Project {
  localStorage.setItem(BOOT_KEY, JSON.stringify({ oldMode: "cloud", liveSignal: true, sameLoad: "earlier-load" }));
  localStorage.setItem(FIRST_REPORT_KEY, JSON.stringify(L));
  const p = makeProject("Live cache entry", 1, L);
  localStorage.setItem(projectKey(L, p.id), stored(p));
  return p;
}

export const hint = (): string | null => localStorage.getItem(HINT_KEY);

/** A fake driver: its flush and unsettled writes as a test sets them; each call logged. */
export interface FakeDriver extends SessionDriver {
  unsettled: HoldCandidate[];
  flushGate: Promise<void> | null;
}

export function fakeDriver(): FakeDriver {
  const d: FakeDriver = {
    unsettled: [],
    flushGate: null,
    async flush() {
      log.push("flush:start");
      if (d.flushGate) await d.flushGate;
      log.push("flush:end");
      return { unsettled: [] };
    },
    unsettledForHold: () => d.unsettled,
    dropRegistry: () => {
      log.push("dropRegistry");
    },
  };
  return d;
}

/** The cloud sync of a settled session, as the frame's hook registers it. */
export function registerFakeSync(d: SessionDriver): void {
  registerSessionSync({ driver: d, stop: () => log.push("stopSync") });
}

/** Index of the first log entry equal to `entry` (or starting with it, for `prefix*`). */
export function at(entry: string): number {
  return entry.endsWith("*") ? log.findIndex((l) => l.startsWith(entry.slice(0, -1))) : log.indexOf(entry);
}

/** Asserts every entry is in the log, in this order. */
export function inOrder(entries: readonly string[]): number[] {
  return entries.map(at);
}
