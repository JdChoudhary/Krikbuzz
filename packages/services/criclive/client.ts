import defaultDb, { and, apiQuotaUsage, eq, sql } from "@repo/database";
import { ServiceError } from "../errors";

export const CRICLIVE_PROVIDER = "criclive";
const DEFAULT_BASE_URL = "https://cricketliveapi.com/api/v1";
const DEFAULT_DAILY_LIMIT = 100;

export interface QuotaStatus {
  provider: string;
  quotaDate: string;
  used: number;
  limit: number;
  remaining: number;
  lastCallAt: Date | null;
  lastEndpoint: string | null;
  lastStatus: number | null;
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export class CricLiveClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  readonly dailyLimit: number;

  constructor(
    private readonly db: typeof defaultDb = defaultDb,
    private readonly fetcher: typeof fetch = fetch,
    env: Record<string, string | undefined> = process.env,
  ) {
    this.baseUrl = (env.CRICLIVE_BASE_URL?.trim() || DEFAULT_BASE_URL)
      .replace(/^["']|["']$/g, "")
      .replace(/\/+$/, "");
    const rawKey = env.CRICLIVE_API_KEY?.trim() ?? "";
    this.apiKey = rawKey.replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "").trim() || undefined;
    const parsed = Number(env.CRICLIVE_DAILY_LIMIT);
    this.dailyLimit =
      Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_LIMIT;
  }

  get configured() {
    return Boolean(this.apiKey);
  }

  async getQuotaStatus(): Promise<QuotaStatus> {
    const quotaDate = todayUtc();
    const [row] = await this.db
      .select()
      .from(apiQuotaUsage)
      .where(
        and(eq(apiQuotaUsage.provider, CRICLIVE_PROVIDER), eq(apiQuotaUsage.quotaDate, quotaDate)),
      )
      .limit(1);
    const used = row?.callsUsed ?? 0;
    const limit = row?.dailyLimit ?? this.dailyLimit;
    return {
      provider: CRICLIVE_PROVIDER,
      quotaDate,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      lastCallAt: row?.lastCallAt ?? null,
      lastEndpoint: row?.lastEndpoint ?? null,
      lastStatus: row?.lastStatus ?? null,
    };
  }

  /**
   * Atomically consumes 1 call from today's persistent PostgreSQL quota ledger.
   * Safe across restarts and multiple worker instances.
   */
  private async reserveQuota(endpoint: string, reserveFloor = 0): Promise<void> {
    const quotaDate = todayUtc();
    const maxAllowed = Math.max(0, this.dailyLimit - reserveFloor);
    const result = await this.db.execute<{ calls_used: number }>(sql`
      INSERT INTO ${apiQuotaUsage} (provider, quota_date, calls_used, daily_limit, last_call_at, last_endpoint)
      SELECT ${CRICLIVE_PROVIDER}, ${quotaDate}, 1, ${this.dailyLimit}, now(), ${endpoint}
      WHERE 1 <= ${maxAllowed}
      ON CONFLICT (provider, quota_date) DO UPDATE SET
        calls_used = ${apiQuotaUsage.callsUsed} + 1,
        daily_limit = ${this.dailyLimit},
        last_call_at = now(),
        last_endpoint = ${endpoint},
        updated_at = now()
      WHERE ${apiQuotaUsage.callsUsed} < ${maxAllowed}
      RETURNING calls_used
    `);
    if (!result.rows.length) {
      throw new ServiceError(
        `CricLive daily quota reached (${this.dailyLimit} calls/day)`,
        429,
        "CRICLIVE_QUOTA_EXHAUSTED",
      );
    }
  }

  async request<T = unknown>(endpoint: string, reserveFloor = 0): Promise<T> {
    if (!this.apiKey) {
      throw new ServiceError("CRICLIVE_API_KEY is not configured", 503, "CRICLIVE_NOT_CONFIGURED");
    }
    const cleanPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    await this.reserveQuota(cleanPath, reserveFloor);

    const response = await this.fetcher(`${this.baseUrl}${cleanPath}`, {
      signal: AbortSignal.timeout(10_000),
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        accept: "application/json",
      },
    });

    await this.db
      .update(apiQuotaUsage)
      .set({ lastStatus: response.status, updatedAt: new Date() })
      .where(
        and(eq(apiQuotaUsage.provider, CRICLIVE_PROVIDER), eq(apiQuotaUsage.quotaDate, todayUtc())),
      );

    if (response.status === 401 || response.status === 403) {
      const rawBody = await response.text().catch(() => "");
      let message = "";
      try {
        const parsed = JSON.parse(rawBody) as { message?: string; error?: string };
        message = parsed.message ?? parsed.error ?? "";
      } catch {
        message = rawBody.slice(0, 160);
      }
      if (response.status === 403 && /subscription|plan|upgrade/i.test(message)) {
        throw new ServiceError(
          `CricLive plan required: ${message}`,
          403,
          "CRICLIVE_NO_SUBSCRIPTION",
        );
      }
      throw new ServiceError(
        `CricLive authentication failed (HTTP ${response.status})${message ? `: ${message}` : ""}`,
        response.status,
        "CRICLIVE_AUTH",
      );
    }
    if (response.status === 429) {
      throw new ServiceError("CricLive rate limit exceeded", 429, "CRICLIVE_RATE_LIMIT");
    }
    if (!response.ok) {
      throw new ServiceError(`CricLive HTTP ${response.status}`, 502, "CRICLIVE_HTTP_ERROR");
    }
    return (await response.json()) as T;
  }

  liveMatches(reserveFloor = 0) {
    return this.request<unknown>("/cricket/matches/live", reserveFloor);
  }

  schedule(reserveFloor = 0) {
    return this.request<unknown>("/cricket/schedule", reserveFloor);
  }

  scorecard(matchId: string, reserveFloor = 10) {
    return this.request<unknown>(
      `/cricket/scorecard/${encodeURIComponent(matchId)}`,
      reserveFloor,
    );
  }

  commentary(matchId: string, reserveFloor = 10) {
    return this.request<unknown>(
      `/cricket/commentary/${encodeURIComponent(matchId)}`,
      reserveFloor,
    );
  }

  squads(matchId: string, reserveFloor = 10) {
    return this.request<unknown>(
      `/cricket/squads/${encodeURIComponent(matchId)}`,
      reserveFloor,
    );
  }
}
