/**
 * requestAnimationFrame (RAF) micro-batcher.
 * Batches high-frequency real-time updates (e.g. flash-sale stock or price counters)
 * aligned with the display refresh rate to avoid layout thrashing and redundant re-renders.
 */
export class RafTickerBatcher<T> {
  private buffer: T[] = [];
  private rafHandle: number | null = null;
  private readonly maxBufferSize: number;
  private readonly flushCallback: (items: T[]) => void;

  constructor(flushCallback: (items: T[]) => void, maxBufferSize = 50) {
    this.flushCallback = flushCallback;
    this.maxBufferSize = maxBufferSize;
  }

  push(item: T): void {
    this.buffer.push(item);

    if (this.buffer.length >= this.maxBufferSize) {
      this.flush();
      return;
    }

    if (this.rafHandle === null) {
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        this.rafHandle = window.requestAnimationFrame(() => this.flush());
      } else {
        this.rafHandle = setTimeout(() => this.flush(), 16) as unknown as number;
      }
    }
  }

  flush(): void {
    if (this.rafHandle !== null) {
      if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(this.rafHandle);
      } else {
        clearTimeout(this.rafHandle);
      }
      this.rafHandle = null;
    }

    if (this.buffer.length > 0) {
      const items = [...this.buffer];
      this.buffer = [];
      this.flushCallback(items);
    }
  }

  destroy(): void {
    if (this.rafHandle !== null) {
      if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(this.rafHandle);
      } else {
        clearTimeout(this.rafHandle);
      }
      this.rafHandle = null;
    }
    this.buffer = [];
  }

  get pendingCount(): number {
    return this.buffer.length;
  }
}
