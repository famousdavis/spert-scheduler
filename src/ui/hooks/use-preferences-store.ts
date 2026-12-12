// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { create } from "zustand";
import { shallow } from "zustand/shallow";
import type { UserPreferences } from "@domain/models/types";
import { DEFAULT_USER_PREFERENCES } from "@domain/models/types";
import {
  PER_DEVICE_KEYS,
  activePreferencesNamespace,
  clearRetainedPreferences,
  loadPreferences,
  readLocalKeys,
  savePerDeviceKey,
  savePreferences,
} from "@infrastructure/persistence/preferences-repository";
import { accountSettingsSink } from "@ui/account/sinks";

/**
 * The settings load state (v0.93.0, ACCT26; design 1d §3.6): `signedOut` while nobody is signed in (this browser's
 * `:local` settings, exactly as before); signed in, `pending` until the first load's settings read answers, then
 * `ready` or `unreachable`. Account-held controls are enabled only in `ready`; per-device ones always.
 */
export type SettingsLoadState = "signedOut" | "pending" | "ready" | "unreachable";

/** The first load's settings answer, as the account layer hands it over (no Firebase type here). */
export type AccountSettingsRead =
  | { state: "ready"; values: Partial<UserPreferences> & { projectOrder?: unknown } }
  | { state: "unreachable" };

export interface PreferencesStore {
  preferences: UserPreferences;
  settingsState: SettingsLoadState;
  /** The reload `Layout` and `SettingsPage` call: signed out, re-reads `:local`; signed in, does nothing. */
  loadPreferences: () => void;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
  /** Drops the in-memory settings (a sign-out's reset): defaults, state `signedOut`. Writes nothing. */
  clearInMemory: () => void;
  /** The account layer's, at a sign-in: state `pending`, the defaults with this browser's per-device keys. */
  beginAccountSettings: () => void;
  /** The account layer's, when the first load's settings read answers. Ignored while signed out. */
  applyAccountSettings: (read: AccountSettingsRead) => void;
}

type PerDeviceKey = (typeof PER_DEVICE_KEYS)[number];

const isPerDevice = (key: string): key is PerDeviceKey => (PER_DEVICE_KEYS as readonly string[]).includes(key);

/** Splits an update into its per-device keys and its account-held keys. */
function splitByStore(values: Partial<UserPreferences>): {
  device: Partial<UserPreferences>;
  account: Partial<UserPreferences>;
} {
  const device: Record<string, unknown> = {};
  const account: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (key === "projectOrder") continue;
    if (isPerDevice(key)) device[key] = value;
    else account[key] = value;
  }
  return { device: device as Partial<UserPreferences>, account: account as Partial<UserPreferences> };
}

/** E7: `{ ...DEFAULT_USER_PREFERENCES, ...accountValues without per-device keys, ...deviceKeys }`. */
function signedInPreferences(
  accountValues: Partial<UserPreferences>,
  deviceValues: Partial<UserPreferences>,
): UserPreferences {
  return { ...DEFAULT_USER_PREFERENCES, ...splitByStore(accountValues).account, ...deviceValues };
}

/** The per-device values the page holds now (applied in memory even where `:local` could not be written). */
function deviceValuesOf(prefs: UserPreferences): Partial<UserPreferences> {
  return splitByStore(prefs).device;
}

/** Signed in: each per-device key to `:local` alone; the account keys through the sink, only in `ready`. */
function sendSignedIn(updates: Partial<UserPreferences>, ready: boolean): Partial<UserPreferences> {
  const { device, account } = splitByStore(updates);
  for (const [key, value] of Object.entries(device)) {
    savePerDeviceKey(key as PerDeviceKey, value);
  }
  if (!ready) return device;
  if (Object.keys(account).length > 0) accountSettingsSink().merge(account);
  return { ...device, ...account };
}

export const usePreferencesStore = create<PreferencesStore>((set, get) => ({
  preferences: { ...DEFAULT_USER_PREFERENCES },
  settingsState: "signedOut",

  loadPreferences: () => {
    if (get().settingsState !== "signedOut") return;
    const incoming = loadPreferences();
    set((state) => {
      if (shallow(state.preferences, incoming)) return state;
      return { preferences: incoming };
    });
  },

  updatePreferences: (updates) => {
    const settingsState = get().settingsState;
    if (settingsState !== "signedOut") {
      // Signed in (1d §3.6 "Writes"): an account key while not `ready` is neither applied nor sent — its control is
      // disabled then, so no change can be made and dropped.
      const applied = sendSignedIn(updates, settingsState === "ready");
      set((state) => ({ preferences: { ...state.preferences, ...applied } }));
      return;
    }
    set((state) => {
      const preferences = { ...state.preferences, ...updates };
      // WI-68: naming the changed keys drops any raw value this copy could not
      // read for them — the user has now chosen one, so theirs wins. Keys NOT
      // named keep theirs, which is how an unrelated change stops destroying a
      // setting a newer release wrote.
      savePreferences(preferences, Object.keys(updates));
      return { preferences };
    });
  },

  resetPreferences: () => {
    const settingsState = get().settingsState;
    if (settingsState !== "signedOut") {
      // Signed in (1d §3.6 "Reset", E7): the account's defaults, as a merge; never a per-device key, never `:local`.
      if (settingsState !== "ready") return;
      accountSettingsSink().reset({ ...DEFAULT_USER_PREFERENCES });
      set((state) => ({ preferences: signedInPreferences({}, deviceValuesOf(state.preferences)) }));
      return;
    }
    // WI-68: clear FIRST. Reset must write nothing but the defaults, so the
    // retained raw values go too.
    clearRetainedPreferences(activePreferencesNamespace());
    savePreferences({ ...DEFAULT_USER_PREFERENCES });
    set({ preferences: { ...DEFAULT_USER_PREFERENCES } });
  },

  clearInMemory: () => {
    set({ preferences: { ...DEFAULT_USER_PREFERENCES }, settingsState: "signedOut" });
  },

  beginAccountSettings: () => {
    set({ settingsState: "pending", preferences: signedInPreferences({}, readLocalKeys(PER_DEVICE_KEYS)) });
  },

  applyAccountSettings: (read) => {
    if (get().settingsState === "signedOut") return;
    if (read.state === "unreachable") {
      set({ settingsState: "unreachable" });
      return;
    }
    set((state) => ({
      settingsState: "ready",
      preferences: signedInPreferences(read.values, deviceValuesOf(state.preferences)),
    }));
  },
}));
