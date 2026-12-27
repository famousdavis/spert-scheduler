// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

import { useState, useId } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AI_PRIVACY_URL } from "@app/ai-connectivity-constants";
import { TOS_URL } from "@app/legal-constants";
import { NewTab } from "@ui/components/NewTab";
import { CONSENT_WORDS } from "./consent-words";

interface ConnectAiConsentModalProps {
  open: boolean;
  onClose: () => void;
  /** Calls startSession; resolves true on success. Parent opens the panel. */
  onConnect: (consentRead: boolean) => Promise<boolean>;
  /** AI-7 (v0.79.x audit): the project the consent is for, named in the text. */
  projectName: string;
}

export function ConnectAiConsentModal({
  open,
  onClose,
  onConnect,
  projectName,
}: ConnectAiConsentModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md z-50">
          <ConsentForm onConnect={onConnect} projectName={projectName} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * The window's body. WI-150 release C (owner, R650 ruling 9): consent is affirmative, so NEITHER box
 * is ticked for the user — Write Mode is required, so Connect waits until it is ticked. The body
 * mounts each time the window opens (Radix renders the content only while open), so a box ticked
 * before a Cancel is not ticked again for the user the next time. The words are `CONSENT_WORDS`.
 */
function ConsentForm({ onConnect, projectName }: Pick<ConnectAiConsentModalProps, "onConnect" | "projectName">) {
  const [consentWrite, setConsentWrite] = useState(false);
  const [consentRead, setConsentRead] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const baseId = useId();
  const writeId = `${baseId}-write`;
  const readId = `${baseId}-read`;

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    const ok = await onConnect(consentRead);
    setConnecting(false);
    if (!ok) {
      setError("Could not start the AI session. Check your connection and try again.");
    }
  };

  return (
    <>
      <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
        {CONSENT_WORDS.title}
      </Dialog.Title>
      <Dialog.Description className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {CONSENT_WORDS.introBeforeName}{" "}
        <span className="font-medium text-gray-900 dark:text-gray-100">{projectName}</span>
        {CONSENT_WORDS.introAfterName}
      </Dialog.Description>

      <div className="mt-4 space-y-3 text-sm text-gray-700 dark:text-gray-300">
        <label htmlFor={writeId} className="flex items-start gap-3">
          <input
            id={writeId}
            name="aiConsentWrite"
            type="checkbox"
            checked={consentWrite}
            autoComplete="off"
            onChange={(e) => setConsentWrite(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600"
          />
          <span>
            <span className="font-medium text-gray-900 dark:text-gray-100">{CONSENT_WORDS.write.label}</span>{" "}
            {CONSENT_WORDS.write.note}
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              {CONSENT_WORDS.write.detail}
            </span>
          </span>
        </label>
        <label htmlFor={readId} className="flex items-start gap-3">
          <input
            id={readId}
            name="aiConsentRead"
            type="checkbox"
            checked={consentRead}
            autoComplete="off"
            onChange={(e) => setConsentRead(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600"
          />
          <span>
            <span className="font-medium text-gray-900 dark:text-gray-100">{CONSENT_WORDS.read.label}</span>{" "}
            {CONSENT_WORDS.read.note}
            <span className="block text-xs text-gray-500 dark:text-gray-400">
              {CONSENT_WORDS.read.detail}
            </span>
          </span>
        </label>
      </div>

      {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}

      <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">
        {CONSENT_WORDS.terms.beforeLink}{" "}
        <NewTab href={TOS_URL} className="whitespace-nowrap text-blue-600 underline dark:text-blue-400">
          {CONSENT_WORDS.terms.link}
        </NewTab>
        {CONSENT_WORDS.terms.afterLink}
      </p>

      <div className="mt-6 flex items-center justify-between">
        <a
          href={AI_PRIVACY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-600 hover:underline dark:text-blue-400"
        >
          AI privacy notice
        </a>
        <div className="flex gap-2">
          <Dialog.Close asChild>
            <button
              type="button"
              className="px-3 py-1.5 text-sm rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
          </Dialog.Close>
          <button
            type="button"
            onClick={handleConnect}
            disabled={connecting || !consentWrite}
            className="px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {connecting ? "Connecting…" : "Connect"}
          </button>
        </div>
      </div>
    </>
  );
}
