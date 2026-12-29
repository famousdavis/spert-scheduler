// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * ProjectPage — charter §3.6. COVER, not decompose.
 *
 * 1,074 lines, max cc 14, and zero tests until this file. It is one of the nine uncovered
 * sub-threshold functions in docs/CENSUS_cognitive-complexity-2026-08-02.md and the
 * charter's candidate for "the file where a change is least checkable". A file at 0%
 * cannot be safely decomposed, because nothing would tell you if you broke it — so this
 * is coverage first, decomposition later or never.
 *
 * WHAT IS TESTED: the orchestration seams — the places ProjectPage *decides* something.
 * Which scenario is active, which schedule engine runs, which banner shows, which guard
 * refuses, what a keystroke reaches. NOT layout, styling, or SVG geometry; those belong
 * to gantt-utils' unit tests and are explicitly out of scope per the charter.
 *
 * ⚠️ ASSERTION HYGIENE. This page renders forty-odd components, so the DOM is full of
 * words a lazy assertion would match by accident — the failure that produced ledger #12.
 * Fixture names below appear nowhere in any component's static text, and every assertion
 * is one only the intended state can satisfy.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import { ConfirmHost } from "@ui/components/ConfirmHost";
import { useConfirmStore } from "@ui/hooks/use-confirm-store";

// --- mocks, declared before the component import so vi.mock hoisting catches them ---

// Firestore-backed AI session: the real hook opens a listener at mount.
const aiHook = vi.hoisted(() => ({
  sessionState: { sessionActive: false, aiConnected: false },
  startSession: vi.fn(async () => true),
  stopSession: vi.fn(async () => {}),
  changePermissions: vi.fn(),
}));
vi.mock("@ui/hooks/use-ai-connectivity", () => ({
  useAiConnectivity: () => aiHook,
}));

// ProjectPage renders SharingSection transitively, which calls useAuth. Same two provider
// mocks ImportSection.test.tsx uses.
vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: vi.fn(() => ({ user: null })),
}));
vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: vi.fn(() => ({ mode: "local", storageReady: true })),
}));

/**
 * ⚠️ `isFirebaseAvailable` is derived from VITE_FIREBASE_API_KEY, so it is TRUE on a
 * developer machine carrying .env.local and FALSE in CI, which has no secrets. The Connect
 * AI tests below passed locally and failed in CI for exactly that reason — an ambient
 * dependency, not a code fault.
 *
 * Both branches are real shipped modes (cloud-configured and local-only), so the flag is
 * driven explicitly here and both are covered. Every other export is spread through from
 * the real module, because SharingSection and ConnectAiPanel import `db` and the callable
 * factories from it.
 */
const firebaseEnv = vi.hoisted(() => ({ available: true }));
vi.mock("@infrastructure/firebase/firebase", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@infrastructure/firebase/firebase")>();
  return {
    ...actual,
    get isFirebaseAvailable() {
      return firebaseEnv.available;
    },
  };
});

import { ProjectPage } from "./ProjectPage";
import { ConnectAiNavItem } from "@ui/components/ConnectAI/ConnectAiNavItem";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import {
  createProject,
  createActivity,
  createScenario,
  addActivityToScenario,
} from "@app/api/project-service";
import { setLastScenarioId } from "@infrastructure/persistence/scenario-memory";
import { addMilestone, assignActivityToMilestone } from "@app/api/milestone-service";
import { runSimulationSync } from "@app/api/simulation-service";
import { buildSimulationParams } from "@ui/helpers/build-simulation-params";
import { MAX_SCENARIOS_PER_PROJECT } from "@domain/models/types";
import type { Activity, Project, Scenario } from "@domain/models/types";

// Names that appear in no component's static text, so an assertion on one can only be
// satisfied by the fixture actually rendering.
const PROJECT_NAME = "Zarquon Bridge Retrofit";
const OTHER_PROJECT_NAME = "Perihelion Vault Cutover";
const SCENARIO_A = "Marimba Baseline";
const SCENARIO_B = "Thicket Downside";
const SCENARIO_C = "Kestrel Upside";
const SCENARIO_D = "Halyard Contingency";

/**
 * Each scenario carries a uniquely-named activity, because that is how "which scenario is
 * active" becomes observable WITHOUT asserting on styling.
 *
 * ⚠️ The scenario tab is a clickable `<div>` with no role, no `aria-current` and no
 * `aria-selected` — active state is carried only by CSS classes, and the charter rules out
 * asserting on class strings. So these tests assert the downstream consequence instead:
 * the activity grid shows the ACTIVE scenario's activities. That is what a user actually
 * sees, and it cannot be satisfied by decoration. (The missing semantics are reported as a
 * finding; they are not fixed here.)
 */
const activityOf = (scenarioName: string) => `${scenarioName} survey task`;

function scenarioNamed(name: string): Scenario {
  // createActivity(name, settings) — the estimates come from the scenario's own settings,
  // not from positional arguments. An earlier draft passed (name, 3, 5, 10); vitest and
  // ESLint both accepted it and only `tsc -b` objected, which is why the gate is run whole.
  const scenario = createScenario(name, "2026-04-06");
  return addActivityToScenario(
    scenario,
    createActivity(activityOf(name), scenario.settings)
  );
}

function makeProject(
  name = PROJECT_NAME,
  scenarioNames: string[] = [SCENARIO_A]
): Project {
  const p = createProject(name, "2026-04-06");
  return { ...p, scenarios: scenarioNames.map(scenarioNamed) };
}

function routes() {
  return (
    <>
      <Routes>
        <Route path="/project/:id" element={<ProjectPage />} />
        <Route path="/projects" element={<div>PROJECTS DASHBOARD</div>} />
      </Routes>
      {/* Production mounts this once in `Layout`, of which every route is a child
          (`src/app/router.tsx`) — so a page that calls `confirmDialog.ask(...)` always has a
          host to render the question. Mounted here as a sibling of the routes for the same
          reason: without it the promise never settles and the page silently does nothing. */}
      <ConfirmHost />
    </>
  );
}

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}>{routes()}</MemoryRouter>);
}

/**
 * A real in-app navigation trigger, mounted beside the routes.
 *
 * ⚠️ Re-rendering `<MemoryRouter initialEntries={[...]}>` with a different entry does
 * NOTHING — `initialEntries` is read once at mount. An earlier draft of the leak test did
 * exactly that, never navigated, and would have proved nothing had it happened to pass.
 * `useNavigate` performs the genuine transition.
 */
function NavTo({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      {label}
    </button>
  );
}

function renderPage(project: Project, extraProjects: Project[] = []) {
  useProjectStore.setState({
    projects: [project, ...extraProjects],
    loadError: false,
  });
  return renderAt(`/project/${project.id}`);
}

/**
 * The scenario tab's selection control — a real button, queryable by role and name.
 *
 * ✅ v0.62.2. Until then the tab was a <span> inside a click-handling <div>: no role, no
 * aria-current, no tab stop. These tests had to infer the active scenario from the ACTIVITY
 * GRID's contents because there was no accessible way to ask the tab itself. That workaround
 * is deleted; if this query ever stops resolving, the accessibility fix has regressed.
 */
