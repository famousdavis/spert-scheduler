// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * T15 (v0.93.0, ACCT26 WP4c): the account-held settings are greyed out while a signed-in user's settings are not
 * ready, on the REAL Settings and Calendar pages.
 *
 * - `settingsState` `pending` or `unreachable`: every account-held control in Preferences (Schedule Health and the
 *   heuristic suggester inside it, and Reset) and in the Company Holidays editor is disabled and described by ONE wait
 *   line (#10 on Settings, #11 on the Calendar page: the same words); the per-device controls (Theme, Store full
 *   simulation data, the Notifications toggle) and a project's own calendar stay editable.
 * - `ready` and `signedOut`: nothing is greyed and no wait line shows.
 * - The Storage section's title (#16a), its description by session (#16b) and the help (#16c).
 * - Settings has no local-versus-cloud choice any more (StorageModeSection is gone).
 *
 * The stores are set directly. Only the storage and auth providers' hooks (so a retired Storage Mode section WOULD
 * render if it came back: Firebase available, cloud available) and the network (Nager) are faked.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const storage = vi.hoisted(() => ({
  mode: "local" as "local" | "cloud",
  persistedMode: "local" as "local" | "cloud",
  isCloudAvailable: true,
  storageReady: true,
  switchMode: () => {},
}));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => storage }));
vi.mock("@ui/providers/AuthProvider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ui/providers/AuthProvider")>()),
  useAuth: () => ({
    user: null,
    loading: false,
    firebaseAvailable: true,
    signInWithGoogle: async () => {},
    signInWithMicrosoft: async () => {},
    signOut: async () => {},
  }),
}));
vi.mock("@infrastructure/nager/nager-client", () => ({
  fetchAvailableCountries: vi.fn(() => Promise.resolve([{ countryCode: "US", name: "United States" }])),
  fetchPublicHolidays: vi.fn(() => Promise.resolve([])),
}));

import { SettingsPage } from "./SettingsPage";
import { CalendarPage } from "./CalendarPage";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useSessionStore } from "@ui/account/session/session-store";
import { createProject } from "@app/api/project-service";
import { DEFAULT_USER_PREFERENCES, WEEKDAY_LABELS, type Holiday } from "@domain/models/types";
import {
  ACCOUNT_SETTINGS_WAIT_LINE,
  COMPANY_HOLIDAYS_WAIT_LINE,
  STORAGE_SECTION_DESCRIPTION_SIGNED_IN,
  STORAGE_SECTION_DESCRIPTION_SIGNED_OUT,
  STORAGE_SECTION_TITLE,
  STORE_FULL_DATA_HELP,
} from "@ui/account/words";

type SettingsState = "signedOut" | "pending" | "ready" | "unreachable";

// A name in no component's static text.
const SHUTDOWN: Holiday = { id: "h-shut", name: "Quarry Shutdown", startDate: "2026-12-24", endDate: "2026-12-24" };

function signIn() {
  storage.mode = "cloud";
  storage.persistedMode = "cloud";
  useSessionStore.setState({
    status: "signedIn",
    user: { uid: "u1", email: "a@b.c", displayName: "A", photoURL: null },
  });
}

function signOut() {
  storage.mode = "local";
  storage.persistedMode = "local";
  useSessionStore.setState({ status: "signedOut", user: null });
}

/** The session and the settings state together: `signedOut` is signed out, every other state is signed in. */
function setState(settingsState: SettingsState) {
  if (settingsState === "signedOut") signOut();
  else signIn();
  usePreferencesStore.setState({
    settingsState,
    preferences: { ...DEFAULT_USER_PREFERENCES, globalCalendar: { holidays: [SHUTDOWN] } },
  });
}

function renderSettings() {
  return render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
}

function renderCalendar(url = "/calendar") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/calendar" element={<CalendarPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const byName = (container: HTMLElement, name: string) => {
  const el = container.querySelector<HTMLElement>(`[name="${name}"]`);
  if (!el) throw new Error(`no control named ${name}`);
  return el;
};

/** Preferences' account-held controls that are native form controls or buttons, so each can carry the description. */
function preferencesHeld(container: HTMLElement): HTMLElement[] {
  return [
    screen.getByRole("button", { name: "Reset to defaults" }),
    ...[
      "defaultTrialCount",
      "defaultDistributionType",
      "defaultConfidenceLevel",
      "defaultActivityTarget",
      "defaultProjectTarget",
      "dateFormat",
      "defaultHeuristicMinPercent",
      "defaultHeuristicMaxPercent",
      "targetFinishGreenPct",
      "targetFinishAmberPct",
      "autoRunSimulation",
    ].map((n) => byName(container, n)),
    ...WEEKDAY_LABELS.map((d) => screen.getByRole("button", { name: d })),
    screen.getByRole("button", { name: "Suggest defaults for my project type" }),
  ];
}

