// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The two places the stores send account writes (v0.93.0, ACCT26). The stores never know Firebase: the account layer
 * installs a sink while a person is signed in, bound to that person's driver (`mergeSettings`, `resetSettings`,
 * `appendProjectOrder`, `removeFromProjectOrder`, `writeProjectOrder`), and removes it at sign-out. With none
 * installed, every call does nothing.
 *
 * - **`ProjectOrderSink`** (1c §3.9; BUILD-PLAN §1.9): `append` after create, clone, sample, JSON import Add and Copy and
 *   the CSV import's new project; `remove` after delete and Leave; `writeWhole` after a drag, only while the settings
 *   are `ready` (the store checks). An invitation claim, a revocation and an eviction write nothing.
 * - **`AccountSettingsSink`** (1d §3.6): `merge` the account keys the person changed, only in state `ready`; `reset`
 *   to the defaults (signed-in Reset). Never a per-device key (E7): the preferences store keeps those in `:local`.
 *
 * Each call is fire-and-forget: the installer reports its own failures.
 */

import type { UserPreferences } from "@domain/models/types";

export interface ProjectOrderSink {
  append(id: string): void;
  remove(id: string): void;
  writeWhole(ids: readonly string[]): void;
}

export interface AccountSettingsSink {
  merge(changed: Partial<UserPreferences>): void;
  reset(defaults: UserPreferences): void;
}

const NO_ORDER_SINK: ProjectOrderSink = {
  append: () => undefined,
  remove: () => undefined,
  writeWhole: () => undefined,
};

const NO_SETTINGS_SINK: AccountSettingsSink = {
  merge: () => undefined,
  reset: () => undefined,
};

let orderSink: ProjectOrderSink = NO_ORDER_SINK;
let settingsSink: AccountSettingsSink = NO_SETTINGS_SINK;

/** The account layer's: a sink while signed in, `null` at sign-out. */
export function installProjectOrderSink(sink: ProjectOrderSink | null): void {
  orderSink = sink ?? NO_ORDER_SINK;
}

/** The account layer's: a sink while signed in, `null` at sign-out. */
export function installAccountSettingsSink(sink: AccountSettingsSink | null): void {
  settingsSink = sink ?? NO_SETTINGS_SINK;
}

export function projectOrderSink(): ProjectOrderSink {
  return orderSink;
}

export function accountSettingsSink(): AccountSettingsSink {
  return settingsSink;
}
