// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.91.6 (A-01): without a database, `leaveProject` is REFUSED ("something went wrong"). It used to `return`,
 * and the Sharing section then removed the project as if the user had left. A file of its own because the
 * main driver test mocks `db` as present.
 */

import { describe, it, expect, vi } from "vitest";

vi.mock("./firebase", () => ({ db: null, auth: null, isFirebaseAvailable: false }));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  deleteField: vi.fn(),
  runTransaction: vi.fn(),
  updateDoc: vi.fn(),
}));

import { runTransaction, updateDoc } from "firebase/firestore";
import { FirestoreDriver } from "./firestore-driver";

describe("FirestoreDriver.leaveProject without a database", () => {
  it("is refused with 'something went wrong' and writes nothing", async () => {
    await expect(new FirestoreDriver("uid-leaver").leaveProject("proj-1")).resolves.toEqual({
      ok: false,
      reason: "something went wrong",
    });
    expect(runTransaction).not.toHaveBeenCalled();
    expect(updateDoc).not.toHaveBeenCalled();
  });
});