/** Preferences' three switches (since WP4c, `ToggleSwitch` forwards `aria-describedby`, so they are tied to #10 too). */
function preferencesSwitches(): HTMLElement[] {
  return [
    screen.getByRole("switch", { name: "Enable dependencies by default" }),
    screen.getByRole("switch", { name: "Enable heuristic by default" }),
    screen.getByRole("switch", { name: "Enable Parkinson's Law by default" }),
  ];
}

function perDevice(container: HTMLElement): HTMLElement[] {
  return [
    byName(container, "theme"),
    byName(container, "storeFullSimulationData"),
    screen.getByRole("switch", { name: "Warn me on startup when using local storage" }),
  ];
}

/** The Company Holidays editor's account-held controls (its row is open: no project is listed). */
function companyHeld(container: HTMLElement): HTMLElement[] {
  return [
    ...["holidayCountry", "holidayYear", "holidayName", "holidayLocale", "holidayStartDate", "holidayEndDate"].map((n) =>
      byName(container, n),
    ),
    screen.getByRole("button", { name: "Load Holidays" }),
    screen.getByRole("button", { name: "Add Holiday" }),
    screen.getByRole("button", { name: "Edit" }),
    screen.getByRole("button", { name: "Remove" }),
  ];
}

beforeEach(() => {
  localStorage.clear();
  useProjectStore.setState({
    projects: [],
    loadError: false,
    cloudDataLoaded: true,
    cloudSyncActive: false,
    cloudSyncReady: true,
  });
  (document.activeElement as HTMLElement | null)?.blur();
});

afterEach(() => {
  cleanup();
  signOut();
  usePreferencesStore.setState({ settingsState: "signedOut", preferences: { ...DEFAULT_USER_PREFERENCES } });
});

describe.each(["pending", "unreachable"] as const)("T15: settings %s", (state) => {
  // Falsifier (a): PreferencesSection.tsx · drop `{...held}` from the Date Format select → this goes red.
  // Falsifier (b): PreferencesSection.tsx · gate as `s.settingsState === "pending"` only → the `unreachable` run goes red.
  it("Settings: every account-held Preferences control is disabled and described by the one #10 line", () => {
    setState(state);
    const { container } = renderSettings();
    const lines = screen.getAllByText(ACCOUNT_SETTINGS_WAIT_LINE);
    expect(lines).toHaveLength(1);
    const lineId = lines[0]!.id;
    expect(lineId).not.toBe("");
    for (const el of preferencesHeld(container)) {
      expect(el, el.getAttribute("name") ?? el.textContent ?? "").toBeDisabled();
      expect(el, el.getAttribute("name") ?? el.textContent ?? "").toHaveAttribute("aria-describedby", lineId);
    }
    for (const sw of preferencesSwitches()) {
      expect(sw).toBeDisabled();
      // Falsifier: ToggleSwitch.tsx · drop `aria-describedby={describedBy}` → red.
      expect(sw).toHaveAccessibleDescription(ACCOUNT_SETTINGS_WAIT_LINE);
    }
  });

  // Falsifier (c): PreferencesSection.tsx · spread `{...held}` onto the Theme select → this goes red.
  it("Settings: the per-device controls stay editable (Theme, Store full simulation data, Notifications)", () => {
    setState(state);
    const { container } = renderSettings();
    for (const el of perDevice(container)) {
      expect(el).toBeEnabled();
      expect(el).not.toHaveAttribute("aria-describedby");
    }
  });

  // Falsifier (d): CalendarEditor.tsx · drop `{...held}` from the Holiday Name input → this goes red.
  it("Calendar: the Company Holidays editor is disabled under the one #11 line", () => {
    setState(state);
    const { container } = renderCalendar();
    const lines = screen.getAllByText(COMPANY_HOLIDAYS_WAIT_LINE);
    expect(lines).toHaveLength(1);
    const lineId = lines[0]!.id;
    expect(lineId).not.toBe("");
    for (const el of companyHeld(container)) {
      expect(el, el.getAttribute("name") ?? el.textContent ?? "").toBeDisabled();
      expect(el, el.getAttribute("name") ?? el.textContent ?? "").toHaveAttribute("aria-describedby", lineId);
    }
  });

  // Falsifier: CalendarPage.tsx · pass `held` to the project row's `CalendarEditor` too → this goes red.
  it("Calendar: a project's own calendar is never greyed", () => {
    setState(state);
    const p = createProject("Ossory Causeway", "2026-04-06");
    useProjectStore.setState({ projects: [p] });
    renderCalendar(`/calendar?project=${p.id}`);
    const projectRow = screen.getByRole("button", { name: /^Ossory Causeway,/ });
    const body = document.getElementById(projectRow.getAttribute("aria-controls")!)!;
    expect(within(body).getByLabelText("Holiday Name")).toBeEnabled();
    expect(within(body).getByRole("button", { name: "Load Holidays" })).toBeEnabled();
    expect(within(body).queryByText(COMPANY_HOLIDAYS_WAIT_LINE)).toBeNull();
  });
});

