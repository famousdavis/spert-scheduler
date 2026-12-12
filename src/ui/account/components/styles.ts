// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The account surfaces' shared classes (v0.93.0, ACCT26): Scheduler's own dialog look (`ConsentModal`'s and
 * `ConfirmDialog`'s), so no new colour is introduced. Whole static literals only (Tailwind 4's scanner, CLAUDE.md style
 * guide). Never on an element that carries an `sf-` frame class: the frame's stylesheet is unlayered and wins.
 */

/** The Account and upload dialogs: `z-50`, as every Scheduler dialog. */
export const OVERLAY = "fixed inset-0 bg-black/40 z-50";
export const PANEL =
  "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto z-50 space-y-4";
export const PANEL_WIDE =
  "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto z-50 space-y-4";
/** The Terms dialog opens over the Account dialog: one level up, as `ConfirmDialog` over a dialog. */
export const OVERLAY_OVER = "fixed inset-0 bg-black/40 z-[60]";
export const PANEL_OVER =
  "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-[calc(100%-2rem)] max-w-md z-[60] space-y-4";

export const TITLE = "text-lg font-semibold text-gray-900 dark:text-gray-100 focus:outline-none";
export const TEXT = "text-sm text-gray-700 dark:text-gray-300";
export const MUTED = "text-xs text-gray-500 dark:text-gray-400";
export const ERROR = "text-sm text-red-600 dark:text-red-400";
export const LINK =
  "text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline";
export const LINK_BUTTON =
  "text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline cursor-pointer";
export const CLOSE_X =
  "shrink-0 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 text-xl leading-none px-1";
export const BTN_PRIMARY =
  "px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed";
export const BTN_SECONDARY =
  "px-4 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed";
/** The two sign-in buttons: side by side, equal width, filled (§5). */
export const BTN_PROVIDER =
  "flex flex-1 basis-0 min-w-0 items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
/** A body that stands in for the page while it waits (the frame's loading state, FRAME §7). */
export const WAIT_BOX = "flex flex-col items-center justify-center gap-4 py-12 text-center";