function tabButton(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

/** The tab row itself — the layout container holding the per-tab controls. */
function tabRoot(name: string): HTMLElement {
  return tabButton(name).parentElement!;
}

/**
 * Assert which scenario is active by asking the tab, the way assistive technology does.
 * `aria-current` is the affordance v0.62.2 added; before it, nothing in the accessibility
 * tree distinguished the active tab from the rest.
 */
function expectActiveScenario(active: string, inactive: string[] = []) {
  expect(tabButton(active)).toHaveAttribute("aria-current", "true");
  // `inactive` means PRESENT BUT NOT ACTIVE. A tab that is absent entirely is a different
  // claim and gets expectNoTab — collapsing the two into "absent or not current" would be a
  // disjunction that both states satisfy.
  for (const other of inactive) {
    expect(tabButton(other)).not.toHaveAttribute("aria-current");
  }
}

/** No tab by this name exists — the project does not carry that scenario. */
function expectNoTab(name: string) {
  expect(screen.queryByRole("button", { name })).toBeNull();
}

/** Text of the error toasts currently in the real notification store. */
function errorToasts(): string[] {
  return useNotificationStore
    .getState()
    .notifications.filter((n) => n.type === "error")
    .map((n) => n.message);
}

beforeEach(() => {
  localStorage.clear();
  // The confirm store is a module singleton: a question left pending by one test is still
  // showing in the next one.
  useConfirmStore.setState({ pending: null });
  useProjectStore.setState({ projects: [], loadError: false });
  useNotificationStore.setState({ notifications: [] });
  aiHook.sessionState = { sessionActive: false, aiConnected: false };
  firebaseEnv.available = true;
});

afterEach(() => {
  vi.restoreAllMocks();
  document.title = "SPERT Scheduler";
});

// -- project resolution -------------------------------------------------------

describe("ProjectPage — resolving the route's project", () => {
  it("renders the project name as the page heading", () => {
    renderPage(makeProject());
    // Two h1s carry it — the page header and PrintableReport's print-only copy.
    expect(screen.getAllByRole("heading", { level: 1 })[0]).toHaveTextContent(
      PROJECT_NAME
    );
  });

  it("an unknown :id renders the unavailable message, not a blank page", () => {
    renderAt("/project/does-not-exist");
    expect(
      screen.getByText("This project is no longer available.")
    ).toBeInTheDocument();
    // Since v0.88.0 (FRAME26) the frame's heading row stays, with a neutral h1, and only the body says why.
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Project"]);
  });

  it("Back to projects navigates to the dashboard", () => {
    renderAt("/project/does-not-exist");
    fireEvent.click(screen.getByRole("button", { name: "Back to projects" }));
    expect(screen.getByText("PROJECTS DASHBOARD")).toBeInTheDocument();
  });

  it("sets the document title from the project name, and restores it on unmount", () => {
    const { unmount } = renderPage(makeProject());
    expect(document.title).toContain(PROJECT_NAME);
    expect(document.title).toContain("SPERT Scheduler for");

    unmount();

    expect(document.title).toBe("SPERT Scheduler");
  });
});

// -- the active-scenario derivation (the v0.61.0 / C5 fix) --------------------

describe("ProjectPage — which scenario is active", () => {
  it("with no stored choice, the first scenario is active", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));
    expectActiveScenario(SCENARIO_A, [SCENARIO_B]);
  });

  it("a remembered scenario wins over the first", () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    setLastScenarioId(p.id, p.scenarios[1]!.id);
    renderPage(p);
    expectActiveScenario(SCENARIO_B, [SCENARIO_A]);
  });

  it("a remembered scenario that no longer exists falls back to the first", () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    setLastScenarioId(p.id, "deleted-scenario-id");
    renderPage(p);
    // Heals on render rather than leaving a dangling id and rendering nothing.
    expectActiveScenario(SCENARIO_A, [SCENARIO_B]);
  });

  it("clicking a tab makes it active and remembers it", () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    renderPage(p);

    fireEvent.click(tabButton(SCENARIO_B));

    expectActiveScenario(SCENARIO_B, [SCENARIO_A]);
    // Remembered for next time.
    const stored = localStorage.getItem(
      "spert-scheduler:active-scenarios:local"
    );
    expect(stored).toContain(p.scenarios[1]!.id);
  });

  /**
   * The v0.61.0 regression, at the DOM level.
   *
   * Here `ProjectPage` is the route's element itself, with no key, so navigating project →
   * project keeps this component MOUNTED and only changes the param. The app does not do that
   * any more: its route is `ProjectRoute`, which gives each project a page of its own
   * (`ProjectRoute.ai-connectivity.test.tsx`). This pins what the page does by itself. Before C5 the selected
   * scenario id survived that transition, matched nothing in the new project, and rendered no
   * scenario at all.
   *
   * ⚠️ SCOPE, MEASURED. This guards the user-facing outcome — navigate project → project
   * and the new project's scenario renders. It does NOT guard the project-SCOPING half of
   * the derivation: removing `selection.projectId === project.id` by mutation left this
   * test green, because the leftover id fails the existence check beside it anyway. The
   * test below isolates that branch; this one must not be cited for it.
   */
  it("a scenario chosen in one project does not leak into the next", () => {
    const first = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    const second = makeProject(OTHER_PROJECT_NAME, [SCENARIO_C]);
    useProjectStore.setState({ projects: [first, second], loadError: false });

    render(
      <MemoryRouter initialEntries={[`/project/${first.id}`]}>
        <NavTo to={`/project/${second.id}`} label="GO TO SECOND PROJECT" />
        {routes()}
      </MemoryRouter>
    );
    fireEvent.click(tabButton(SCENARIO_B));
    expectActiveScenario(SCENARIO_B, [SCENARIO_A]);
    const headingBefore = screen.getAllByRole("heading", { level: 1 })[0];

    fireEvent.click(
      screen.getByRole("button", { name: "GO TO SECOND PROJECT" })
    );

    // ⚠️ PREMISE FIRST. This test is only about C5 if the component stayed MOUNTED across
    // the transition — a remount would reset `selection` to null and make it pass for the
    // wrong reason. React reuses the DOM node only when the instance persists, so node
    // identity is the direct check.
    const headingAfter = screen.getAllByRole("heading", { level: 1 })[0];
    expect(headingAfter).toBe(headingBefore);

    expect(headingAfter).toHaveTextContent(OTHER_PROJECT_NAME);
    expectActiveScenario(SCENARIO_C);
    expectNoTab(SCENARIO_A);
    expectNoTab(SCENARIO_B);
  });

  /**
   * Isolates the project-scoping branch from the existence check sitting beside it.
   *
   * Both defences normally give the same answer, which is why the test above cannot tell
   * them apart. They diverge only when the leftover scenario id ALSO EXISTS in the next
   * project — so the fixture puts the first project's scenario id on a NON-first scenario
   * of the second. Unscoped, that leftover would win and render SCENARIO_D. Scoped, the
   * selection is discarded and the derivation falls through to the first scenario.
   *
   * Defence in depth: two projects sharing a scenario id is not something the app mints
   * today (clone regenerates ids). The branch exists, so it is pinned.
   */
  it("a leftover selection is discarded even when its id exists in the next project", () => {
    const first = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    const collidingId = first.scenarios[1]!.id;
    const second = {
      ...makeProject(OTHER_PROJECT_NAME, [SCENARIO_C]),
      scenarios: [
        scenarioNamed(SCENARIO_C),
        { ...scenarioNamed(SCENARIO_D), id: collidingId },
      ],
    };
    useProjectStore.setState({ projects: [first, second], loadError: false });

    render(
      <MemoryRouter initialEntries={[`/project/${first.id}`]}>
        <NavTo to={`/project/${second.id}`} label="GO TO SECOND PROJECT" />
        {routes()}
      </MemoryRouter>
    );
    fireEvent.click(tabButton(SCENARIO_B));
    expectActiveScenario(SCENARIO_B, [SCENARIO_A]);

    fireEvent.click(
      screen.getByRole("button", { name: "GO TO SECOND PROJECT" })
    );

    // SCENARIO_D carries the leftover id. If the selection were not scoped to its own
    // project it would win here.
    expectActiveScenario(SCENARIO_C, [SCENARIO_D]);
  });

  /**
   * The v0.62.2 defect, guarded directly.
   *
   * ⚠️ jsdom does not synthesise a click from Enter/Space on a focused button, so the
   * FOCUSABILITY assertion is the half that guards the defect: the old <span> could not hold
   * focus at all, which is precisely why the tabs were keyboard-unreachable. The click that
   * follows is what a real browser produces once focus is there.
   */
  it("a keyboard user can focus a scenario tab and activate it", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));
    const target = tabButton(SCENARIO_B);

    target.focus();
    expect(document.activeElement).toBe(target);

    fireEvent.click(target);

    expectActiveScenario(SCENARIO_B, [SCENARIO_A]);
  });

  it("the drag handle is named, so the tab's focus stop is not anonymous", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A]));
    expect(
      screen.getByRole("button", { name: `Reorder scenario ${SCENARIO_A}` })
    ).toBeInTheDocument();
  });

  /**
   * Recovered coverage. Until v0.62.2 the shared helper inferred the active scenario from
   * the grid because the tab was unqueryable; that inference is now done properly via
   * aria-current, but the underlying behaviour it happened to exercise — the grid following
   * the active scenario — is real and keeps its own named test rather than being dropped
   * along with the workaround.
   */
  it("the activity grid shows the active scenario's activities, and switches with it", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));
    expect(screen.getByDisplayValue(activityOf(SCENARIO_A))).toBeInTheDocument();
    expect(screen.queryByDisplayValue(activityOf(SCENARIO_B))).toBeNull();

    fireEvent.click(tabButton(SCENARIO_B));

    expect(screen.getByDisplayValue(activityOf(SCENARIO_B))).toBeInTheDocument();
    expect(screen.queryByDisplayValue(activityOf(SCENARIO_A))).toBeNull();
  });

  it("a project with no scenarios is backfilled with a Baseline", () => {
    const p = { ...makeProject(), scenarios: [] };
    renderPage(p);
    // The store action ran and the page re-rendered with the new scenario.
    expect(
      useProjectStore.getState().getProject(p.id)!.scenarios
    ).toHaveLength(1);
    expect(tabButton("Baseline")).toBeInTheDocument();
  });
});

