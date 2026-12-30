// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Sharing section and the account session. What it shows belongs to one person's session: it starts afresh when the
 * person changes, wherever it stays on screen (the Dashboard's Share window), and a Leave that its session did not
 * live to see answered goes nowhere and says nothing. The rules undone one at a time are in
 * `scripts/falsify-spec-session-ended.mjs`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const env = vi.hoisted(() => ({
  user: { uid: "ann" } as { uid: string } | null,
  projects: [] as Array<{ id: string; name: string; owner: string | null }>,
  removed: [] as string[],
  went: [] as string[],
  driver: {} as Record<string, unknown>,
  members: (() => Promise.resolve([])) as () => Promise<{ uid: string; role: string; email: string }[]>,
  changeRole: (() => Promise.resolve({ success: true })) as () => Promise<{ success: boolean; error?: string }>,
}));

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: env.user }) }));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: env.user ? "cloud" : "local" }) }));
vi.mock("@ui/hooks/use-project-store", () => {
  const state = () => ({ projects: env.projects, removeProjectLocally: (id: string) => env.removed.push(id) });
  const useProjectStore = (selector: (s: ReturnType<typeof state>) => unknown) => selector(state());
  useProjectStore.getState = state;
  return { useProjectStore };
});
vi.mock("@ui/hooks/use-cloud-sync", () => ({ getCloudSyncDriver: () => env.driver }));
vi.mock("@infrastructure/firebase/firestore-sharing", () => ({
  getProjectMembers: () => env.members(),
  updateMemberRole: () => env.changeRole(),
}));
vi.mock("@infrastructure/firebase/firebase", () => ({ getSendInvitationEmail: () => null }));
vi.mock("react-router-dom", () => ({ useNavigate: () => (to: string) => env.went.push(to) }));

import { endSession } from "@ui/account/session/session-end";
import { useNotificationStore } from "@ui/hooks/use-notification-store";
import { SharingSection } from "./SharingSection";

const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);
/** A member without a display name shows the address as the name too. */
const shown = (text: string) => screen.queryAllByText(text).length > 0;
const REFUSED = "Missing or insufficient permissions.";
const flush = () => act(async () => {
  await new Promise((r) => setTimeout(r, 0));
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

const MEMBERS = [
  { uid: "ann", role: "owner", email: "ann@example.test" },
  { uid: "cat", role: "editor", email: "cat@example.test" },
];

beforeEach(() => {
  env.user = { uid: "ann" };
  env.projects = [{ id: "p1", name: "Shared plan", owner: "ann" }];
  env.removed = [];
  env.went = [];
  env.driver = { listPendingInvites: async () => [], cancelPendingSave: () => {} };
  env.members = async () => MEMBERS;
  useNotificationStore.setState({ notifications: [] });
});
afterEach(cleanup);

/** The section on screen, and a way to give it a new `user` (or null) where it stands. */
async function open() {
  const view = render(<SharingSection projectId="p1" embedded />);
  await flush();
  return async (uid: string | null) => {
    endSession();
    env.user = uid === null ? null : { uid };
    view.rerender(<SharingSection projectId="p1" embedded />);
    await flush();
  };
}

describe("an answer that comes after its session has ended", () => {
  it("removing a person, refused: no error is shown", async () => {
    const answer = deferred<void>();
    env.driver.removeCollaborator = () => answer.promise;
    const show = await open();
    fireEvent.click(screen.getByRole("button", { name: "Remove cat@example.test" }));
    await show(null);
    await show("bob");
    await act(async () => answer.reject(new Error(REFUSED)));
    await flush();
    expect(screen.queryByText(REFUSED)).toBeNull();
    expect(shown("cat@example.test")).toBe(true); // the premise: the section is on screen
  });

  it("changing a role, refused: no error is shown", async () => {
    const answer = deferred<{ success: boolean; error?: string }>();
    env.changeRole = () => answer.promise;
    const show = await open();
    fireEvent.change(screen.getByRole("combobox", { name: "Role for cat@example.test" }), { target: { value: "viewer" } });
    await show("bob");
    await act(async () => answer.resolve({ success: false, error: REFUSED }));
    await flush();
    expect(screen.queryByText(REFUSED)).toBeNull();
  });

  it.each(["a success", "a refusal"])("the list of members, %s: the list on screen stays", async (how) => {
    const answer = deferred<typeof MEMBERS>();
    env.members = () => answer.promise;
    const show = await open();
    env.members = async () => [{ uid: "bob", role: "editor", email: "bob@example.test" }];
    await show("bob");
    await act(async () => (how === "a success" ? answer.resolve(MEMBERS) : answer.reject(new Error(REFUSED))));
    await flush();
    expect(shown("bob@example.test")).toBe(true);
    expect(shown("cat@example.test")).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("control: refused in its own session, the error is shown", async () => {
    env.driver.removeCollaborator = () => Promise.reject(new Error(REFUSED));
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Remove cat@example.test" }));
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
  });
});

describe("a Leave from the Sharing section, answered after its session has ended", () => {
  it.each([["made", { ok: true }], ["refused", { ok: false, reason: "the server refused it" }]])(
    "%s: the page stays where it is, and nothing is said",
    async (_how, answer) => {
      env.projects = [{ id: "p1", name: "Shared plan", owner: "cat" }];
      const left = deferred<unknown>();
      env.driver.leaveProject = () => left.promise;
      await open();
      fireEvent.click(screen.getByRole("button", { name: "Leave project" }));
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Leave project" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      endSession(); // the section is still on screen, as it is until the page goes
      await act(async () => left.resolve(answer));
      await flush();
      expect(env.went).toEqual([]);
      expect(env.removed).toEqual([]);
      expect(messages()).toEqual([]);
      expect(screen.queryByText(/couldn’t leave/)).toBeNull();
    },
  );
});
