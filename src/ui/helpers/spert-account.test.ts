// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

/**
 * T10 (ACCT26, contract §13, §14): the SPERT® Suite account module, vendored byte for byte from
 * `spert-suite-docs/suite/frame/spert-account.ts`. Every adopting app pins the same md5. Never edit the vendored copy:
 * change the canonical file, raise `ACCOUNT_VERSION`, re-vendor with `cp`, and move this pin in the same commit.
 */
const PINNED = "92b4b85e8e0f9dc1933775d96ffab478"; // ACCOUNT_VERSION 2
const VENDORED = join(process.cwd(), "src", "ui", "helpers", "spert-account.ts");

describe("the vendored account module (T10)", () => {
  it("is byte-identical to the canonical copy whose md5 is pinned here", () => {
    // eslint-disable-next-line sonarjs/hashing -- byte-identity pin shared across the suite, not a security use
    const md5 = createHash("md5").update(readFileSync(VENDORED)).digest("hex");
    expect(md5).toBe(PINNED);
  });

  it("declares the version the pin was taken at", () => {
    expect(readFileSync(VENDORED, "utf8")).toMatch(/export const ACCOUNT_VERSION = '2';/);
  });
});