// -- scenario lifecycle guards ------------------------------------------------

describe("ProjectPage — scenario lifecycle guards", () => {
  /**
   * ⚠️ SCOPE, MEASURED. What this guards is ScenarioTabs' `scenarioCount > 1` gate: with
   * one scenario the delete control is never rendered, so the destructive path is
   * unreachable and no question is ever asked. It does NOT guard ProjectPage's own
   * `scenarios.length <= 1` early return — removing that by mutation left this green,
   * because the DOM offers no way to invoke it. That guard is defence in depth and is
   * genuinely unreachable from the rendered page; it is recorded here rather than pinned
   * by a test that would have to fake the callback to reach it.
   *
   * ⚠️ THE OLD FORM OF THIS ASSERTION WENT VACUOUS IN v0.67.9 AND DID NOT GO RED. It read
   * `vi.spyOn(window, "confirm")` … `expect(confirmSpy).not.toHaveBeenCalled()`. Once WI-6b
   * migrated this site off `window.confirm`, nothing anywhere could call that spy, so the
   * assertion became true by construction — a guard that passes because its subject no
   * longer exists. It now asks the confirm STORE, which is the thing this site would
   * actually reach.
   */
  it("the delete control is not rendered for the last remaining scenario", () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A]);
    renderPage(p);

    // With one scenario the per-tab delete control is not even rendered
    // (scenarioCount > 1 gates it), so the guard holds at two layers.
    expect(
      within(tabRoot(SCENARIO_A)).queryByTitle("Delete scenario")
    ).toBeNull();
    expect(useConfirmStore.getState().pending).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(
      1
    );
  });

  /**
   * WI-6b, v0.67.9 — the scenario delete migrated off a bare `confirm(...)`.
   *
   * ⚠️ PARENT-HOSTED. The trigger is the tab's ✕ inside `SortableScenarioTab` (cc 15,
   * ground-rule-9 protected and untouched); the question and the focus destination live in
   * `ProjectPage.handleDeleteScenario`. The ✕ goes with the tab it deletes, so
   * `ConfirmDialog`'s captured-`activeElement` restore reaches a detached node and focus
   * would land on `<body>` — which is what these two assert against.
   */
  it("deleting a scenario asks first, and dismissing leaves both scenarios alone", async () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    renderPage(p);

    fireEvent.click(within(tabRoot(SCENARIO_B)).getByTitle("Delete scenario"));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete this scenario?")).toBeTruthy();
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(2);

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(2);
  });

  it("confirming deletes it and focus lands on the active tab's button, not <body>", async () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]);
    renderPage(p);

    fireEvent.click(within(tabRoot(SCENARIO_B)).getByTitle("Delete scenario"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // P7's settle: the call site focuses in a `queueMicrotask`, same as P7 measured.
    await new Promise((r) => setTimeout(r, 5));

    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(1);
    expect(document.activeElement).toBe(tabButton(SCENARIO_A));
  });

  it("adding past the scenario cap is refused with an explanatory toast", () => {
    const names = Array.from(
      { length: MAX_SCENARIOS_PER_PROJECT },
      (_, i) => `${SCENARIO_A} ${i + 1}`
    );
    const p = makeProject(PROJECT_NAME, names);
    renderPage(p);
    expect(errorToasts()).toEqual([]);

    // Drive the real path: the + control opens NewScenarioDialog, whose submit calls
    // handleAddScenario — the guard under test.
    fireEvent.click(screen.getByTitle("Add scenario"));

    // WI-88: find the name field and the Add button INSIDE the Add Scenario window. Asked of
    // the whole page — about 1,400 elements, some 280 of them buttons, with fifty tabs — these
    // two queries took 71–72% of this test alone and 84–88% in the full suite, where it ran
    // 1.0–1.3 s, and 2.4 s on a loaded machine, against the 5 s timeout. Scoped, the lookups
    // take 14 ms alone and 33–64 ms in the suite, and the test 0.17–0.25 s in the suite and
    // 0.37 s loaded. The same clicks reach the same elements; the page, the guard and the
    // assertions are unchanged.
    const dialog = screen.getByRole("dialog", { name: "Add Scenario" });
    fireEvent.change(within(dialog).getByLabelText("Scenario Name"), {
      target: { value: "Overflow Scenario" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));

    expect(errorToasts().join(" ")).toContain(
      `maximum of ${MAX_SCENARIOS_PER_PROJECT} scenarios`
    );
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(
      MAX_SCENARIOS_PER_PROJECT
    );
  });

  /**
   * WI-89 — the Clone Scenario window's path to the cap, which the test above does not reach:
   * a tab's Clone button opens CloneScenarioDialog, whose Clone calls handleClone, and
   * handleClone carries its own copy of the guard.
   *
   * ⚠️ The toast is the only witness. The store refuses a clone at the cap by itself, so with
   * the page's guard removed the count still stays at fifty (measured in WI-88).
   */
  it("cloning past the scenario cap is refused with an explanatory toast", () => {
    const names = Array.from(
      { length: MAX_SCENARIOS_PER_PROJECT },
      (_, i) => `${SCENARIO_A} ${i + 1}`
    );
    const p = makeProject(PROJECT_NAME, names);
    renderPage(p);

    // Every lookup is narrow, for the reason the test above gives (WI-88). The first tab is
    // found by its name among the page's buttons alone, never by role across the whole page,
    // and its Clone button and the window's controls are then looked for inside the tab and
    // the window.
    const tab = screen.getByText(`${SCENARIO_A} 1`, { selector: "button" }).parentElement!;
    fireEvent.click(within(tab).getByRole("button", { name: "Clone scenario" }));
    const dialog = screen.getByRole("dialog", { name: "Clone Scenario" });

    // The control: the window is open and nothing has been refused yet.
    expect(errorToasts()).toEqual([]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Clone" }));

    expect(errorToasts().join(" ")).toContain(
      `maximum of ${MAX_SCENARIOS_PER_PROJECT} scenarios`
    );
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(
      MAX_SCENARIOS_PER_PROJECT
    );
  });
});

