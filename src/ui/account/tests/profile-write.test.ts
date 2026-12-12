// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * ⚠️ THE Q#32 SENTINEL-ORDERING GUARD, RE-POINTED AGAIN — NOT DELETED (v0.93.0, ACCT26 WP4b).
 *
 * It lived in `AuthProvider.profile-write.test.tsx` until v0.93.0, which moved `writeUserProfiles` from
 * `AuthProvider.tsx` to `src/ui/account/session/terms.ts` (the profile writes now run after settling, unawaited,
 * contract §6.3). The property is unchanged and still live: the two profile documents are written as
 * `{ ...payload, updatedAt: serverTimestamp() }`, and the sentinel must reach `setDoc` BY REFERENCE. Its client shape
 * has an ENUMERABLE `_methodName`, so the recursive `sanitizeForFirestore` would rebuild it as the plain map
 * `{ _methodName: 'serverTimestamp' }`, the shape that leaked into production documents (Q#32). Reference equality is
 * the assertion because a sanitized clone is `toEqual`-identical.
 *
 * Falsifier (run once; `wp4b/REPORT.md`): PW-F1 sanitize after spreading the sentinel (`sanitizeForFirestore({ ...,
 * updatedAt: serverTimestamp() })`) → the first case red.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

const hoisted = vi.hoisted(() => ({
  // The production sentinel shape: an ENUMERABLE `_methodName`. A bare symbol would be spared for the wrong reason.
  sentinel: { _methodName: "serverTimestamp" } as Record<string, unknown>,
  setDoc: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("firebase/firestore", () => ({
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: vi.fn(),
  setDoc: (...a: unknown[]) => hoisted.setDoc(...a),
  serverTimestamp: vi.fn(() => hoisted.sentinel),
}));
vi.mock("@infrastructure/firebase/firebase", () => ({ db: { __mock: true } }));

import type { User } from "firebase/auth";
import { writeUserProfiles } from "../session/terms";

const user = { uid: "uid-q32", email: " Q32@Example.com ", displayName: "Davis, William", photoURL: null } as unknown as User;

beforeEach(() => hoisted.setDoc.mockClear());

describe("writeUserProfiles — Q#32 serverTimestamp preservation (re-pointed guard)", () => {
  it("passes the sentinel to setDoc BY REFERENCE, not as a sanitized clone", async () => {
    await writeUserProfiles(user);
    expect(hoisted.setDoc.mock.calls.length).toBe(2);
    for (const call of hoisted.setDoc.mock.calls) {
      expect((call[1] as { updatedAt: unknown }).updatedAt).toBe(hoisted.sentinel);
    }
  });

  it("writes both profile collections, the name in reading order and the email normalised, merged", async () => {
    await writeUserProfiles(user);
    const cols = hoisted.setDoc.mock.calls.map((c) => (c[0] as { col: string }).col);
    expect(cols).toEqual(["spertscheduler_profiles", "spertsuite_profiles"]);
    expect(hoisted.setDoc.mock.calls[0]![1]).toMatchObject({ displayName: "William Davis", email: "q32@example.com" });
    expect(hoisted.setDoc.mock.calls[0]![2]).toEqual({ merge: true });
  });
});
