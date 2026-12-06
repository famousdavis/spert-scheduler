// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within, cleanup, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

/**
 * v0.92.1 (A-01, William's decision of 2026-12-05): for a member who is not the owner, the tile's Delete
 * becomes Leave — in Delete's corner, always visible, never both. Owners, local mode and a legacy null-owner
 * project keep Delete. Leave runs the one Leave flow (`leaveSharedProject`): the transaction, "You left
 * “‹name›”.", a refusal shown with the suite's reason, and focus as after a Delete.
 *
 * The real page, tile and dialog; the providers and the cloud driver are stand-ins.
 */

const env = vi.hoisted(() => ({
  mode: "cloud" as "cloud" | "local",
  user: { uid: "member-uid" } as { uid: string } | null,
  driver: null as null | { leaveProject: ReturnType<typeof vi.fn>; cancelPendingSave: ReturnType<typeof vi.fn> },
}));

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: env.user }) }));
vi.mock("@ui/providers/StorageProvider", () => ({
  useStorage: () => ({ mode: env.mode, storageReady: true }),
}));
vi.mock("@ui/hooks/use-cloud-sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@ui/hooks/use-cloud-sync")>()),
  getCloudSyncDriver: () => env.driver,
}));

import { ProjectsPage } from "./ProjectsPage";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { createProject } from "@app/api/project-service";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";

const repo = new LocalStorageRepository();

/** Projects stored the way the app stores them, each with the given `owner` field. */
function seed(...rows: Array<[name: string, owner: string | null]>) {
  rows.forEach(([name, owner]) => repo.save({ ...createProject(name, "2026-12-07"), owner }));
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={["/projects"]}>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** A tile: the nearest ancestor of the project's name button that holds a corner control. */
function tileOf(name: string): HTMLElement {
  let node: HTMLElement | null = screen.getByRole("button", { name });
  while (node && !node.querySelector('[aria-label="Leave project"], [aria-label="Delete project"]')) {
    node = node.parentElement;
  }
  if (!node) throw new Error(`no tile holds "${name}"`);
  return node;
}

const leaveOf = (name: string) => within(tileOf(name)).getByRole("button", { name: "Leave project" });
const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);
const storedNames = () => useProjectStore.getState().projects.map((p) => p.name);

/** Lets the page's focus move (a microtask) and Radix's restore (a 0 ms timeout) both run. */
async function settleFocus() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

async function openLeave(name: string): Promise<HTMLElement> {
  fireEvent.click(leaveOf(name));
  return screen.findByRole("dialog", { name: "Leave this project?" });
}