// -- keyboard wiring ----------------------------------------------------------

describe("ProjectPage — undo/redo keyboard shortcuts", () => {
  it("Ctrl+Z reaches undo and restores the previous name", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);
  });

  // ⚠️ v0.86.5: a browser reports Shift+Z as "Z". Until then this row sent `key: "z"` with
  // Shift, which a browser sends only on a Mac that drops Shift with Cmd held, so it passed
  // while the real Ctrl+Shift+Z redid nothing.
  // Every redo row below sends the key as a keyboard does.
  it("Ctrl+Shift+Z redoes what Ctrl+Z undid, sent as a browser sends it (key \"Z\")", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    const notPrevented = fireEvent.keyDown(document, { key: "Z", ctrlKey: true, shiftKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
    expect(notPrevented).toBe(false);
  });

  it("Cmd+Shift+Z redoes on a Mac, sent as Mac Chrome sends it (key \"Z\")", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", metaKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    fireEvent.keyDown(document, { key: "Z", metaKey: true, shiftKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  it("Cmd+Shift+Z still redoes where a Mac browser drops Shift from the key (key \"z\")", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", metaKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    fireEvent.keyDown(document, { key: "z", metaKey: true, shiftKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  it("Caps Lock: Ctrl+Z arrives as \"Z\" with Shift off, and still undoes", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");

    const notPrevented = fireEvent.keyDown(document, { key: "Z", ctrlKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);
    expect(notPrevented).toBe(false);
  });

  it("Caps Lock: Ctrl+Y arrives as \"Y\" with Shift off, and still redoes", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    fireEvent.keyDown(document, { key: "Y", ctrlKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  // Reading the key without its case must not newly take Ctrl/Cmd+Shift+Y, which a browser
  // reports as "Y" and the old `e.key === "y"` never matched. The key is left to the browser.
  it("Ctrl+Shift+Y stays unbound, as \"Y\" and as \"y\": no redo, and the key is not taken", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    const upperNotPrevented = fireEvent.keyDown(document, { key: "Y", ctrlKey: true, shiftKey: true });
    const lowerNotPrevented = fireEvent.keyDown(document, { key: "y", ctrlKey: true, shiftKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);
    expect(upperNotPrevented).toBe(true);
    expect(lowerNotPrevented).toBe(true);
  });

  // A keydown with Ctrl held but no `key` (a bare Event) must not throw in the handler.
  // ⚠️ `expect(() => dispatchEvent(...)).not.toThrow()` cannot see this: jsdom reports a
  // listener's exception as a window "error" event, not by throwing. So the errors are
  // collected, and the row asserts there were none.
  it("a Ctrl keydown with no key does nothing and throws nothing", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    const errors: string[] = [];
    const onError = (ev: ErrorEvent) => {
      errors.push(ev.message);
      ev.preventDefault();
    };
    window.addEventListener("error", onError);
    try {
      document.dispatchEvent(Object.assign(new Event("keydown"), { ctrlKey: true }));
    } finally {
      window.removeEventListener("error", onError);
    }

    expect(errors).toEqual([]);
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  it("Ctrl+Y redoes what Ctrl+Z undid — the shortcut the modal documents since WI-16", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(PROJECT_NAME);

    fireEvent.keyDown(document, { key: "y", ctrlKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  it("a bare z does nothing — the modifier is required", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");

    fireEvent.keyDown(document, { key: "z" });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });

  it("an undone estimate stays undone when the user looks at the cell and looks away", () => {
    // ⚠️ WI-2 END TO END, through the real page and a real Ctrl+Z. Until v0.67.2 this was
    // the shape of the data loss: Undo put the old number back in the store, the cell went
    // on showing the new one because it was uncontrolled, and the next blur — a click in
    // and a click out, nothing typed — committed the cell's number straight back over the
    // restored one. It reached localStorage and emitted a cloud save.
    //
    // Deliberately here rather than beside the row's own tests: the row in isolation
    // cannot show that the page's undo keystroke and the grid's commit path meet on the
    // same store.
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);
    const ml = document.querySelector<HTMLInputElement>(
      `[data-row-id="${aid}"][data-field="ml"]`,
    )!;
    const stored = () =>
      useProjectStore.getState().getProject(p.id)!.scenarios[0]!.activities[0]!.mostLikely;

    fireEvent.focus(ml);
    fireEvent.change(ml, { target: { value: "20" } });
    fireEvent.blur(ml);
    expect(stored()).toBe(20);

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(stored()).toBe(1);
    expect(ml.value).toBe("1"); // the cell followed the undo — the other half of WI-2

    fireEvent.focus(ml);
    fireEvent.blur(ml);

    expect(stored()).toBe(1);
  });

  it("the listener is removed on unmount, so a later keystroke cannot reach undo", () => {
    const p = makeProject();
    const { unmount } = renderPage(p);
    useProjectStore.getState().renameProject(p.id, "Renamed Mid-Test");

    unmount();
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });

    expect(useProjectStore.getState().getProject(p.id)!.name).toBe(
      "Renamed Mid-Test"
    );
  });
});

/**
 * Cmd/Ctrl+Z must not hijack a text field.
 *
 * The page-level listener called e.preventDefault() and then undo() for every
 * Cmd/Ctrl+Z on the document, with no target check at all. The preventDefault() is the
 * hijack: it is what stopped the browser performing its own text undo. So correcting a
 * typo in an activity name and pressing Cmd+Z did not restore the characters just typed
 * — it silently reverted an unrelated project action, and the typo stayed.
 *
 * ⚠️ THE ASSERTION THAT MATTERS IS `notPrevented`, NOT ONLY THE STORE.
 * "Store undo did not fire" is satisfied by a listener that swallows the key entirely,
 * which would be a worse bug than the one being fixed: the field would get no undo at
 * all. Only leaving the event un-prevented hands the keystroke back to the browser. The
 * store check and the preventDefault check therefore both appear in every row, and
 * neither is sufficient alone.
 *
 * ⚠️ jsdom does not implement native text undo, so "the typed characters come back"
 * cannot be observed here at all — un-prevented dispatch is the closest fact this
 * harness can state. It was watched in a real browser instead.
 */
describe("ProjectPage — undo/redo does not hijack text fields", () => {
  const RENAMED = "Renamed Mid-Test";
  const nameCell = (activityId: string) =>
    document.querySelector<HTMLInputElement>(
      `[data-row-id="${activityId}"][data-field="name"]`,
    )!;
  const storedName = (projectId: string) =>
    useProjectStore.getState().getProject(projectId)!.name;

  // ⚠️ Positive control for the preventDefault instrument, FIRST on purpose. Every row
  // below asserts notPrevented === true, which is a leave-alone; if fireEvent's keydown
  // were not cancelable, `true` would come back everywhere and all of them would pass
  // vacuously. This row is the only one that must see `false`.
  it("PRECONDITION: outside a text field the shortcut still undoes, and still prevents default", () => {
    const p = makeProject();
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, RENAMED);

    const notPrevented = fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });

    expect(notPrevented).toBe(false); // preventDefault() WAS called — instrument works
    expect(storedName(p.id)).toBe(PROJECT_NAME); // and undo fired, as it always has
  });

  it("PRECONDITION: the grid renders an activity-name cell to aim at", () => {
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);

    // Guards every row below from passing because the query found nothing.
    expect(nameCell(aid)).toBeTruthy();
    expect(nameCell(aid).tagName).toBe("INPUT");
  });

  it("Ctrl+Z in an activity name cell leaves the project alone and hands the key back", () => {
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, RENAMED);

    const notPrevented = fireEvent.keyDown(nameCell(aid), { key: "z", ctrlKey: true });

    expect(storedName(p.id)).toBe(RENAMED); // the project action was NOT undone
    expect(notPrevented).toBe(true); // the browser keeps its own text undo
  });

  it("Cmd+Z in an activity name cell behaves the same as Ctrl+Z", () => {
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, RENAMED);

    const notPrevented = fireEvent.keyDown(nameCell(aid), { key: "z", metaKey: true });

    expect(storedName(p.id)).toBe(RENAMED);
    expect(notPrevented).toBe(true);
  });

  // ⚠️ Redo gets the same treatment as undo. Fixing one and leaving the other is the
  // obvious half-done version of this change, so both redo spellings are pinned.
  it("Ctrl+Shift+Z in an activity name cell does not redo", () => {
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, RENAMED);
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(storedName(p.id)).toBe(PROJECT_NAME); // undone, so a redo has something to do

    // "Z", as a browser sends Shift+Z (v0.86.5): with "z" this row could not tell the guard
    // from a handler that ignores a real Ctrl+Shift+Z.
    const notPrevented = fireEvent.keyDown(nameCell(aid), {
      key: "Z",
      ctrlKey: true,
      shiftKey: true,
    });

    expect(storedName(p.id)).toBe(PROJECT_NAME); // still undone — redo did NOT fire
    expect(notPrevented).toBe(true);
  });

  it("Ctrl+Y in an activity name cell does not redo", () => {
    const p = makeProject();
    const aid = p.scenarios[0]!.activities[0]!.id;
    renderPage(p);
    useProjectStore.getState().renameProject(p.id, RENAMED);
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(storedName(p.id)).toBe(PROJECT_NAME);

    const notPrevented = fireEvent.keyDown(nameCell(aid), { key: "y", ctrlKey: true });

    expect(storedName(p.id)).toBe(PROJECT_NAME);
    expect(notPrevented).toBe(true);
  });

  /**
   * R2 — the one deliberate exception, and it INVERTS the guard above.
   *
   * The scenario-notes textarea keeps STORE undo by owner decision. It is a TEXTAREA, so
   * the generic guard would exempt it, which is the opposite of what R2 requires; it opts
   * back in with data-undo-scope="store". This test is what stops a future session
   * deleting that attribute as redundant.
   */
  it("R2: Ctrl+Z in the scenario-notes textarea still reaches project undo", () => {
    const p = makeProject();
    renderPage(p);
    fireEvent.click(screen.getByRole("button", { name: "Scenario notes" }));
    const notes = document.querySelector<HTMLTextAreaElement>(
      'textarea[name="scenarioNotes"]',
    )!;
    expect(notes).toBeTruthy(); // the opt-in target is really on screen
    expect(notes.dataset.undoScope).toBe("store");

    useProjectStore.getState().renameProject(p.id, RENAMED);
    const notPrevented = fireEvent.keyDown(notes, { key: "z", ctrlKey: true });

    expect(storedName(p.id)).toBe(PROJECT_NAME); // store undo DID fire, unlike every row above
    expect(notPrevented).toBe(false); // and it still claims the key
  });
});

