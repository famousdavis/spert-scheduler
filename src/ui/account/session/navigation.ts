// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useEffect } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";

/**
 * The collection screen (ACCOUNT-CONTRACT §6.2 step 3, §8 step 6; design 1d §3.7 row 12, ruling 31): `/projects`. The
 * session's steps run outside React, so the frame registers how to get there (`useAccountNavigation`, mounted once
 * inside the router). One slot. And the chip, where focus goes after a sign-out by choice (§8.1): the frame's
 * `data-sf="chip"` button.
 */

export const COLLECTION_PATH = "/projects";

let navigate: ((path: string) => void) | null = null;
/** The router's current path, kept by the frame (`useAccountNavigation`); null while no frame is mounted. */
let currentPath: string | null = null;

export function setCollectionNavigator(fn: ((path: string) => void) | null): void {
  navigate = fn;
}

/** Goes to the collection screen (`replace`: a sign-out is not a step back to the item). */
export function goToCollection(): void {
  try {
    navigate?.(COLLECTION_PATH);
  } catch (e) {
    console.error("[account] going to the collection screen failed:", e instanceof Error ? e.message : "unknown");
  }
}

/** The project id the URL names (`/project/:id`), or null: on another page, or while no frame is mounted. */
export function urlProjectId(): string | null {
  if (currentPath === null) return null;
  return matchPath("/project/:id", currentPath)?.params.id ?? null;
}

/**
 * Registers the router's navigation for the session's steps, and keeps the router's current path for them
 * (`urlProjectId`). Call once, inside the router (the frame does).
 */
export function useAccountNavigation(): void {
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    setCollectionNavigator((path) => nav(path, { replace: true }));
    return () => setCollectionNavigator(null);
  }, [nav]);
  useEffect(() => {
    currentPath = pathname;
    return () => {
      currentPath = null;
    };
  }, [pathname]);
}

/** §8.1: focus goes to the chip. */
export function focusChip(): void {
  if (typeof document === "undefined") return;
  const chip = document.querySelector<HTMLElement>('[data-sf="chip"]');
  chip?.focus();
}
