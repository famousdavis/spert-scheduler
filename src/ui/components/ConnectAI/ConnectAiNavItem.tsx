// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { isFirebaseAvailable } from "@infrastructure/firebase/firebase";
import { registerConnectAiButton, useConnectAiNavStore } from "@ui/hooks/use-connect-ai-nav";

/** The live dot's size and its gap to "AI", in this one place. `.sf-tab` has no gap of its own. */
const DOT_BOX = "mr-1.5 h-1.5 w-1.5 rounded-full";
const DOT_ACTIVE = "bg-[var(--sf-accent)] animate-pulse";
const DOT_QUIET = "bg-[var(--sf-text-muted)]";

const NO_PROJECT = "Open a project to connect an AI assistant";

/**
 * Connect AI in the frame's navigation row, immediately left of Settings on every screen (v0.94.0; it was in the
 * project page's toolbar). Drawn as Settings is, by `.sf-tab` alone: the frame's rules are unlayered and win over
 * utilities. With no project open it stays in its place, unavailable, and its title says why.
 *
 * ⚠️ One `<button>` in every state, only its attributes and content changing, so keyboard focus is never lost.
 * `aria-disabled`, never `disabled`, which Tab would skip. Never `aria-current`: it opens a window, not a screen. No
 * `aria-label`: the name is the visible text (WCAG 2.5.3), and the title is its description. No element beside the
 * button: frame-check counts every direct child of the row's right group.
 */
export function ConnectAiNavItem() {
  const session = useConnectAiNavStore((s) => s.session);
  if (!isFirebaseAvailable) return null;
  const live = session?.sessionActive === true;
  const connectTitle = live ? "AI session active" : "Connect an AI assistant";
  return (
    <button
      type="button"
      ref={registerConnectAiButton}
      className="sf-tab"
      aria-disabled={session ? undefined : true}
      title={session ? connectTitle : NO_PROJECT}
      onClick={() => session?.press()}
    >
      {live && <span aria-hidden="true" className={`${DOT_BOX} ${session.aiConnected ? DOT_ACTIVE : DOT_QUIET}`} />}
      {live ? "AI" : "Connect AI"}
    </button>
  );
}