// -- compare mode -------------------------------------------------------------

describe("ProjectPage — compare mode", () => {
  it("the Compare button is absent with a single scenario", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A]));
    expect(screen.queryByRole("button", { name: "Compare" })).toBeNull();
  });

  it("Compare appears with two scenarios and prompts for a selection", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));

    fireEvent.click(screen.getByRole("button", { name: "Compare" }));

    expect(
      screen.getByText("Select 2-3 scenarios above to compare.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Exit Compare" })
    ).toBeInTheDocument();
  });

  it("once three are ticked the fourth box is greyed, and unticking one frees it (WI-87)", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B, SCENARIO_C, SCENARIO_D]));
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    const box = (name: string) =>
      screen.getByRole("checkbox", { name: `Compare scenario ${name}` });

    // The control, same test: at two ticked, the fourth box is still free.
    fireEvent.click(box(SCENARIO_A));
    fireEvent.click(box(SCENARIO_B));
    expect(box(SCENARIO_D)).toBeEnabled();

    fireEvent.click(box(SCENARIO_C));
    expect(box(SCENARIO_D)).toBeDisabled();
    expect(box(SCENARIO_D)).toHaveAccessibleDescription("You can compare up to three scenarios.");
    expect(box(SCENARIO_B)).toBeEnabled(); // a ticked box can always be unticked

    fireEvent.click(box(SCENARIO_B));
    expect(box(SCENARIO_B)).not.toBeChecked();
    expect(box(SCENARIO_D)).toBeEnabled();
    expect(box(SCENARIO_D)).not.toHaveAttribute("title");
  });

  it("a ticked scenario that is deleted stops counting toward the three (WI-62)", async () => {
    const p = makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B, SCENARIO_C, SCENARIO_D]);
    renderPage(p);
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    const box = (name: string) =>
      screen.getByRole("checkbox", { name: `Compare scenario ${name}` });
    // Only the Compare boxes: the page has other checkboxes, some ticked by default.
    const ticked = () =>
      screen.getAllByRole("checkbox", { name: /^Compare scenario /, checked: true });
    fireEvent.click(box(SCENARIO_A));
    fireEvent.click(box(SCENARIO_B));
    fireEvent.click(box(SCENARIO_C));
    // The control, same test: with three ticked, the fourth box is greyed.
    expect(ticked()).toHaveLength(3);
    expect(box(SCENARIO_D)).toBeDisabled();

    // Delete a TICKED scenario through its tab's ✕, and confirm.
    fireEvent.click(within(tabRoot(SCENARIO_C)).getByTitle("Delete scenario"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(useProjectStore.getState().getProject(p.id)!.scenarios).toHaveLength(3);

    // Two are ticked now, so the fourth box is free again, and says nothing.
    expect(ticked()).toHaveLength(2);
    expect(box(SCENARIO_D)).toBeEnabled();
    expect(box(SCENARIO_D)).not.toHaveAttribute("title");

    // It can take the deleted one's place.
    fireEvent.click(box(SCENARIO_D));
    expect(ticked()).toHaveLength(3);
    // The on-screen table (h3); the printable report carries its own copy under an h2.
    const table = screen
      .getByRole("heading", { level: 3, name: "Scenario Comparison" })
      .closest("div.inline-block") as HTMLElement;
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Metric",
      SCENARIO_A,
      SCENARIO_B,
      SCENARIO_D,
    ]);
  });
});

