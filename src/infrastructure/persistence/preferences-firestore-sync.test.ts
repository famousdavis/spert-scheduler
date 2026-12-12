// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { UserPreferencesSchema } from "@domain/schemas/preferences.schema";

/**
 * Extract the hasOnly key list from the spertscheduler_settings match block
 * in firestore.rules. This eliminates a manual third copy of truth — the test
 * reads the actual rules file at runtime.
 *
 * If you change the format of firestore.rules in a way that breaks this regex,
 * the test will fail with a descriptive message telling you to update the
 * extraction logic.
 */
function extractSettingsAllowlist(): string[] {
  const rulesPath = path.resolve(process.cwd(), "firestore.rules");
  const rulesContent = fs.readFileSync(rulesPath, "utf-8");

  // Match the hasOnly([...]) block inside the spertscheduler_settings section
  const settingsMatch = rulesContent.match(
    /spertscheduler_settings[\s\S]*?hasOnly\(\[([\s\S]*?)\]\)/
  );
  if (!settingsMatch?.[1]) {
    throw new Error(
      "Could not extract hasOnly list from firestore.rules spertscheduler_settings block. " +
        "If the rules file format changed, update the regex in preferences-firestore-sync.test.ts."
    );
  }

  // Extract all single-quoted key names from the matched block
  const keys = [...settingsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]!);
  if (keys.length === 0) {
    throw new Error(
      "Extracted zero keys from firestore.rules hasOnly block. " +
        "Check that the rules file uses single-quoted key names."
    );
  }

  return keys;
}

/**
 * Keys the account's settings document holds that are NOT user preferences, by name (v0.93.0, ACCT26; contract §3.1's
 * one rules exception). `projectOrder` is the person's project order: a string[] of account project ids, written by
 * `arrayUnion` / `arrayRemove` / a drag's whole array, never through `UserPreferencesSchema`. Landing v2.16.2
 * (`642f434`) added it to canonical's `spertscheduler_settings` allowlist, and this mirror follows it.
 *
 * The exception applies in BOTH directions below, and the third test keeps it honest: every name here must be in the
 * rules' list and absent from the schema, so it can neither go stale nor hide a real preference.
 */
const ACCOUNT_ONLY_SETTINGS_KEYS = ["projectOrder"];

describe("preferences ↔ firestore.rules sync", () => {
  const zodKeys = Object.keys(UserPreferencesSchema.shape).sort();
  const rulesKeys = extractSettingsAllowlist().sort();
  const isException = (k: string) => ACCOUNT_ONLY_SETTINGS_KEYS.includes(k);

  it("every Zod schema key appears in firestore.rules hasOnly list", () => {
    const missingFromRules = zodKeys.filter((k) => !isException(k) && !rulesKeys.includes(k));
    expect(missingFromRules).toEqual([]);
  });

  it("every firestore.rules hasOnly key appears in Zod schema, except the named account-only keys", () => {
    const missingFromZod = rulesKeys.filter((k) => !isException(k) && !zodKeys.includes(k));
    expect(missingFromZod).toEqual([]);
  });

  // Falsifiers: drop 'projectOrder' from the mirror's list (this test fails); add `projectOrder` to the schema (it fails).
  it("each named account-only key is in the rules' list and is not a preference", () => {
    for (const k of ACCOUNT_ONLY_SETTINGS_KEYS) {
      expect(rulesKeys).toContain(k);
      expect(zodKeys).not.toContain(k);
    }
  });
});
