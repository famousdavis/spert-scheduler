// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * v0.91.5 (A-01): the Leave confirmation's sentence. It used to end "The owner can invite you again later.", which
 * describes an invitation, but an owner can add an existing user directly, without asking them. The sentence is now
 * the six other SPERT® Suite apps' Leave wording, with the project's name.
 *
 * Rendered through the real `SharingSection` as a signed-in, cloud-mode member who is NOT the owner, the only person
 * the Leave button is offered to. The sentence is read as the dialog's accessible description, which is what a
 * screen reader announces with it.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const env = vi.hoisted(() => ({
  user: { uid: "member-uid" } as { uid: string } | null,
  projects: [] as Array<{ id: string; name: string; owner: string | null }>,
  removeProjectLocally: (() => {}) as (id: string) => void,
  navigate: (() => {}) as (to: string) => void,
  driver: null as null | Record<string, unknown>,
}));

vi.mock("@ui/providers/AuthProvider", () => ({ useAuth: () => ({ user: env.user }) }));
vi.mock("@ui/providers/StorageProvider", () => ({ useStorage: () => ({ mode: "cloud" }) }));
vi.mock("@ui/hooks/use-project-store", () => {
  const state = () => ({ projects: env.projects, removeProjectLocally: env.removeProjectLocally });
  const useProjectStore = (selector: (s: ReturnType<typeof state>) => unknown) => selector(state());
  useProjectStore.getState = state;
  return { useProjectStore };
});
vi.mock("@ui/hooks/use-cloud-sync", () => ({ getCloudSyncDriver: () => env.driver }));
vi.mock("@infrastructure/firebase/firestore-sharing", () => ({
  getProjectMembers: async () => [],
  updateMemberRole: vi.fn(),
}));
vi.mock("@infrastructure/firebase/firebase", () => ({ getSendInvitationEmail: () => null }));
vi.mock("react-router-dom", () => ({ useNavigate: () => env.navigate }));

import { SharingSection } from "./SharingSection";
import { useNotificationStore } from "@ui/hooks/use-notification-store";

const PROJECT_ID = "p1";

beforeEach(() => {
  env.user = { uid: "member-uid" };
  env.projects = [{ id: PROJECT_ID, name: "Cloud ERP Rollout", owner: "owner-uid" }];
  env.removeProjectLocally = vi.fn();
  env.navigate = vi.fn();
  env.driver = {
    listPendingInvites: async () => [],
    leaveProject: vi.fn().mockResolvedValue({ ok: true }),
    cancelPendingSave: vi.fn(),
  };
  useNotificationStore.setState({ notifications: [] });
});

const messages = () => useNotificationStore.getState().notifications.map((n) => n.message);

async function confirmLeave() {
  const dialog = openLeave();
  fireEvent.click(within(dialog).getByRole("button", { name: "Leave project" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
afterEach(cleanup);

function openLeave() {
  render(<SharingSection projectId={PROJECT_ID} embedded />);
  fireEvent.click(screen.getByRole("button", { name: "Leave project" }));
  return screen.getByRole("dialog", { name: "Leave this project?" });
}

describe("the Leave confirmation (v0.91.5, A-01)", () => {
  it("says the owner can add you back without asking, and names the project in curly quotes", () => {
    expect(openLeave()).toHaveAccessibleDescription(
      "You will no longer see “Cloud ERP Rollout” or be able to open it. Its owner can add you back at any time, without asking you.",
    );
  });

  it("its button is the six apps' “Leave project” (v0.92.1)", () => {
    expect(within(openLeave()).getByRole("button", { name: "Leave project" })).toBeTruthy();
  });

  it("success (v0.92.1): the one Leave flow — the write, the project off the list, “You left”, then the Dashboard", async () => {
    await confirmLeave();
    expect(env.driver!.leaveProject).toHaveBeenCalledWith(PROJECT_ID);
    expect(env.removeProjectLocally).toHaveBeenCalledWith(PROJECT_ID);
    expect(messages()).toEqual(["You left “Cloud ERP Rollout”."]);
    expect(env.navigate).toHaveBeenCalledWith("/projects");
  });

  it("a refusal (v0.92.1) shows the suite's reason in the section, never SDK text, and stays on the page", async () => {
    (env.driver!.leaveProject as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, reason: "you are no longer a member of it" });
    await confirmLeave();
    expect(
      await screen.findByText("You couldn’t leave “Cloud ERP Rollout”: you are no longer a member of it. Nothing was changed."),
    ).toBeTruthy();
    expect(env.removeProjectLocally).not.toHaveBeenCalled();
    expect(env.navigate).not.toHaveBeenCalled();
  });

  it("with no cloud driver it is refused (v0.92.1), never removed as if it had left", async () => {
    // The section renders before the driver is read; it goes away just before the Leave.
    const dialog = openLeave();
    env.driver = null;
    fireEvent.click(within(dialog).getByRole("button", { name: "Leave project" }));
    expect(
      await screen.findByText("You couldn’t leave “Cloud ERP Rollout”: something went wrong. Nothing was changed."),
    ).toBeTruthy();
    expect(env.removeProjectLocally).not.toHaveBeenCalled();
    expect(env.navigate).not.toHaveBeenCalled();
  });

  it("is not offered to the owner (the premise: the member above is not the owner)", () => {
    env.user = { uid: "owner-uid" };
    render(<SharingSection projectId={PROJECT_ID} embedded />);
    expect(screen.queryByRole("button", { name: "Leave project" })).toBeNull();
  });
});
