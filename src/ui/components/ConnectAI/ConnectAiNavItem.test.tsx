// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Connect AI in the navigation row (v0.94.0): the real frame (`Layout`) around the real project page, with only the AI
 * session itself replaced. The row's right group is read by ALL its children, not by its links, so a Connect AI in the
 * wrong place, missing on one page, or with a second element beside it fails here.
 */

import { useSyncExternalStore } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import type { AiSessionState } from "@ui/hooks/use-ai-connectivity";

const NO_SESSION: AiSessionState = {
  sessionActive: false, aiConnected: false, consentRead: false, sessionId: null, notice: null,
};
const LIVE: AiSessionState = { ...NO_SESSION, sessionActive: true, sessionId: "sess-row" };

const ai = vi.hoisted(() => ({
  state: null as unknown,
  listeners: new Set<() => void>(),
  start: null as unknown as ReturnType<typeof vi.fn<(read: boolean) => Promise<boolean>>>,
  stop: null as unknown as ReturnType<typeof vi.fn<() => Promise<void>>>,
}));
const firebaseEnv = vi.hoisted(() => ({ available: true }));

vi.mock("@ui/hooks/use-ai-connectivity", () => ({
  useAiConnectivity: () => {
    const sessionState = useSyncExternalStore(
      (cb) => {
        ai.listeners.add(cb);
        return () => ai.listeners.delete(cb);
      },
      () => ai.state,
    );
    return {
      sessionState,
      startSession: ai.start,
      stopSession: ai.stop,
      changePermissions: async () => true,
      clearNotice: () => {},
    };
  },
}));
// A worktree and CI have no Firebase settings and a developer's machine may, so the flag is set here, both ways.
vi.mock("@infrastructure/firebase/firebase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@infrastructure/firebase/firebase")>()),
  get isFirebaseAvailable() {
    return firebaseEnv.available;
  },
  getGeneratePairingCode: () => () => Promise.resolve({ data: { code: "ABCDE-1234" } }),
}));
vi.mock("@ui/hooks/use-cloud-sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ui/hooks/use-cloud-sync")>()),
  useCloudSync: () => {},
}));
vi.mock("@ui/hooks/useInvitationLanding", () => ({
  useInvitationLanding: () => ({ state: "idle", claimedNames: [], dismiss: () => {} }),
}));
vi.mock("@ui/providers/AuthProvider", () => ({
  useAuth: () => ({ user: null, loading: false, firebaseAvailable: false }),
}));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: "local", storageReady: true }) }));
vi.mock("@ui/hooks/use-simulation", () => ({
  useSimulation: () => ({ isRunning: false, progress: null, error: null, elapsedMs: null, run: vi.fn(), cancel: vi.fn() }),
}));
vi.mock("../AuthButton", () => ({ AuthButton: () => null }));
vi.mock("../LocalStorageWarningBanner", () => ({ LocalStorageWarningBanner: () => null }));
vi.mock("../FirstRunBanner", () => ({ FirstRunBanner: () => null }));
vi.mock("../AiTeardownBanner", () => ({ AiTeardownBanner: () => null }));

