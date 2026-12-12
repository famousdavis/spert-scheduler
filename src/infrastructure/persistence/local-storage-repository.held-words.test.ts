// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNT_HOLD_PREFIX, storageFullMessage } from "./local-storage-repository";
import { HOLD_PREFIX } from "@ui/account/core/keys";
import { STORAGE_FULL_WITH_HOLDS } from "@ui/account/words";
import "@ui/hooks/use-project-store"; // installs #13 at module load: the code under test

/**
 * The repository restates the hold prefix and takes APPROVED-WORDS #13 by injection, so infrastructure imports nothing
 * from the UI layer (CLAUDE.md's layering). This test ties the two copies together and pins the injection.
 * Falsifiers: change either prefix (the first test fails); drop the store's `setHeldStorageFullWords` call (the second
 * fails); add a `@ui/` import to the repository (the third fails).
 */
describe("the repository's held-storage words and prefix", () => {
  it("restates the account layer's hold prefix exactly", () => {
    expect(ACCOUNT_HOLD_PREFIX).toBe(HOLD_PREFIX);
  });

  it("shows #13 when a hold exists, once the store module has installed it", () => {
    localStorage.clear();
    expect(storageFullMessage()).toBe("Storage full. Consider deleting old projects.");
    localStorage.setItem(`${HOLD_PREFIX}u1:h1`, "{}");
    expect(storageFullMessage()).toBe(STORAGE_FULL_WITH_HOLDS);
    localStorage.clear();
  });

  it("imports nothing from the UI layer", () => {
    const src = readFileSync(join(process.cwd(), "src/infrastructure/persistence/local-storage-repository.ts"), "utf8");
    expect(src).not.toMatch(/from "@ui\//);
  });
});