// -- cloning a scenario -------------------------------------------------------

describe("ProjectPage — cloning a scenario", () => {
  /** Scenario names in tab order, read from the drag handles (one per tab, named after it). */
  const tabOrder = () =>
    screen
      .getAllByRole("button", { name: /^Reorder scenario / })
      .map((h) => h.getAttribute("aria-label")!.replace(/^Reorder scenario /, ""));

  it("Clone Scenario on the first tab leaves it first and bold; the copy goes to its right (WI-62)", async () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));
    // The control, same test: before the clone, A is first and is the bold tab.
    expect(tabOrder()).toEqual([SCENARIO_A, SCENARIO_B]);
    expect(tabButton(SCENARIO_A)).toHaveClass("font-semibold");

    fireEvent.click(within(tabRoot(SCENARIO_A)).getByRole("button", { name: "Clone scenario" }));
    const dialog = await screen.findByRole("dialog", { name: "Clone Scenario" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Clone" }));

    const copy = `${SCENARIO_A} (Copy)`;
    await waitFor(() => expect(tabOrder()).toEqual([SCENARIO_A, copy, SCENARIO_B]));
    // The bold marks the FIRST tab (the tab's only carrier of it is this class): still A's.
    expect(tabButton(SCENARIO_A)).toHaveClass("font-semibold");
    expect(tabButton(copy)).not.toHaveClass("font-semibold");
    // The clone still becomes the scenario on screen.
    expectActiveScenario(copy, [SCENARIO_A, SCENARIO_B]);
  });

  /**
   * WI-108 — the window proposes the first of "(Copy)", "(Copy 2)" … that no scenario has, read when
   * it opens. ⚠️ THE PAGE KEPT THE WINDOW MOUNTED between openings, so its name was read ONCE: a
   * second opening showed the first one's name whatever the dialog computed. Only a second opening
   * on the page can see that, so these two tests open it twice.
   */
  const openClone = (name: string) => {
    fireEvent.click(within(tabRoot(name)).getByRole("button", { name: "Clone scenario" }));
    return screen.getByRole("dialog", { name: "Clone Scenario" });
  };
  const proposed = (dialog: HTMLElement) => (within(dialog).getByLabelText("New Name") as HTMLInputElement).value;

  it("WI-108: a second clone of the same scenario is offered '(Copy 2)', not the first copy's name", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A]));
    const first = openClone(SCENARIO_A);
    expect(proposed(first)).toBe(`${SCENARIO_A} (Copy)`);
    fireEvent.click(within(first).getByRole("button", { name: "Clone" }));
    expect(tabOrder()).toEqual([SCENARIO_A, `${SCENARIO_A} (Copy)`]);

    expect(proposed(openClone(SCENARIO_A))).toBe(`${SCENARIO_A} (Copy 2)`);
  });

  it("WI-108: after cloning one scenario, cloning ANOTHER is offered that one's own name", () => {
    renderPage(makeProject(PROJECT_NAME, [SCENARIO_A, SCENARIO_B]));
    const first = openClone(SCENARIO_A);
    fireEvent.click(within(first).getByRole("button", { name: "Clone" }));

    expect(proposed(openClone(SCENARIO_B))).toBe(`${SCENARIO_B} (Copy)`);
  });
});

// -- the Sensitivity panel's inputs (WI-104) ----------------------------------

describe("ProjectPage — the Sensitivity panel gets the scenario's mode and the page's numbers (WI-104)", () => {
  const FIRST = "Quoin plinth survey";
  const SECOND = "Wicket gate rehang";

  function twoActivityProject(dependencyMode: boolean, showActivityIds: boolean): Project {
    const scenario = createScenario(SCENARIO_A, "2026-04-06", { dependencyMode });
    const first: Activity = { ...createActivity(FIRST, scenario.settings), min: 2, mostLikely: 5, max: 10 };
    const second: Activity = { ...createActivity(SECOND, scenario.settings), min: 4, mostLikely: 8, max: 16 };
    return {
      ...createProject(PROJECT_NAME, "2026-04-06"),
      showActivityIds,
      scenarios: [{ ...scenario, activities: [first, second] }],
    };
  }

  const panel = () => screen.getByText("Sensitivity Analysis").parentElement!.parentElement!;

  it("dependency mode and numbered activities: the note shows, and each name carries its grid number", () => {
    renderPage(twoActivityProject(true, true));
    expect(within(panel()).getByRole("note").textContent).toContain("does not account for dependencies");
    expect(within(panel()).getByText(SECOND).closest("p")!.textContent).toBe(`#2 ${SECOND}`);
    expect(within(panel()).getByText(FIRST).closest("p")!.textContent).toBe(`#1 ${FIRST}`);
  });

  it("CONTROL: sequential mode, unnumbered: no note, and each name alone", () => {
    renderPage(twoActivityProject(false, false));
    expect(within(panel()).queryByRole("note")).toBeNull();
    expect(within(panel()).getByText(SECOND).closest("p")!.textContent).toBe(SECOND);
  });
});

// -- Connect AI gating --------------------------------------------------------

describe("ProjectPage — Connect AI entry point", () => {
  // v0.94.0: the control is in the navigation row, which this page tells what to show; both are rendered here.
  function renderWithRow(project: Project) {
    render(<ConnectAiNavItem />);
    return renderPage(project);
  }

  it("an active session labels the control AI rather than Connect AI", () => {
    aiHook.sessionState = { sessionActive: true, aiConnected: true };
    renderWithRow(makeProject());
    expect(
      screen.getByRole("button", { name: "AI" })
    ).toBeInTheDocument();
  });

  it("without Firebase configured, the control is absent entirely (local-only mode)", () => {
    firebaseEnv.available = false;
    renderWithRow(makeProject());

    expect(
      screen.queryByRole("button", { name: "Connect AI" })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "AI" })
    ).toBeNull();
    // The page still renders — the gate removes the control, not the project.
    expect(screen.getAllByRole("heading", { level: 1 })[0]).toHaveTextContent(
      PROJECT_NAME
    );
  });

  it("with no session, clicking Connect AI opens the consent gate rather than starting one", () => {
    renderWithRow(makeProject());

    fireEvent.click(
      screen.getByRole("button", { name: "Connect AI" })
    );

    expect(aiHook.startSession).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  // The consent words changed twice: version 2 (v0.84.0, owner, R650 ruling 9), Write Mode also records progress;
  // version 3 (v0.94.2), pressing Connect agrees to the Terms of Service. A consent stored under either earlier
  // version is asked again; one stored under version 3 resumes.
  it.each([
    ["version 1: asked again, in the consent window", 1, false],
    ["version 2: asked again, in the consent window", 2, false],
    ["version 3: the session resumes without asking", 3, true],
  ] as const)("a stored consent of %s", (_label, version, resumes) => {
    aiHook.startSession.mockClear();
    localStorage.setItem("spert_scheduler_ai_consent", JSON.stringify({ version, write: true, read: true }));
    localStorage.setItem("spert_scheduler_ai_session_id", "session-before");
    renderWithRow(makeProject());

    fireEvent.click(screen.getByRole("button", { name: "Connect AI" }));

    expect(aiHook.startSession).toHaveBeenCalledTimes(resumes ? 1 : 0);
    expect(screen.queryByRole("dialog") !== null).toBe(!resumes);
  });
});

