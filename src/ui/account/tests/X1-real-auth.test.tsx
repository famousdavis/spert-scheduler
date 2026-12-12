// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/*
 * X1: the REAL `firebase/auth` (no mock of the SDK; Forecaster's FX1-real-sdk precedent), every `fetch` stubbed to
 * fail as offline, so no service is contacted (asserted). Each case builds a fresh app and auth instance whose
 * persistence (an object of the SDK's internal shape) holds a SYNTHETIC user, so the SDK restores it with no sign-in
 * anywhere. Firestore is the fake.
 *
 * - The SDK's own order: the auth listener hears `null` BEFORE `signOut` resolves (ACCOUNT-CONTRACT §8 step 5) — the
 *   order every sign-out fake in this suite keeps (`wp4b/FAKES.md`).
 * - The session through the real SDK: a sign-out by choice after a restore leaves `local` byte-for-byte; at the SDK's
 *   `null` the page's memory is already reset and the target `local`; nothing after step 5 writes a store.
 *
 * Falsifier (run once; `wp4b/REPORT.md`): X1-F1 `signOut` before the reset (in `runSharedSteps`, `firebaseSignOut`
 * above `resetInMemory`) → "the session through the real SDK" red.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const R = vi.hoisted(() => {
  const fetches: string[] = [];
  globalThis.fetch = (async (input: unknown) => {
    fetches.push(String(input));
    throw new TypeError("offline (test)");
  }) as typeof fetch;
  return { auth: null as unknown, app: 0, store: new Map<string, unknown>(), fetches };
});

vi.mock("firebase/firestore", async () => (await import("./fakes/firestore")).fakeFirestore.module);
vi.mock("@infrastructure/firebase/firebase", async () => {
  const { firebaseModule } = await import("./fakes/firebase-module");
  return {
    ...firebaseModule,
    get auth() {
      return R.auth;
    },
    get db() {
      return firebaseModule.db;
    },
  };
});

import { initializeApp } from "firebase/app";
import { initializeAuth, onAuthStateChanged, signOut, type Auth } from "firebase/auth";
import { LocalStorageRepository } from "@infrastructure/persistence/local-storage-repository";
import { getStoreWriteTarget } from "@infrastructure/persistence/write-target";
import { useProjectStore } from "@ui/hooks/use-project-store";
import { AccountProvider } from "../AccountProvider";
import { HINT_KEY } from "../core/keys";
import { signOutByChoice } from "../session/controller";
import { useSessionStore } from "../session/session-store";
import { makeProject } from "./support";
import { fakeDriver, newPage, recordOnServer, registerFakeSync, settle } from "./session-support";

const API_KEY = "test-key";

/** A persistence of the SDK's internal shape: the SDK restores the synthetic user from it. */
class TestPersistence {
  static readonly type = "LOCAL";
  type = "LOCAL";
  async _isAvailable() {
    return true;
  }
  async _set(k: string, v: unknown) {
    R.store.set(k, v);
  }
  async _get(k: string) {
    return R.store.get(k) ?? null;
  }
  async _remove(k: string) {
    R.store.delete(k);
  }
  _addListener() {}
  _removeListener() {}
}

/** A fresh app and auth instance with a synthetic persisted user `uid-x1`. */
function freshAuth(): Auth {
  const name = `x1-${++R.app}`;
  const t = Date.now();
  R.store.clear();
  R.store.set(`firebase:authUser:${API_KEY}:${name}`, {
    uid: "uid-x1", email: "x1@example.test", emailVerified: true, displayName: "Synthetic X", isAnonymous: false,
    providerData: [{ providerId: "google.com", uid: "g-1", displayName: "Synthetic X", email: "x1@example.test", phoneNumber: null, photoURL: null }],
    stsTokenManager: { refreshToken: "r", accessToken: "a", expirationTime: t + 3600_000 },
    createdAt: String(t), lastLoginAt: String(t), apiKey: API_KEY, appName: name,
  });
  const app = initializeApp({ apiKey: API_KEY, projectId: "test-project", authDomain: "test.invalid" }, name);
  const auth = initializeAuth(app, { persistence: TestPersistence as never });
  R.auth = auth;
  return auth;
}

beforeEach(() => {
  R.fetches.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The request went to a Google APIs host: the URL's host IS googleapis.com or ends with ".googleapis.com". */
function isGoogleApisUrl(url: string): boolean {
  const host = new URL(url).hostname;
  return host === "googleapis.com" || host.endsWith(".googleapis.com");
}

describe("X1: the real firebase/auth", () => {
  it("the SDK's order: the listener hears null BEFORE signOut resolves", async () => {
    newPage({ status: "signedOut", listen: false });
    const auth = freshAuth();
    await auth.authStateReady();
    expect(auth.currentUser?.uid).toBe("uid-x1");
    const order: string[] = [];
    const unsub = onAuthStateChanged(auth, (u) => order.push(u ? `user:${u.uid}` : "null"));
    await settle(5);
    await signOut(auth).then(() => order.push("resolved"));
    unsub();
    expect(order).toEqual(["user:uid-x1", "null", "resolved"]);
    expect(R.fetches.every(isGoogleApisUrl)).toBe(true);
  });

  it("the session through the real SDK: memory reset and the target `local` at the SDK's null; `local` byte-for-byte", async () => {
    newPage({ status: "restoring", listen: false });
    const x = makeProject("Browser X", 1);
    new LocalStorageRepository("local").save(x);
    const before = JSON.stringify(Object.keys(localStorage).filter((k) => k.includes(":local")).map((k) => [k, localStorage.getItem(k)]));
    localStorage.setItem(HINT_KEY, "1");
    recordOnServer("uid-x1");
    const auth = freshAuth();
    const atNull: { projects: number; target: string }[] = [];
    onAuthStateChanged(auth, (u) => {
      if (u === null) atNull.push({ projects: useProjectStore.getState().projects.length, target: getStoreWriteTarget() });
    });
    render(<AccountProvider>{null}</AccountProvider>);
    await act(() => settle());
    expect(useSessionStore.getState().status).toBe("signedIn");
    registerFakeSync(fakeDriver());
    useProjectStore.getState().setProjects([makeProject("Account plan", 1, "uid-x1")]);

    await act(async () => {
      await signOutByChoice();
    });
    await act(() => settle());
    expect(atNull).toEqual([{ projects: 0, target: "local" }]);
    expect(useSessionStore.getState().status).toBe("signedOut");
    expect(auth.currentUser).toBeNull();
    const after = JSON.stringify(Object.keys(localStorage).filter((k) => k.includes(":local")).map((k) => [k, localStorage.getItem(k)]));
    expect(after).toBe(before);
    expect(useProjectStore.getState().projects.map((p) => p.name)).toEqual(["Browser X"]);
    // No service was contacted: every request the SDK made went to the stub, which refused it.
    expect(R.fetches.every(isGoogleApisUrl)).toBe(true);
  });
});
