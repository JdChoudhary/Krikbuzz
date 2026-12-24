import { setTimeout as delay } from "node:timers/promises";

// Only distinct reads consume capacity. All fans awaiting the same page share it.
export class Busy extends Error {}

export class ReadBudget {
  private active = 0;
  private readonly waiting: Array<() => void> = [];
  private started: number[] = [];

  constructor(
    private readonly perSecond: number,
    private readonly concurrency = 4,
    private readonly maxWaiting = 128,
  ) {}

  async run<T>(read: () => Promise<T>): Promise<T> {
    if (this.active < this.concurrency) {
      this.active++;
    } else {
      if (this.waiting.length >= this.maxWaiting) throw new Busy();
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    try {
      // Limit starts in a rolling second, including when PostgreSQL is very fast.
      while (true) {
        const now = performance.now();
        while (this.started.length && this.started[0]! <= now - 1000) this.started.shift();
        if (this.started.length < this.perSecond) {
          this.started.push(now);
          break;
        }
        await delay(Math.ceil(this.started[0]! + 1000 - now));
      }
      return await read();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
