// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

// Config for the Firestore EMULATOR tests ONLY (`src/**/*.emu.test.ts`, v0.93.0 ACCT26 WP7). Separate from
// vitest.config.ts, which excludes them, so `npm test` and the ship gate never collect them: they need a running
// emulator. Node environment, no jsdom setup file (the SDK talks gRPC to the emulator). Each file also skips unless
// SCH_EMULATOR_PORT names the emulator's port. See src/ui/account/tests/emu/emu.ts for how to run them.

import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "url";

export default defineConfig({
  resolve: {
    alias: {
      "@domain": fileURLToPath(new URL("./src/domain", import.meta.url)),
      "@core": fileURLToPath(new URL("./src/core", import.meta.url)),
      "@infrastructure": fileURLToPath(new URL("./src/infrastructure", import.meta.url)),
      "@app": fileURLToPath(new URL("./src/app", import.meta.url)),
      "@ui": fileURLToPath(new URL("./src/ui", import.meta.url)),
      "@workers": fileURLToPath(new URL("./src/workers", import.meta.url)),
    },
  },
  test: {
    globals: true,
    env: { TZ: "UTC" },
    environment: "node",
    include: ["src/**/*.emu.test.ts"],
    // One emulator: the files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
