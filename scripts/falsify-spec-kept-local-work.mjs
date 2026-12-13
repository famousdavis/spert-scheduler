// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// RETIRED in v0.93.0 (ACCT26 stage 4; design 1c §3.2, D92-5).
//
// v0.92.3 (ACCT26 hotfix 2) wrote this spec to falsify the two removers of a signed-in (uid) namespace — the cloud
// answer's sweep (`replaceIndex` → `sweepOrphans`) and `clearAll` — which took only a proven cloud copy (`isCloudCopy`).
// v0.93.0 deletes both removers with their uid-namespace use: nothing is written under a uid any more, and what an
// earlier release left there is held for its person by the account layer (`src/ui/account/core/phase.ts`,
// `end-step.ts`), never swept. Every needle below named code that no longer exists, so the spec could only abort.
//
// The rule it guarded lives on in two places, each falsified by its own tests:
//   - `isCloudCopy` stays as the owner-string predicate (`local-storage-repository.test.ts`, "isCloudCopy, the
//     owner-string predicate": v0.92.3's seven rows, asked of the predicate instead of the removers);
//   - the account phase's classifier, falsified by WP1's specs (Pilot-ACCT-SCH4 `wp1/falsifier-specs.json`).
//
// Running it is refused rather than passing with nothing to do.
throw new Error(
  "falsify-spec-kept-local-work.mjs is retired (v0.93.0): the removers it falsified are deleted. See its header.",
);
