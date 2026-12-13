// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { _resetControllerForTests } from "./controller";
import { _resetCapturedRowsForTests } from "./captured-rows";
import { useAccountNoticesStore } from "./notices";
import { _resetSessionForTests, type AccountStatus } from "./session-store";
import { forgetTouched } from "./touched";

/**
 * Tests only: this page's session as a new load would start it — the controller's memory, the session's status (from
 * the hint unless given), the captured rows, the notices and the touched set. Never call from production code.
 */
export function resetAccountSessionForTests(status?: AccountStatus): void {
  _resetControllerForTests();
  _resetCapturedRowsForTests();
  useAccountNoticesStore.setState({ terms: null, elsewhere: null });
  forgetTouched();
  _resetSessionForTests(status);
}