describe.each(["ready", "signedOut"] as const)("T15: settings %s", (state) => {
  // Falsifier: PreferencesSection.tsx · `waiting` true in every state → this goes red.
  it("Settings: the account-held controls are enabled and no wait line shows", () => {
    setState(state);
    const { container } = renderSettings();
    expect(screen.queryByText(ACCOUNT_SETTINGS_WAIT_LINE)).toBeNull();
    for (const el of [...preferencesHeld(container), ...preferencesSwitches()]) {
      expect(el).toBeEnabled();
      expect(el).not.toHaveAttribute("aria-describedby");
    }
    for (const el of perDevice(container)) expect(el).toBeEnabled();
  });

  // Falsifier: CalendarPage.tsx · `companyWaiting` read as `s.settingsState !== "ready"` → the signedOut run goes red.
  it("Calendar: the Company Holidays editor is enabled and no wait line shows", () => {
    setState(state);
    const { container } = renderCalendar();
    expect(screen.queryByText(COMPANY_HOLIDAYS_WAIT_LINE)).toBeNull();
    fireEvent.change(byName(container, "holidayName"), { target: { value: "Founders' Day" } });
    for (const el of companyHeld(container)) {
      expect(el).toBeEnabled();
      expect(el).not.toHaveAttribute("aria-describedby");
    }
  });
});

describe("T15: an edit already open when the settings stop being ready", () => {
  // Falsifier: HolidayList.tsx · drop `waiting ||` from Save's `disabled` → this goes red.
  it("Save and the edit's fields grey out; Cancel stays", () => {
    setState("ready");
    renderCalendar();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    act(() => {
      usePreferencesStore.setState({ settingsState: "unreachable" });
    });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByLabelText("Holiday name")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });
});

describe("T15: the Storage section's words (#16)", () => {
  // Falsifier: LocalStorageSection.tsx · always show STORAGE_SECTION_DESCRIPTION_SIGNED_OUT → this goes red.
  it("signed in: #16a's title, #16b's signed-in description, #16c's help", () => {
    setState("ready");
    renderSettings();
    const h2 = screen.getByRole("heading", { level: 2, name: STORAGE_SECTION_TITLE });
    const section = h2.closest("section")!;
    expect(within(section).getByText(STORAGE_SECTION_DESCRIPTION_SIGNED_IN)).toBeInTheDocument();
    expect(within(section).queryByText(STORAGE_SECTION_DESCRIPTION_SIGNED_OUT)).toBeNull();
    expect(within(section).getByText(STORE_FULL_DATA_HELP)).toBeInTheDocument();
  });

  // Falsifier: LocalStorageSection.tsx · always show STORAGE_SECTION_DESCRIPTION_SIGNED_IN → this goes red.
  it("signed out: #16a's title, #16b's signed-out description, #16c's help", () => {
    setState("signedOut");
    renderSettings();
    const h2 = screen.getByRole("heading", { level: 2, name: STORAGE_SECTION_TITLE });
    const section = h2.closest("section")!;
    expect(within(section).getByText(STORAGE_SECTION_DESCRIPTION_SIGNED_OUT)).toBeInTheDocument();
    expect(within(section).queryByText(STORAGE_SECTION_DESCRIPTION_SIGNED_IN)).toBeNull();
    expect(within(section).getByText(STORE_FULL_DATA_HELP)).toBeInTheDocument();
  });
});

describe("T15: no storage choice on Settings", () => {
  // Falsifier: SettingsPage.tsx · put `<StorageModeSection />` and its import back → this goes red (Firebase and cloud
  // are available here, so the retired section renders; measured: its "Cloud Storage" heading is what trips).
  it.each(["signedOut", "ready"] as const)("%s: no Local or Cloud radio, no Cloud Storage section", (state) => {
    setState(state);
    renderSettings();
    expect(screen.queryByRole("radio", { name: /local|cloud/i })).toBeNull();
    expect(screen.queryByRole("heading", { name: /cloud storage|storage mode/i })).toBeNull();
  });
});
