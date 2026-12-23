// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useState, useEffect, useRef, useCallback } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { getGeneratePairingCode } from "@infrastructure/firebase/firebase";
import { buildCopyPrompt } from "./copyPrompt";
import { AiActivityFeed, type AiFeedItem } from "./AiActivityFeed";
import type { AiSessionState } from "@ui/hooks/use-ai-connectivity";
import { focusConnectAiButton } from "@ui/hooks/use-connect-ai-nav";
import { useToday } from "@ui/hooks/use-today";
import { codeUsedSentence } from "./code-used-line";
import { CONNECT_AI_SETUP_URL } from "@app/ai-connectivity-constants";
import { ConfirmDialog } from "../ConfirmDialog";
import { NewTab } from "../NewTab";

/**
 * WI-111: what Disconnect does, said before it does it. Every clause was checked against what the
 * page and the AI hook were MEASURED doing (v0.76.10): this tab stops listening to the session — so
 * nothing the AI sends is applied here any more, whatever the server does — the session's project
 * snapshot is deleted and the server asked to end the session (a failure there is only logged), the
 * stored session id and consent are forgotten, so the next Connect AI starts a new session, and the
 * page clears the activity list. True with Read Mode on or off, and whether the AI has connected yet.
 * ⚠️ It says nothing about READING: with Read Mode off the AI never could, and a snapshot whose
 * delete fails can still be read until it expires.
 */
const DISCONNECT_QUESTION = "End this AI session?";
const DISCONNECT_CONSEQUENCES =
  "The AI will no longer be able to change this project, and the Recent AI activity list will be cleared. To use an AI again, press Connect AI to start a new session.";

/**
 * WI-170: each copy button has a width of its own (v0.94.0), wide enough for its longest label, so that "Copied",
 * which is narrower than either label, moves neither button. Whole static strings, for the Tailwind scanner. Each
 * label sets its own colour: the panel is portaled to `body`, which sets none, so a label that inherits is black, on
 * dark grey in the dark theme.
 */
const COPY_CODE_CLASS =
  "w-26 whitespace-nowrap px-3 py-1.5 text-sm rounded-md border border-gray-300 text-gray-900 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700";
const COPY_PROMPT_CLASS =
  "w-48 whitespace-nowrap px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40";

/**
 * Close (X) icon — the Share window's (ShareProjectModal), copied as it is. ⚠️ That file says to
 * extract a shared icon "if a third caller appears", and this is the third — but its two copies
 * already DIFFER (StorageLoginModal's is 16 px with no aria-hidden), so extracting one would change
 * another window's icon. Left for its own change.
 */
function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

interface ConnectAiPanelProps {
  open: boolean;
  onClose: () => void;
  sessionState: AiSessionState;
  onChangePermissions: (consentRead: boolean) => Promise<boolean>;
  onDisconnect: () => Promise<void>;
  feedItems: AiFeedItem[];
}

