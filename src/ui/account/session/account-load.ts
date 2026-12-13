// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import type { AccountSettingsValues } from "@infrastructure/firebase/firestore-settings";
import type { FirestoreDriver, LoadAllResult } from "@infrastructure/firebase/firestore-driver";
import type { AccountRow } from "@ui/account/core/content-form";
import { sanitizeProjectOrder } from "@ui/account/core/project-order";

/**
 * The account's first load and its later list loads (v0.93.0, ACCT26; design 1d §3.6 "The first load", §3.7 "Loads";
 * ACCOUNT-CONTRACT §9.4, I11). Signed in and settled, the first load is ONE step with two reads run together: the list
 * from the server (`loadAll`, `getDocsFromServer`) and the settings (`readSettings`, `getDocFromServer`). Its answer is
 * `ready(list, values)` only when both answered; `unreachable` when either failed — never `{}`, never an empty list.
 * The cloud sync hook runs it, retries it every 15 s and on `online`, and registers the two calls the surfaces need:
 * "Try again" (`retryAccountLoad`, both reads) and a later list load (`reloadAccountList`, the list only).
 */

/** §9.4, R3: the retry's period. */
export const ACCOUNT_RETRY_MS = 15_000;

export type FirstLoad =
  | { state: "ready"; result: LoadAllResult; values: AccountSettingsValues }
  | { state: "unreachable" };

/** The first load's two reads, together. */
export async function firstAccountLoad(
  driver: Pick<FirestoreDriver, "loadAll" | "readSettings">,
  isCurrent: () => boolean,
): Promise<FirstLoad> {
  const [list, settings] = await Promise.allSettled([driver.loadAll({ isCurrent }), driver.readSettings()]);
  if (list.status !== "fulfilled" || settings.status !== "fulfilled" || settings.value.state !== "ready") {
    return { state: "unreachable" };
  }
  return { state: "ready", result: list.value, values: settings.value.values };
}

/** A list load's rows, each with whether the server confirmed it (K7). */
export function rowsOf(result: LoadAllResult): AccountRow[] {
  return result.projects.map((p) => ({
    id: p.id,
    owner: typeof p._owner === "string" ? p._owner : null,
    confirmed: result.confirmed.get(p.id) === true,
    project: p,
  }));
}

/** The listed projects in the account's order (`sanitizeProjectOrder`: named ids first, the rest by `createdAt`). */
export function orderByAccount<T extends { id: string; createdAt: string }>(order: unknown, listed: readonly T[]): T[] {
  const byId = new Map(listed.map((p) => [p.id, p] as const));
  return sanitizeProjectOrder(order, listed).flatMap((id) => {
    const p = byId.get(id);
    return p ? [p] : [];
  });
}

let retrySlot: (() => void) | null = null;
let reloadSlot: (() => Promise<void>) | null = null;

/** The running session's hook registers its two calls; `null` at its end. */
export function registerAccountLoad(slots: { retry: () => void; reload: () => Promise<void> } | null): void {
  retrySlot = slots?.retry ?? null;
  reloadSlot = slots?.reload ?? null;
}

/** "Try again" (§9.4): both reads again, now. Nothing while no session loads. */
export function retryAccountLoad(): void {
  retrySlot?.();
}

/** A later list load (the invitation re-fetch, a finished move): the list only, from the server. */
export function reloadAccountList(): Promise<void> {
  return reloadSlot ? reloadSlot() : Promise.resolve();
}
