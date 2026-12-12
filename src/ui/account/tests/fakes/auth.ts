// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * A `firebase/auth` fake for the session tests (v0.93.0, ACCT26 WP4b), in the order the real SDK keeps
 * (`wp4b/FAKES.md`; measured by `X1-real-auth.test.tsx` against `@firebase/auth` 1.13.1):
 *
 * - **`signOut` notifies the listeners with `null` BEFORE its promise resolves** (ACCOUNT-CONTRACT §8 step 5; the SDK's
 *   `_updateCurrentUser` sets the user, notifies through its observer a microtask later, then settles). It notifies only
 *   when a user was signed in. The listeners' own promises are not awaited, as the SDK does not await them.
 * - **`signInWithPopup` notifies the listeners with the user, then resolves** with `{ user }` while the listeners'
 *   handling may still run (FC's G1). A configured failure rejects with `{ code }` and notifies nothing.
 * - **`report(user)`** is what the SDK does on its own: the restore's first report, another tab's sign-out (`null`), a
 *   revoked token. It notifies only on a change, as `onAuthStateChanged` does, except the FIRST report of a page,
 *   which is always delivered.
 * - **`auth.authStateReady()`** resolves when `ready()` is called (or at once with `ctl.readyAtOnce`).
 *
 * Every call is logged in `log`, so a test can read the order.
 */

export interface FakeUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: { providerId: string }[];
}

export function fakeUser(uid: string, name = uid): FakeUser {
  return {
    uid, email: `${uid}@example.test`, displayName: name, photoURL: null, emailVerified: true,
    providerData: [{ providerId: "google.com" }],
  };
}

type Listener = (u: FakeUser | null) => unknown;

export function createAuthFake() {
  const listeners = new Set<Listener>();
  const log: string[] = [];
  const ctl = {
    /** The user the next popup signs in, or an error code it fails with. */
    popup: null as FakeUser | null,
    popupError: null as string | null,
    readyAtOnce: true,
  };
  let reported = false;
  let resolveReady: () => void = () => {};
  let readyPromise = new Promise<void>((r) => {
    resolveReady = r;
  });
  const providers: { providerId: string; params: Record<string, string> }[] = [];

  const auth = {
    currentUser: null as FakeUser | null,
    authStateReady: (): Promise<void> => (ctl.readyAtOnce ? Promise.resolve() : readyPromise),
  };

  function notify(u: FakeUser | null): void {
    reported = true;
    log.push(`notify:${u?.uid ?? "null"}`);
    for (const l of [...listeners]) void l(u);
  }

  class GoogleAuthProvider {
    providerId = "google.com";
    params: Record<string, string> = {};
    constructor() {
      providers.push(this);
    }
    setCustomParameters(p: Record<string, string>) {
      this.params = { ...p };
      return this;
    }
  }

  class OAuthProvider {
    params: Record<string, string> = {};
    constructor(public providerId: string) {
      providers.push(this);
    }
    setCustomParameters(p: Record<string, string>) {
      this.params = { ...p };
      return this;
    }
  }

  const module = {
    onAuthStateChanged: (_a: unknown, l: Listener) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    signOut: async (_a: unknown): Promise<void> => {
      log.push("signOut:called");
      const had = auth.currentUser !== null;
      auth.currentUser = null;
      await Promise.resolve();
      if (had) notify(null);
      await Promise.resolve();
      log.push("signOut:resolved");
    },
    signInWithPopup: async (_a: unknown, provider: { providerId: string }): Promise<{ user: FakeUser }> => {
      log.push(`popup:${provider.providerId}`);
      await Promise.resolve();
      if (ctl.popupError !== null || ctl.popup === null) {
        throw Object.assign(new Error("popup failed (fake)"), { code: ctl.popupError ?? "auth/popup-closed-by-user" });
      }
      const user = ctl.popup;
      auth.currentUser = user;
      notify(user);
      return { user };
    },
    GoogleAuthProvider,
    OAuthProvider,
  };

  return {
    module,
    auth,
    ctl,
    log,
    providers,
    listenerCount: () => listeners.size,
    /** The SDK reporting on its own (the restore, another tab, a revoked token). */
    report(u: FakeUser | null): void {
      const changed = (auth.currentUser?.uid ?? null) !== (u?.uid ?? null);
      auth.currentUser = u;
      if (changed || !reported) notify(u);
    },
    /** `authStateReady()` resolves. */
    ready(): void {
      resolveReady();
    },
    reset(): void {
      listeners.clear();
      log.length = 0;
      providers.length = 0;
      auth.currentUser = null;
      reported = false;
      Object.assign(ctl, { popup: null, popupError: null, readyAtOnce: true });
      readyPromise = new Promise<void>((r) => {
        resolveReady = r;
      });
    },
  };
}

export type AuthFake = ReturnType<typeof createAuthFake>;

/** The one fake every session test file shares through `vi.mock("firebase/auth", …)`. */
export const fakeAuth = createAuthFake();