/**
 * The schedule-error banner, asserted AT THE RENDER LEVEL.
 *
 * ⚠️ PREVENTS RECURRENCE; COULD NOT HAVE DETECTED THE ORIGINAL. v0.63.0 shipped this banner
 * with the message and advice space-joined into ONE <p>; because the message is a raw engine
 * diagnostic that ends without punctuation, the two ran together as a single unreadable
 * sentence. It was caught in a browser, not by a test.
 *
 * The second sentence is the one that matters: the original rendered one <p> BY DESIGN and
 * passed every check that existed, because `getScheduleErrorBanner` returns
 * { heading, message, advice } as THREE SEPARATE STRINGS and its return value was correct
 * both before and after the fix. The blindness was STRUCTURAL — no value-level assertion can
 * reach a defect that exists only in how correct values are COMPOSED for rendering. Someone
 * could re-join these three strings in JSX tomorrow and every value-level test in this repo
 * would still pass.
 *
 * So do not "strengthen" this by asserting harder on the helper; that chases a class no
 * value-level check can reach, and the next stop on that road is a DOM snapshot, which this
 * campaign has ruled out twice.
 *
 * ⚠️ This is a DELIBERATE, MINIMAL INCURSION into territory the charter excludes ("explicitly
 * not tested: visual layout, styling"). It asserts three distinct elements and their text —
 * no pixels, no classes, no snapshot. The exclusion remains defensible; its measured price is
 * one shipped defect, in the release whose entire purpose was making one message read
 * correctly.
 */
describe("ProjectPage — the schedule-error banner is composed, not concatenated", () => {
  function cyclicProject(): Project {
    const scenario = createScenario(SCENARIO_A, "2026-04-06");
    const a = createActivity("Alpha task", scenario.settings);
    const c = createActivity("Bravo task", scenario.settings);
    const p = createProject(PROJECT_NAME, "2026-04-06");
    return {
      ...p,
      scenarios: [
        {
          ...scenario,
          activities: [a, c],
          // A genuine 2-cycle: buildDependencyGraph throws, which is what puts the banner
          // on screen. Dependency mode is required — the sequential engine never builds a
          // graph.
          dependencies: [
            { fromActivityId: a.id, toActivityId: c.id, type: "FS", lagDays: 0 },
            { fromActivityId: c.id, toActivityId: a.id, type: "FS", lagDays: 0 },
          ],
          settings: { ...scenario.settings, dependencyMode: true },
        },
      ],
    };
  }

  it("renders heading, message and advice as three separate elements", () => {
    renderPage(cyclicProject());

    // PREMISE: the banner is actually on screen. Without a genuine cycle there is no error
    // and the assertions below would pass vacuously by finding nothing to contradict them.
    // The screen's banner, not the always-mounted report's copy of its words (WI-61's print box).
    const heading = screen.getAllByText("Dependency Cycle").find((el) => !el.closest(".print-report"))!;
    expect(heading).toBeInTheDocument();

    const banner = heading.parentElement!;
    const paragraphs = [...banner.querySelectorAll("p")];

    // THE ASSERTION THE ORIGINAL DEFECT WOULD HAVE FAILED: three elements, not one.
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[0]).toHaveTextContent("Dependency Cycle");
    // Message and advice each live in their own element, so neither can absorb the other.
    expect(paragraphs[1]!.textContent).toMatch(/cycle/i);
    expect(paragraphs[2]!.textContent).toMatch(/Dependencies panel|dependenc/i);
    // And no single element carries both — the concatenation this exists to prevent.
    for (const el of paragraphs) {
      const both =
        /cycle/i.test(el.textContent ?? "") && /Dependencies panel/i.test(el.textContent ?? "");
      expect(both).toBe(false);
    }
  });
});

// -- the Gantt through a press that commits an estimate (v0.70.4) --------------------------------

/**
 * A click on a Gantt bar that also finishes a half-typed estimate.
 *
 * The press blurs the estimate cell, and the blur commits it — BEFORE the release and the click.
 * Until v0.70.4 the Gantt mounted on, and drew from, the LIVE schedule, so an out-of-order
 * commit (the schedule goes null) unmounted the Gantt under the pointer, and a valid one re-laid
 * every bar; after a run the results cleared too, taking the buffer row and the Milestones
 * panel's Buffer lines with them. The release landed elsewhere and no dialog opened.
 *
 * The page now paints the Gantt, and that panel, from what was on screen when the press began,
 * until a task after the release. These rows commit to the REAL store mid-press, the way the
 * cell's blur does, and read the page between the press and the release.
 *
 * ⚠️ THE ACTIVITIES ARE HELD WITH THE SCHEDULE. The first row is also the guard against the
 * crash a held schedule beside LIVE activities would cause: GanttChart's uncertainty memo would
 * run 3/30/10 through the distribution factory, which throws, during render.
 */
