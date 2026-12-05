// Copyright (C) 2026 William W. Davis, MSPM, PMP. All rights reserved.
// Licensed under the GNU General Public License v3.0.
// See LICENSE file in the project root for full license text.

/**
 * Lightweight typed event bus for decoupling the Zustand store from cloud sync.
 *
 * The store emits events after local persistence; the cloud sync hook
 * subscribes and handles async Firestore writes. When no listeners are
 * registered (local-only mode), emits are no-ops.
 */

export type SyncEventType = "save" | "create" | "delete" | "left";

export interface SyncEvent {
  type: SyncEventType;
  projectId: string;
}

type SyncEventHandler = (event: SyncEvent) => void;

class SyncBus {
  private handlers: SyncEventHandler[] = [];

  subscribe(handler: SyncEventHandler): () => void {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    };
  }

  private emit(event: SyncEvent): void {
    for (const handler of this.handlers) {
      handler(event);
    }
  }

  emitSave(projectId: string): void {
    this.emit({ type: "save", projectId });
  }

  emitCreate(projectId: string): void {
    this.emit({ type: "create", projectId });
  }

  emitDelete(projectId: string): void {
    this.emit({ type: "delete", projectId });
  }

  /**
   * v0.91.6 (A-01): the signed-in user LEFT this shared project. The project is already off the list
   * (`removeProjectLocally`); this stops its live listener, which would otherwise report the user's own
   * loss of access as "A project was removed because you no longer have access." Nothing is written.
   */
  emitLeft(projectId: string): void {
    this.emit({ type: "left", projectId });
  }
}

export const cloudSyncBus = new SyncBus();