async function confirmLeave(name: string) {
  const dialog = await openLeave(name);
  fireEvent.click(within(dialog).getByRole("button", { name: "Leave project" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await settleFocus();
}

beforeEach(() => {
  localStorage.clear();
  env.mode = "cloud";
  env.user = { uid: "member-uid" };
  env.driver = { leaveProject: vi.fn().mockResolvedValue({ ok: true }), cancelPendingSave: vi.fn() };
  useProjectStore.setState({
    projects: [],
    loadError: false,
    loadErrors: [],
    cloudDataLoaded: true,
    cloudSyncActive: false,
    cloudSyncReady: false,
  });
  useNotificationStore.setState({ notifications: [] });
});

afterEach(() => {
  cleanup();
});

describe("which control a tile has in Delete's corner", () => {
  it("a member's tile (cloud, signed in, not the owner field) has Leave in Delete's corner, always visible, and no Delete", () => {
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    const tile = tileOf("Shared plan");
    const leave = within(tile).getByRole("button", { name: "Leave project" });
    expect(leave).toHaveAttribute("title", "Leave project");
    // Delete's slot: the same corner classes, a direct child of the tile, outside every hover-revealed cluster.
    expect(leave).toHaveClass("absolute", "top-3", "right-3");
    expect(leave.parentElement).toBe(tile);
    expect(leave.closest(".opacity-0")).toBeNull();
    expect(within(tile).queryByRole("button", { name: "Delete project" })).toBeNull();
  });

  it("the owner's tile has Delete and no Leave", () => {
    seed(["My plan", "member-uid"]);
    renderDashboard();
    const tile = tileOf("My plan");
    expect(within(tile).getByRole("button", { name: "Delete project" })).toHaveClass("absolute", "top-3", "right-3");
    expect(within(tile).queryByRole("button", { name: "Leave project" })).toBeNull();
  });

  it("in local mode a tile has Delete and no Leave, whatever its owner field says", () => {
    env.mode = "local";
    seed(["Local plan", "owner-uid"]);
    renderDashboard();
    const tile = tileOf("Local plan");
    expect(within(tile).getByRole("button", { name: "Delete project" })).toBeTruthy();
    expect(within(tile).queryByRole("button", { name: "Leave project" })).toBeNull();
  });

  it("a legacy cloud project with a null owner keeps Delete (it may be the user's own)", () => {
    seed(["Old plan", null]);
    renderDashboard();
    const tile = tileOf("Old plan");
    expect(within(tile).getByRole("button", { name: "Delete project" })).toBeTruthy();
    expect(within(tile).queryByRole("button", { name: "Leave project" })).toBeNull();
  });

  it("signed out, a tile has Delete and no Leave", () => {
    env.user = null;
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    expect(within(tileOf("Shared plan")).queryByRole("button", { name: "Leave project" })).toBeNull();
  });
});

describe("the corner control is red on keyboard focus as on hover, as in the other six apps", () => {
  const RED = ["hover:text-red-500", "dark:hover:text-red-400", "focus-visible:text-red-500", "dark:focus-visible:text-red-400"];

  it("Leave, on a member's tile", () => {
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    expect(leaveOf("Shared plan")).toHaveClass(...RED);
  });

  it("Delete, on the owner's tile", () => {
    seed(["My plan", "member-uid"]);
    renderDashboard();
    expect(within(tileOf("My plan")).getByRole("button", { name: "Delete project" })).toHaveClass(...RED);
  });
});

describe("the Leave glyph, the same drawing in all seven SPERT® Suite apps", () => {
  it("is a 24-unit door with an arrow going out, at the trash's size: exactly a path, a polyline and a line", () => {
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    const svg = leaveOf("Shared plan").querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("width")).toBe("16");
    expect(svg.getAttribute("height")).toBe("16");
    expect(svg.getAttribute("fill")).toBe("none");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("stroke-width")).toBe("2.25");
    expect(svg.getAttribute("stroke-linecap")).toBe("round");
    expect(svg.getAttribute("stroke-linejoin")).toBe("round");
    expect(Array.from(svg.children).map((c) => c.tagName.toLowerCase())).toEqual(["path", "polyline", "line"]);
    expect(svg.querySelector("path")!.getAttribute("d")).toBe("M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4");
    expect(svg.querySelector("polyline")!.getAttribute("points")).toBe("16 17 21 12 16 7");
    const line = svg.querySelector("line")!;
    expect([line.getAttribute("x1"), line.getAttribute("y1"), line.getAttribute("x2"), line.getAttribute("y2")]).toEqual([
      "21",
      "12",
      "9",
      "12",
    ]);
  });
});

describe("Leave from the tile runs the one Leave flow", () => {
  it("asks first, with v0.91.5's sentence and the six apps' button", async () => {
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    const dialog = await openLeave("Shared plan");
    expect(dialog).toHaveAccessibleDescription(
      "You will no longer see “Shared plan” or be able to open it. Its owner can add you back at any time, without asking you.",
    );
    expect(within(dialog).getByRole("button", { name: "Leave project" })).toBeTruthy();
    expect(env.driver!.leaveProject).not.toHaveBeenCalled();
  });

  it("on success: the transaction for that project, the tile gone, “You left”, and focus on the next tile", async () => {
    seed(["First", "owner-uid"], ["Shared plan", "owner-uid"], ["Third", "owner-uid"]);
    renderDashboard();
    const id = useProjectStore.getState().projects.find((p) => p.name === "Shared plan")!.id;
    await confirmLeave("Shared plan");
    expect(env.driver!.leaveProject).toHaveBeenCalledWith(id);
    expect(storedNames()).not.toContain("Shared plan");
    expect(screen.queryByRole("button", { name: "Shared plan" })).toBeNull();
    expect(messages()).toEqual(["You left “Shared plan”."]);
    // As after a Delete: the tile that takes its place, by its open control.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Third" }));
  });

  it("a refusal is shown with the suite's reason, the tile stays, and focus returns to its Leave", async () => {
    // The refusal arrives as the server's does: AFTER the confirmation has closed and Radix has returned focus to
    // Leave (a 0 ms timeout). An instant answer cannot see a refusal that moves focus as a success does, because
    // Radix's restore runs after it and puts focus back (falsify-spec-tile-leave.mjs F6 survived that way).
    env.driver!.leaveProject.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ ok: false, reason: "the server refused it" }), 50)),
    );
    seed(["First", "owner-uid"], ["Shared plan", "owner-uid"]);
    renderDashboard();
    await confirmLeave("Shared plan");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(messages()).toEqual(["You couldn’t leave “Shared plan”: the server refused it. Nothing was changed."]);
    expect(storedNames()).toContain("Shared plan");
    expect(document.activeElement).toBe(leaveOf("Shared plan"));
    expect(env.driver!.cancelPendingSave).not.toHaveBeenCalled();
  });

  it("with no cloud driver it is refused as “something went wrong”, never removed as if it had left", async () => {
    env.driver = null;
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    await confirmLeave("Shared plan");
    expect(messages()).toEqual(["You couldn’t leave “Shared plan”: something went wrong. Nothing was changed."]);
    expect(storedNames()).toContain("Shared plan");
  });

  it("Cancel writes nothing and returns focus to the tile's Leave, as Delete's Cancel does", async () => {
    seed(["Shared plan", "owner-uid"]);
    renderDashboard();
    const dialog = await openLeave("Shared plan");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await settleFocus();
    expect(env.driver!.leaveProject).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(leaveOf("Shared plan"));
  });
});
