import { isPlatformBrowser } from '@angular/common';
import { Injectable, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

export interface CrossTabMessage {
  type: 'AUTH_LOGOUT' | 'CART_UPDATED' | 'FLASH_SALE_TICK' | 'TAB_CONFLICT';
  tabId?: string;
  payload?: Record<string, unknown>;
}

/**
 * Synchronizes auth/cart/realtime events across browser tabs using BroadcastChannel,
 * with SSR safety and optional Web Locks leader election for WebSocket connections.
 */
@Injectable({ providedIn: 'root' })
export class CrossTabSyncService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private channel: BroadcastChannel | null = null;
  private readonly messages$ = new Subject<CrossTabMessage>();
  private readonly myTabId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);

  readonly messages = this.messages$.asObservable();
  readonly isLeader = signal<boolean>(false);
  private releaseLeaderLock: (() => void) | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId) && typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel('pc_retail_cross_tab_sync');
        this.channel.onmessage = (event: MessageEvent<CrossTabMessage>) => {
          if (!event?.data?.type || event.data.tabId === this.myTabId) {
            return;
          }
          this.messages$.next(event.data);
        };
      } catch {
        // BroadcastChannel unavailable in restricted iframes
      }
    }
  }

  broadcast(msg: CrossTabMessage): void {
    if (!this.channel) {
      return;
    }
    try {
      this.channel.postMessage({ ...msg, tabId: msg.tabId ?? this.myTabId });
    } catch {
      // Ignore postMessage failures in closed/restricted channels
    }
  }

  /** Elects a single leader tab so only one tab holds the primary WebSocket connection. */
  electLeader(lockName = 'pc_retail_ws_leader'): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.locks) {
      this.isLeader.set(true);
      return;
    }
    if (this.releaseLeaderLock) {
      return;
    }

    void navigator.locks.request(lockName, { mode: 'exclusive' }, () => {
      this.isLeader.set(true);
      return new Promise<void>((resolve) => {
        this.releaseLeaderLock = () => {
          this.isLeader.set(false);
          resolve();
        };
      });
    });
  }

  destroy(): void {
    this.releaseLeaderLock?.();
    this.releaseLeaderLock = null;
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }

  ngOnDestroy(): void {
    this.destroy();
    this.messages$.complete();
  }
}