export function ConnectAiPanel({
  open,
  onClose,
  sessionState,
  onChangePermissions,
  onDisconnect,
  feedItems,
}: ConnectAiPanelProps) {
  const [code, setCode] = useState<string | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [copied, setCopied] = useState<"code" | "prompt" | null>(null);
  const [permError, setPermError] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  // WI-111: Disconnect asks first; the question's own Disconnect is what ends the session.
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sessionId = sessionState.sessionId;
  const today = useToday();
  const { codeUsed } = sessionState;

  const fetchCode = useCallback(async () => {
    const callable = getGeneratePairingCode();
    if (!callable || !sessionId) {
      setCodeError(true);
      return;
    }
    setCodeLoading(true);
    setCodeError(false);
    try {
      const { data } = await callable({ sessionId });
      setCode(data.code);
    } catch {
      setCodeError(true);
    } finally {
      setCodeLoading(false);
    }
  }, [sessionId]);

  // Fetch a fresh code when the panel opens with an active session.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional fetch on open
    if (open && sessionId) fetchCode();
  }, [open, sessionId, fetchCode]);

  // Auto-refresh every 10 min, suppressed while the AI is actively connected.
  useEffect(() => {
    if (!open || !sessionId || sessionState.aiConnected) return;
    refreshTimerRef.current = setInterval(fetchCode, 10 * 60 * 1000);
    return () => {
      if (refreshTimerRef.current) clearInterval(refreshTimerRef.current);
    };
  }, [open, sessionId, sessionState.aiConnected, fetchCode]);

  const copy = async (kind: "code" | "prompt") => {
    if (!code) return;
    const text = kind === "code" ? code : buildCopyPrompt(code);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // Clipboard blocked (permissions / insecure context) — user can select manually.
    }
  };

  const handleToggleRead = async () => {
    const ok = await onChangePermissions(!sessionState.consentRead);
    if (!ok) {
      setPermError(true);
      setTimeout(() => setPermError(false), 3000);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    await onDisconnect();
    setDisconnecting(false);
    onClose();
  };

  // Not after a failed fetch either: the last code is still held then, but it is no longer shown.
  const codeReady = !!code && !codeLoading && !codeError;
  const displayCode = code ? code.replace("-", " · ") : "";

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md z-50"
          // v0.94.0: however the panel closes, focus goes to Connect AI in the navigation row. The panel has no
          // trigger, so Radix by itself would put it nowhere.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusConnectAiButton();
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              AI session active
            </Dialog.Title>
            {/* WI-111: the Share window's close button. It closes the panel; the session stays. */}
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
              >
                <CloseIcon />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-4 text-sm">
            {/* v0.91.0: when this session replaced a stored session for another project, the one line
                saying so (earlierSessionNotice), first, because it changes what the user tells the AI. */}
            {sessionState.notice && (
              <p
                role="status"
                className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
              >
                {sessionState.notice}
              </p>
            )}
            <div>
              {/* WI-170: the buttons have this line to themselves, in every state, so a code of any
                  length, the placeholder and the error move neither of them. */}
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-gray-500 dark:text-gray-400 text-xs">Session code</p>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => copy("code")}
                    disabled={!codeReady}
                    className={COPY_CODE_CLASS}
                  >
                    {copied === "code" ? "Copied" : "Copy code"}
                  </button>
                  <button
                    onClick={() => copy("prompt")}
                    disabled={!codeReady}
                    className={COPY_PROMPT_CLASS}
                  >
                    {copied === "prompt" ? "Copied" : "Copy prompt for your AI"}
                  </button>
                </div>
              </div>
              {/* One height, a code's, for the error too: the panel is centred, so a shorter line
                  would move everything above it. */}
              <div className="flex h-7 items-center gap-2">
                {codeError ? (
                  <>
                    <span className="text-red-600 dark:text-red-400 text-xs">Couldn&rsquo;t generate a code.</span>
                    <button onClick={fetchCode} className="text-xs text-blue-600 hover:underline">Retry</button>
                  </>
                ) : (
                  <span className="font-mono text-lg tracking-wide whitespace-nowrap text-gray-900 dark:text-gray-100">
                    {codeReady ? displayCode : "••••• · ••••••••••"}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {codeLoading ? "Generating code…" : "Valid 15 min · refreshes automatically"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                First time with this AI? See the{" "}
                <NewTab
                  href={CONNECT_AI_SETUP_URL}
                  className="whitespace-nowrap text-blue-600 hover:underline dark:text-blue-400"
                >
                  Connect AI setup page
                </NewTab>
              </p>
            </div>

            <p className="text-gray-600 dark:text-gray-300">
              Paste this into your AI chatbot. It will ask what to build before doing anything.
            </p>

            <p className="text-xs text-amber-700 dark:text-amber-400">
              ⚠ Don&rsquo;t switch projects while the AI is building.
            </p>

            <div>
              <div className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${sessionState.aiConnected ? "bg-blue-500 animate-pulse" : "bg-gray-300 dark:bg-gray-600"}`} />
                <span className="text-gray-600 dark:text-gray-300">
                  {sessionState.aiConnected ? "AI connected" : "Waiting for AI…"}
                </span>
              </div>
              {/* v0.94.0: that the code was used, and when. The status element is always there, so a use is announced,
                  and as tall as the sentence's two lines, so its coming moves nothing: the panel is centred, and a
                  taller one would carry the copy buttons up. */}
              <div role="status" className="min-h-11 pt-1">
                {codeUsed && (
                  <p className="text-gray-600 dark:text-gray-300">{codeUsedSentence(codeUsed, today)}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
              <div className="text-xs text-gray-600 dark:text-gray-300">
                Permissions: <span className="font-medium">Write</span>
                {sessionState.consentRead && <span> · <span className="font-medium">Read</span></span>}
              </div>
              <button
                onClick={handleToggleRead}
                className="text-xs text-blue-600 hover:underline dark:text-blue-400"
              >
                {sessionState.consentRead ? "Turn off Read" : "Turn on Read"}
              </button>
            </div>
            {permError && <p className="text-xs text-red-600 dark:text-red-400">Couldn&rsquo;t update permissions. Try again.</p>}

            <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-1">Recent AI activity</p>
              <AiActivityFeed items={feedItems} />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setConfirmingDisconnect(true)}
                disabled={disconnecting}
                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 text-red-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-red-400 dark:hover:bg-gray-700"
              >
                {disconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
              {/* v0.94.0: Done closes the panel; the session stays. */}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-sm rounded-md border border-gray-300 text-gray-900 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
              >
                Done
              </button>
            </div>
          </div>
          <ConfirmDialog
            open={confirmingDisconnect}
            onOpenChange={setConfirmingDisconnect}
            title={DISCONNECT_QUESTION}
            description={DISCONNECT_CONSEQUENCES}
            confirmLabel="Disconnect"
            destructive
            onConfirm={() => {
              void handleDisconnect();
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
