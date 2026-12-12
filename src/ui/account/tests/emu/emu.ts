// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * The Firestore EMULATOR harness for `*.emu.test.ts` (v0.93.0, ACCT26 WP7; precedent: SPERT Forecaster's
 * `src/features/account/tests/emu/emu.ts`, `ecc48a6`). A real `firebase/firestore` client per synthetic user, signed in
 * by the emulator's mock token (`connectFirestoreEmulator(…, { mockUserToken })`): no Auth emulator, no Google service,
 * synthetic data only.
 *
 * These files run ONLY under `vitest.emu.config.ts` (node environment, no jsdom setup); `vitest.config.ts` excludes
 * them, so `npm test` and the ship gate never collect them. They also skip unless `SCH_EMULATOR_PORT` names the
 * emulator's port. To run (the emulator on 127.0.0.1:9608):
 *
 *   SCH_EMULATOR_PORT=9608 npx vitest run --config vitest.emu.config.ts
 *
 * The rules: each file PUTs this repository's `firestore.rules` mirror, as it reads on disk at that moment, into its own
 * project id (`useMirrorRules`), so a rule falsifier is an edit of the mirror and a re-run.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  terminate,
  type Firestore,
} from "firebase/firestore";

export const EMULATOR_PORT = Number(process.env.SCH_EMULATOR_PORT ?? "0");
const HOST = "127.0.0.1";
const BASE = `http://${HOST}:${EMULATOR_PORT}`;

/** This repository's rules mirror (`firestore.rules` at the root). */
export const MIRROR_PATH = fileURLToPath(new URL("../../../../../firestore.rules", import.meta.url));

let projectId = "demo-acct-sch4-wp7";

/** A test file's own project id on the one emulator, so files never clear or read each other's documents. */
export function setEmulatorProject(suffix: string): string {
  projectId = `demo-acct-sch4-wp7-${suffix}`;
  return projectId;
}

/** Loads the mirror's current text as this project's rules (the emulator's own endpoint, as rules-unit-testing uses). */
export async function useMirrorRules(): Promise<string> {
  const content = readFileSync(MIRROR_PATH, "utf8");
  const r = await fetch(`${BASE}/emulator/v1/projects/${projectId}:securityRules`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content }] } }),
  });
  if (!r.ok) throw new Error(`loading the rules failed: ${r.status} ${await r.text()}`);
  return content;
}

/** Deletes every document of this project in the emulator. */
export async function clearEmulator(): Promise<void> {
  const r = await fetch(`${BASE}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: "DELETE" });
  if (!r.ok) throw new Error(`clearing the emulator failed: ${r.status}`);
}

interface Client {
  app: FirebaseApp;
  db: Firestore;
}

const clients = new Map<string, Client>();
let current: Client | null = null;
let n = 0;

/** The signed-in synthetic user: every Firestore call the code under test makes from now on goes out as `uid`. */
export function asUser(uid: string): Firestore {
  let c = clients.get(`${projectId}/${uid}`);
  if (!c) {
    const app = initializeApp({ projectId, apiKey: "fake-emulator-key" }, `emu-${uid}-${n++}`);
    const db = initializeFirestore(app, { localCache: memoryLocalCache() });
    connectFirestoreEmulator(db, HOST, EMULATOR_PORT, { mockUserToken: { sub: uid, user_id: uid } });
    c = { app, db };
    clients.set(`${projectId}/${uid}`, c);
  }
  current = c;
  return c.db;
}

/** Ends every client this file opened. */
export async function endClients(): Promise<void> {
  for (const c of clients.values()) {
    await terminate(c.db);
    await deleteApp(c.app);
  }
  clients.clear();
  current = null;
}

/**
 * The `@infrastructure/firebase/firebase` module the code under test sees: `db` is read through a getter at each use,
 * as the real module's live binding is, and answers the current synthetic user's client.
 */
export const firebaseModule = {
  get db(): Firestore | null {
    return current?.db ?? null;
  },
  requireDb(): Firestore {
    if (!current) throw new Error("Firestore not initialized");
    return current.db;
  },
  replaceFirestore: async (): Promise<void> => undefined,
  auth: null,
  isFirebaseAvailable: true,
  getSendInvitationEmail: () => null,
  getClaimPendingInvitations: () => null,
  getRevokeInvite: () => null,
  getResendInvite: () => null,
  getTeardownAiSession: () => null,
  getGeneratePairingCode: () => null,
};

// ── The REST API, rules bypassed (the emulator's owner token): what another release or person left ─────────────────

type RestValue =
  | { nullValue: null }
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { arrayValue: { values?: RestValue[] } }
  | { mapValue: { fields?: Record<string, RestValue> } };

function encode(v: unknown): RestValue {
  if (v === null) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  const fields: Record<string, RestValue> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (x !== undefined) fields[k] = encode(x);
  return { mapValue: { fields } };
}

function decode(v: RestValue): unknown {
  if ("nullValue" in v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(decode);
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v.mapValue.fields ?? {})) out[k] = decode(x);
  return out;
}

const docUrl = (path: string) => `${BASE}/v1/projects/${projectId}/databases/(default)/documents/${path}`;

/** Writes a whole document with the rules bypassed. */
export async function rawSet(path: string, data: Record<string, unknown>): Promise<void> {
  const fields = (encode(data) as { mapValue: { fields?: Record<string, RestValue> } }).mapValue.fields ?? {};
  const r = await fetch(docUrl(path), {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  if (!r.ok) throw new Error(`rawSet ${path}: ${r.status} ${await r.text()}`);
}

/** Reads a document with the rules bypassed; null when it does not exist. */
export async function rawGet(path: string): Promise<Record<string, unknown> | null> {
  const r = await fetch(docUrl(path), { headers: { Authorization: "Bearer owner" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`rawGet ${path}: ${r.status} ${await r.text()}`);
  const j = (await r.json()) as { fields?: Record<string, RestValue> };
  return decode({ mapValue: { fields: j.fields ?? {} } }) as Record<string, unknown>;
}

/** A `Storage` for the node environment (the browser's `localStorage`). */
export class MemStorage implements Storage {
  private readonly m = new Map<string, string>();
  get length(): number {
    return this.m.size;
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  clear(): void {
    this.m.clear();
  }
}

/** The error code a refused call rejects with (`permission-denied`), or "accepted". */
export async function outcome(write: Promise<unknown>): Promise<string> {
  try {
    await write;
    return "accepted";
  } catch (e) {
    return String((e as { code?: unknown }).code ?? e);
  }
}