import { Layout } from "../Layout";
import { ProjectPage } from "@ui/pages/ProjectPage";
import { focusConnectAiButton } from "@ui/hooks/use-connect-ai-nav";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { usePreferencesStore } from "@ui/hooks/use-preferences-store";
import { createProject } from "@app/api/project-service";
import { setStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { DEFAULT_USER_PREFERENCES, type Project } from "@domain/models/types";
import { AI_CONSENT_KEY, AI_CONSENT_VERSION, AI_SESSION_ID_KEY } from "@app/ai-connectivity-constants";

const REASON = "Open a project to connect an AI assistant";
const PANEL = "AI session active";
const REST = ["Settings", "About", "Help Center ↗ (opens in a new tab)"];

let project: Project;

function setAi(state: AiSessionState) {
  act(() => {
    ai.state = state;
    for (const cb of ai.listeners) cb();
  });
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [{ element: <Layout />, children: [{ path: "/project/:id", element: <ProjectPage /> }, { path: "*", element: null }] }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const goTo = (router: ReturnType<typeof renderAt>, path: string) => act(async () => { await router.navigate(path); });

const zone = () => document.querySelector('[data-sf="nav-app"]') as HTMLElement;
const item = () => zone().firstElementChild as HTMLButtonElement;
const texts = () => [...zone().children].map((c) => c.textContent);
const dot = () => item().querySelector("span");
/** The panel by its title's text: Radix hides it from the accessibility tree under the Disconnect question. */
const panel = () => screen.queryByRole("dialog", { name: PANEL });

/** As a mouse press does: focus, then click. */
function press(button: HTMLElement) {
  button.focus();
  fireEvent.click(button);
}

beforeEach(() => {
  localStorage.clear();
  setStoreWriteTarget("local");
  project = createProject("Ossory Causeway", "2026-04-06");
  useProjectStore.setState({ projects: [project], loadError: false, undoStack: [], redoStack: [] });
  usePreferencesStore.setState({ preferences: { ...DEFAULT_USER_PREFERENCES } });
  firebaseEnv.available = true;
  ai.state = NO_SESSION;
  ai.start = vi.fn(async () => {
    setAi(LIVE);
    return true;
  });
  ai.stop = vi.fn(async () => setAi(NO_SESSION));
});

afterEach(() => {
  cleanup();
  setStoreWriteTarget("local");
});

const ADDRESSES = ["/projects", "/project/ID", "/project/no-such-project", "/calendar", "/settings", "/about", "/changelog", "/no-such-page"];
const at = (address: string) => address.replace("ID", project.id);

describe("Connect AI's place in the navigation row", () => {
  it.each(ADDRESSES)("at %s it is the right group's first item, immediately left of Settings, with nothing beside it", (address) => {
    renderAt(at(address));
    expect(texts()).toEqual(["Connect AI", ...REST]);
    expect(item().tagName).toBe("BUTTON");
    expect(item()).toHaveAttribute("type", "button");
    expect(item().getAttribute("class")).toBe("sf-tab");
    expect(screen.getAllByRole("button", { name: "Connect AI" })).toEqual([item()]);
  });

  it.each(ADDRESSES)("at %s a build without cloud settings shows no Connect AI at all", (address) => {
    firebaseEnv.available = false;
    renderAt(at(address));
    expect(texts()).toEqual(REST);
    expect(screen.queryByRole("button", { name: "Connect AI" })).toBeNull();
  });
});

describe("Connect AI with no project open", () => {
  it.each(["/projects", "/project/no-such-project", "/settings"])(
    "at %s it is unavailable, says why, can still take focus, and does nothing when pressed",
    (address) => {
      renderAt(address);
      expect(item()).toHaveAttribute("aria-disabled", "true");
      expect(item()).not.toHaveAttribute("disabled");
      expect(item()).toHaveAttribute("title", REASON);
      expect(item()).toHaveAccessibleName("Connect AI");
      expect(item()).toHaveAccessibleDescription(REASON);
      expect(item()).not.toHaveAttribute("aria-haspopup");
      expect(item().tabIndex).toBe(0);
      press(item());
      expect(document.activeElement).toBe(item());
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(ai.start).not.toHaveBeenCalled();
    },
  );

  it("leaving a project's page makes it unavailable again, and a press then reaches nothing", async () => {
    const router = renderAt(`/project/${project.id}`);
    setAi({ ...LIVE, aiConnected: true });
    expect(item()).toHaveTextContent(/^AI$/);
    expect(item()).not.toHaveAttribute("aria-disabled");
    await goTo(router, "/projects");
    expect(item()).toHaveTextContent(/^Connect AI$/);
    expect(item()).toHaveAttribute("aria-disabled", "true");
    expect(dot()).toBeNull();
    press(item());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ai.start).not.toHaveBeenCalled();
  });

  it("the open project going away, on its own page, makes it unavailable", () => {
    renderAt(`/project/${project.id}`);
    expect(item()).not.toHaveAttribute("aria-disabled");
    act(() => useProjectStore.setState({ projects: [] }));
    expect(screen.getByText("This project is no longer available.")).toBeInTheDocument();
    expect(item()).toHaveAttribute("aria-disabled", "true");
    expect(item()).toHaveAttribute("title", REASON);
  });
});

describe("Connect AI with a project open", () => {
  it("with no session it reads Connect AI, available, with no dot", () => {
    renderAt(`/project/${project.id}`);
    expect(item()).toHaveAccessibleName("Connect AI");
    expect(item()).toHaveAttribute("title", "Connect an AI assistant");
    expect(item()).not.toHaveAttribute("aria-disabled");
    expect(dot()).toBeNull();
  });

  it("an archived project's page offers it too", () => {
    useProjectStore.setState({ projects: [{ ...project, archived: true }] });
    renderAt(`/project/${project.id}`);
    expect(item()).not.toHaveAttribute("aria-disabled");
  });

  it.each([
    ["active", true, "bg-[var(--sf-accent)]", "bg-[var(--sf-text-muted)]", true],
    ["quiet", false, "bg-[var(--sf-text-muted)]", "bg-[var(--sf-accent)]", false],
  ] as const)("live with the assistant %s it reads AI after a dot of its own colour", (_name, aiConnected, colour, other, pulses) => {
    renderAt(`/project/${project.id}`);
    setAi({ ...LIVE, aiConnected });
    expect(texts()).toEqual(["AI", ...REST]);
    expect(item()).toHaveAccessibleName("AI");
    expect(item()).toHaveAttribute("title", "AI session active");
    expect(item()).not.toHaveAttribute("aria-disabled");
    expect(item().getAttribute("class")).toBe("sf-tab");
    expect(item().children).toHaveLength(1);
    expect(item().firstChild).toBe(dot());
    expect(dot()).toHaveAttribute("aria-hidden", "true");
    expect(dot()).toHaveClass("h-1.5", "w-1.5", "mr-1.5", "rounded-full", colour);
    expect(dot()).not.toHaveClass(other);
    expect(dot()!.classList.contains("animate-pulse")).toBe(pulses);
  });

  it("is never the current page and never carries an aria-label, in any state", async () => {
    const router = renderAt("/projects");
    const readings = [item().outerHTML];
    await goTo(router, `/project/${project.id}`);
    readings.push(item().outerHTML);
    for (const aiConnected of [false, true]) {
      setAi({ ...LIVE, aiConnected });
      readings.push(item().outerHTML);
    }
    expect(new Set(readings).size).toBe(4);
    for (const html of readings) expect(html).not.toMatch(/aria-current|aria-label/);
  });

  it("is one and the same button, still focused, from unavailable to available to live and back", async () => {
    const router = renderAt("/projects");
    const button = item();
    button.focus();
    const same = () => {
      expect(item()).toBe(button);
      expect(document.activeElement).toBe(button);
    };
    same();
    await goTo(router, `/project/${project.id}`);
    expect(button).not.toHaveAttribute("aria-disabled");
    same();
    setAi(LIVE);
    expect(button).toHaveTextContent(/^AI$/);
    same();
    setAi({ ...LIVE, aiConnected: true });
    same();
    await goTo(router, "/settings");
    expect(button).toHaveAttribute("aria-disabled", "true");
    same();
  });
});

describe("pressing Connect AI in the row", () => {
  it("with no stored consent it opens the consent window, and starts nothing", () => {
    renderAt(`/project/${project.id}`);
    press(item());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(panel()).toBeNull();
    expect(ai.start).not.toHaveBeenCalled();
  });

  it("with a stored consent and session it starts silently, then opens the panel", async () => {
    localStorage.setItem(AI_CONSENT_KEY, JSON.stringify({ version: AI_CONSENT_VERSION, write: true, read: true }));
    localStorage.setItem(AI_SESSION_ID_KEY, "session-before");
    renderAt(`/project/${project.id}`);
    press(item());
    await waitFor(() => expect(panel()).toBeInTheDocument());
    expect(ai.start.mock.calls).toEqual([[true]]);
  });

  it("with a live session it opens the panel, and starts nothing", () => {
    renderAt(`/project/${project.id}`);
    setAi(LIVE);
    press(item());
    expect(panel()).toBeInTheDocument();
    expect(ai.start).not.toHaveBeenCalled();
  });
});

describe("where focus goes when the panel closes", () => {
  async function openPanel() {
    const router = renderAt(`/project/${project.id}`);
    setAi(LIVE);
    press(item());
    await screen.findByText("ABCDE · 1234");
    expect(document.activeElement).not.toBe(item());
    return router;
  }

  it("Done: Connect AI in the row, and the session stays", async () => {
    await openPanel();
    press(within(panel()!).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(document.activeElement).toBe(item()));
    expect(panel()).toBeNull();
    expect(ai.stop).not.toHaveBeenCalled();
    expect(item()).toHaveTextContent(/^AI$/);
  });

  it("a confirmed Disconnect: Connect AI in the row, which then offers a new start", async () => {
    await openPanel();
    press(within(panel()!).getByRole("button", { name: "Disconnect" }));
    const question = screen.getByRole("dialog", { name: "End this AI session?" });
    press(within(question).getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(document.activeElement).toBe(item()));
    expect(ai.stop).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(PANEL)).toBeNull();
    expect(item()).toHaveTextContent(/^Connect AI$/);
  });

  it("the × and Escape: Connect AI in the row too", async () => {
    await openPanel();
    press(within(panel()!).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(document.activeElement).toBe(item()));
    press(item());
    await screen.findByText("ABCDE · 1234");
    fireEvent.keyDown(panel()!, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(item()));
    expect(panel()).toBeNull();
  });

  it("once no project is open, focus is left where it is", async () => {
    const router = await openPanel();
    await goTo(router, "/projects");
    await act(async () => { await new Promise<void>((r) => setTimeout(r, 20)); });
    expect(screen.queryByText(PANEL)).toBeNull();
    expect(document.activeElement).not.toBe(item());
    act(() => focusConnectAiButton());
    expect(document.activeElement).not.toBe(item());
  });
});
