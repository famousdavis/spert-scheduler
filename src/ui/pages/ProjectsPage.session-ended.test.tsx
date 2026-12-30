// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Dashboard and the account session: a Leave from a tile, and the recovery card's Export and Delete, answered after
 * the session they were asked in has ended. Nothing changes: no message, no file, nothing removed, the focus where it
 * was. The rules undone one at a time are in `scripts/falsify-spec-session-ended.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const env = vi.hoisted(() => ({
  driver: {} as Record<string, (...args: unknown[]) => unknown>,
  files: [] as string[],
}));
vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "ann" } }) }));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: "cloud", storageReady: true }) }));
vi.mock("@ui/hooks/use-cloud-sync", () => ({ getCloudSyncDriver: () => env.driver }));
vi.mock("@ui/hooks/use-confirm-store", () => ({ confirmDialog: { ask: async () => true } }));
vi.mock("@ui/helpers/download", () => ({
  downloadFile: (_text: string, name: string) => env.files.push(name),
  sanitizeFilename: (s: string) => s,
}));

import { createProject } from "@app/api/project-service";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { endSession } from "@ui/account/session/session-end";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { useProjectStore, type LoadError } from "@ui/hooks/use-project-store";
import { ProjectsPage } from "./ProjectsPage";

const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);
const names = () => useProjectStore.getState().projects.map((p) => p.name);
const button = (name: string) => screen.getByRole("button", { name });
const wait = (ms = 20) => act(async () => {
  await new Promise((r) => setTimeout(r, ms));
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  localStorage.clear();
  env.driver = { cancelPendingSave: () => undefined };
  env.files = [];
  useNotificationStore.setState({ notifications: [] });
  useProjectStore.setState({ ...useProjectStore.getInitialState(), cloudDataLoaded: true }, true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function openDashboard() {
  for (const name of ["First", "Shared plan", "Third"]) {
    new LocalStorageRepository().save({ ...createProject(name, "2026-12-07"), owner: "owner" });
  }
  render(<MemoryRouter initialEntries={["/projects"]}><ProjectsPage /></MemoryRouter>);
  await wait();
  expect(names()).toEqual(["First", "Shared plan", "Third"]);
}

describe("a Leave from a tile, answered after its session has ended", () => {
  it.each([["made", { ok: true }], ["refused", { ok: false, reason: "the server refused it" }]])(
    "%s: the tiles, the focus and the messages stay as they are",
    async (_how, answer) => {
      const left = deferred<unknown>();
      env.driver.leaveProject = () => left.promise;
      await openDashboard();
      let tile: HTMLElement = button("Shared plan");
      while (!within(tile).queryByRole("button", { name: "Leave project" })) tile = tile.parentElement!;
      fireEvent.click(within(tile).getByRole("button", { name: "Leave project" }));
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Leave project" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await wait();
      act(() => button("First").focus());
      endSession();
      await act(async () => left.resolve(answer));
      await wait();
      expect(names()).toEqual(["First", "Shared plan", "Third"]);
      expect(messages()).toEqual([]);
      expect(document.activeElement).toBe(button("First"));
    },
  );
});

/** The recovery card, with one project of the account that could not be loaded. */
async function openWithUnreadable() {
  await openDashboard();
  const unreadable: LoadError = {
    projectId: "cx", projectName: "Cloudy", type: "validation", source: "cloud", message: "Project data is invalid",
  };
  act(() => useProjectStore.setState({ loadErrors: [unreadable], loadError: true }));
}
const unreadable = () => useProjectStore.getState().loadErrors.map((e) => e.projectId);

describe("the recovery card's Export, answered after its session has ended", () => {
  it.each([["read", '{"id":"cx","name":"Cloudy"}'], ["not read", null]])("%s: no file and no message", async (_how, raw) => {
    const read = deferred<string | null>();
    env.driver.loadRawProjectDoc = () => read.promise;
    await openWithUnreadable();
    fireEvent.click(button("Export"));
    endSession();
    await act(async () => read.resolve(raw));
    await wait();
    expect(env.files).toEqual([]);
    expect(messages()).toEqual([]);
  });

  it("control: answered in its own session, the file is saved, or the message says why not", async () => {
    env.driver.loadRawProjectDoc = async () => '{"id":"cx","name":"Cloudy"}';
    await openWithUnreadable();
    fireEvent.click(button("Export"));
    await wait();
    expect(env.files).toHaveLength(1);
    env.driver.loadRawProjectDoc = async () => null;
    fireEvent.click(button("Export"));
    await wait();
    expect(messages()).toEqual(["Couldn't read the project data to export."]);
  });
});

describe("the recovery card's Delete, answered after its session has ended", () => {
  it.each(["made", "refused"])("%s: the card, the focus and the messages stay as they are", async (how) => {
    const gone = deferred<void>();
    const remove = vi.fn(() => gone.promise);
    env.driver.remove = remove;
    await openWithUnreadable();
    fireEvent.click(button("Delete"));
    await wait();
    expect(remove).toHaveBeenCalledWith("cx");
    act(() => button("First").focus());
    endSession();
    await act(async () => (how === "made" ? gone.resolve() : gone.reject({ code: "permission-denied" })));
    await wait();
    expect(unreadable()).toEqual(["cx"]);
    expect(messages()).toEqual([]);
    expect(document.activeElement).toBe(button("First"));
  });

  it("control: made in its own session, the card goes", async () => {
    env.driver.remove = async () => undefined;
    await openWithUnreadable();
    fireEvent.click(button("Delete"));
    await wait();
    expect(unreadable()).toEqual([]);
  });
});