describe("ProjectPage — the Gantt through a press that commits an estimate", () => {
  const releaseTask = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  // Triangular, so an out-of-order Most Likely makes the schedule engine throw (a T-Normal one
  // still schedules). Sequential mode: each activity starts when the one before ends, so a longer
  // first activity moves every bar after it.
  function ganttProject({ run = false, dependencyMode = false, milestone = false } = {}): Project {
    const p = createProject(PROJECT_NAME, "2026-04-06");
    let scenario = createScenario(SCENARIO_A, "2026-04-06");
    scenario = { ...scenario, settings: { ...scenario.settings, dependencyMode } };
    const triangular = (name: string, min: number, mostLikely: number, max: number): Activity => ({
      ...createActivity(name, scenario.settings),
      min,
      mostLikely,
      max,
      distributionType: "triangular",
    });
    for (const a of [triangular("Kelp Survey", 3, 5, 10), triangular("Brine Assay", 2, 4, 8), triangular("Moraine Log", 4, 6, 12)]) {
      scenario = addActivityToScenario(scenario, a);
    }
    if (milestone) {
      scenario = addMilestone(scenario, "Quillon Gate", "2026-12-31", "ms-quillon");
      for (const a of scenario.activities) scenario = assignActivityToMilestone(scenario, a.id, "ms-quillon");
    }
    if (run) {
      const params = buildSimulationParams(
        scenario.activities, dependencyMode, scenario.settings.probabilityTarget, scenario.dependencies,
        scenario.milestones, scenario.startDate, undefined, scenario.settings.parkinsonsLawEnabled,
      );
      const results = runSimulationSync(
        scenario.activities, 2000, "gantt-hold", params.deterministicDurations,
        params.dependencyParams, params.sequentialConstraints,
      );
      scenario = { ...scenario, simulationResults: results };
    }
    return { ...p, scenarios: [scenario] };
  }

  const gantt = () => document.querySelector("svg[data-gantt-chart]");
  const barXs = () => Array.from(document.querySelectorAll('rect[data-hit-layer="bar"]')).map((r) => r.getAttribute("x"));
  const hasBufferRow = () => (gantt()?.textContent ?? "").includes("Schedule Buffer");
  const panelShowsBuffer = () =>
    (screen.getByDisplayValue("Quillon Gate").closest(".rounded-md")?.textContent ?? "").includes("Buffer:");
  const commit = (project: Project, updates: Partial<Activity>) =>
    act(() => {
      const s = project.scenarios[0]!;
      useProjectStore.getState().updateActivityField(project.id, s.id, s.activities[0]!.id, updates);
    });

  it("PARTNER: with no press, an out-of-order commit removes the Gantt at once", () => {
    const p = ganttProject();
    renderPage(p);
    expect(gantt()).not.toBeNull();
    commit(p, { mostLikely: 30 });
    expect(gantt()).toBeNull();
  });

  it("an out-of-order commit mid-press keeps the Gantt and its bars until a task after the release", async () => {
    const p = ganttProject();
    renderPage(p);
    const before = barXs();
    expect(before).toHaveLength(3);

    fireEvent.pointerDown(window);
    commit(p, { mostLikely: 30 }); // 3 / 30 / 10: the schedule engine throws, the schedule is null
    expect(gantt()).not.toBeNull();
    expect(barXs()).toEqual(before);

    fireEvent.pointerUp(window);
    expect(gantt()).not.toBeNull(); // mouseup and click run in this same task
    await releaseTask();
    expect(gantt()).toBeNull();
  });

  it("a valid commit mid-press keeps every bar where it was; they move after the release", async () => {
    const p = ganttProject();
    renderPage(p);
    const before = barXs();

    fireEvent.pointerDown(window);
    commit(p, { max: 80 }); // a longer first activity pushes the two after it right
    expect(barXs()).toEqual(before);

    fireEvent.pointerUp(window);
    await releaseTask();
    const after = barXs();
    expect(after[0]).toBe(before[0]);
    expect(Number(after[1])).toBeGreaterThan(Number(before[1]));
  });

  it("after a run, the Gantt keeps its buffer row through the press; it goes with the results after", async () => {
    const p = ganttProject({ run: true });
    renderPage(p);
    expect(hasBufferRow()).toBe(true);

    fireEvent.pointerDown(window);
    commit(p, { max: 80 }); // clears the results, so the live buffer is null
    expect(hasBufferRow()).toBe(true);

    fireEvent.pointerUp(window);
    await releaseTask();
    expect(hasBufferRow()).toBe(false);
  });

  // ⚠️ A HELD VALUE MUST BE REFERENCE-STABLE, and `milestoneBuffers` was not whenever the schedule
  // was null: its memo was fed a fresh `[]` every render, made a new Map every render, and the
  // hold re-set it forever — "Too many re-renders", the page gone. It needs milestones AND a null
  // schedule, and no press at all. Found in the browser on the sample, not by the rows above,
  // which had milestones only with a valid schedule.
  it("with milestones, an out-of-order commit leaves the page standing (no press)", () => {
    const p = ganttProject({ run: true, dependencyMode: true, milestone: true });
    renderPage(p);
    commit(p, { mostLikely: 30 });
    expect(gantt()).toBeNull();
    expect(screen.getByDisplayValue("Quillon Gate")).toBeTruthy();
  });

  it("with milestones, an out-of-order commit mid-press leaves the page standing after the release", async () => {
    const p = ganttProject({ run: true, dependencyMode: true, milestone: true });
    renderPage(p);
    fireEvent.pointerDown(window);
    commit(p, { mostLikely: 30 });
    expect(gantt()).not.toBeNull();
    fireEvent.pointerUp(window);
    await releaseTask();
    expect(gantt()).toBeNull();
    expect(screen.getByDisplayValue("Quillon Gate")).toBeTruthy();
  });

  it("after a run, the summary card keeps its schedule buffer through the press", async () => {
    // Its buffer line is 2 px shorter once the results clear — enough, without scroll anchoring,
    // to move everything below the card by 2 px under the pointer.
    const p = ganttProject({ run: true });
    renderPage(p);
    // The hidden printable report carries the same label; the card's is the one on screen.
    const bufferLine = () =>
      screen.queryAllByText("Schedule Buffer:").find((el) => !el.closest(".print-report")) ?? null;
    expect(bufferLine()).not.toBeNull();

    fireEvent.pointerDown(window);
    commit(p, { max: 80 });
    expect(bufferLine()).not.toBeNull();

    fireEvent.pointerUp(window);
    await releaseTask();
    expect(bufferLine()).toBeNull();
  });

  it("after a run, the Milestones panel keeps its Buffer line through the press", async () => {
    const p = ganttProject({ run: true, dependencyMode: true, milestone: true });
    renderPage(p);
    expect(panelShowsBuffer()).toBe(true);

    fireEvent.pointerDown(window);
    commit(p, { max: 80 });
    expect(panelShowsBuffer()).toBe(true);

    fireEvent.pointerUp(window);
    await releaseTask();
    expect(panelShowsBuffer()).toBe(false);
  });
});

// -- a reforecast clone (WI-139) ------------------------------------------------

/**
 * WI-139 — the window's date reaches the copy: through `handleClone` and the store's
 * `duplicateScenario` to `cloneScenario`. Its default is the next working day by the PAGE's calendar:
 * the project's own holiday on Friday 30 October moves it from Thursday the 29th to Monday 2 November.
 * The clock is faked; every expected value is a literal.
 */
describe("ProjectPage — a reforecast clone (WI-139)", () => {
  afterEach(() => vi.useRealTimers());

  it("ticked, Clone makes a copy that starts on the reforecast date and carries an In Progress row's remaining work", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 29, 9, 30));
    const base = makeProject(PROJECT_NAME, [SCENARIO_A]);
    const s = base.scenarios[0]!;
    const row: Activity = { ...s.activities[0]!, min: 10, mostLikely: 15, max: 20, status: "inProgress", actualDuration: 7 };
    const p: Project = {
      ...base,
      scenarios: [{ ...s, activities: [row] }],
      globalCalendarOverride: { holidays: [{ id: "h1", name: "Bridge day", startDate: "2026-10-30", endDate: "2026-10-30" }] },
    };
    renderPage(p);

    fireEvent.click(within(tabRoot(SCENARIO_A)).getByRole("button", { name: "Clone scenario" }));
    const dialog = screen.getByRole("dialog", { name: "Clone Scenario" });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Drop completed activities (reforecast)" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Clone" }));

    const scenarios = useProjectStore.getState().getProject(p.id)!.scenarios;
    expect(scenarios.map((x) => x.name)).toEqual([SCENARIO_A, `${SCENARIO_A} (Reforecast Nov 2)`]);
    expect(scenarios[1]!.startDate).toBe("2026-11-02");
    expect(scenarios[1]!.activities.map((a) => [a.min, a.mostLikely, a.max, a.status, a.actualDuration])).toEqual([
      [3, 8, 13, "inProgress", undefined],
    ]);
    // The source is as it was.
    expect(scenarios[0]!.startDate).toBe("2026-04-06");
    expect(scenarios[0]!.activities.map((a) => [a.min, a.mostLikely, a.max, a.status, a.actualDuration])).toEqual([
      [10, 15, 20, "inProgress", 7],
    ]);
  });
});
