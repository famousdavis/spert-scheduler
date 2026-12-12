// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * `projectOrder` (Step 1c §3.9; BUILD-PLAN §1.9): the account's `string[]` of project ids, each at most 64 characters,
 * sanitised on read. The result is the listed projects' ids in display order: the ids `order` names, in its order, once
 * each, skipping any id that is not listed, not a string, or longer than 64; then every listed project it does not
 * name, by `createdAt` ascending (ties keep the list's order).
 */

export const PROJECT_ORDER_ID_MAX = 64;

function byCreatedAt(a: { createdAt: string; at: number }, b: { createdAt: string; at: number }): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.at - b.at;
}

export function sanitizeProjectOrder(order: unknown, listed: readonly { id: string; createdAt: string }[]): string[] {
  const listedIds = new Set(listed.map((p) => p.id));
  const named: string[] = [];
  const seen = new Set<string>();
  for (const id of Array.isArray(order) ? (order as unknown[]) : []) {
    if (typeof id !== "string" || id.length > PROJECT_ORDER_ID_MAX || !listedIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    named.push(id);
  }
  const rest = listed
    .map((p, at) => ({ id: p.id, createdAt: p.createdAt, at }))
    .filter((p) => !seen.has(p.id))
    .sort(byCreatedAt);
  const out = [...named];
  for (const p of rest) {
    if (seen.has(p.id)) continue; // a duplicate id in `listed`
    seen.add(p.id);
    out.push(p.id);
  }
  return out;
}
