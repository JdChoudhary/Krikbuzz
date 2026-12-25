import { ServiceError } from "../errors";
import type { SportMonksFixture } from "./model";

export const SPORTMONKS_DEFAULT_BASE_URL = "https://cricket.sportmonks.com/api/v2.0";

type QueryValue = string | number | undefined;

export class SportMonksClient {
  remaining: number | undefined;
  private readonly request: typeof fetch;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly options: {
      token?: string;
      baseUrl?: string;
      fetch?: typeof fetch;
      timeoutMs?: number;
    } = {},
  ) {
    this.request = options.fetch ?? fetch;
    this.baseUrl = options.baseUrl ?? SPORTMONKS_DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  private token() {
    return (this.options.token ?? process.env.SPORTMONKS_API_TOKEN)?.trim() ?? "";
  }

  isConfigured() {
    return Boolean(this.token());
  }

  private async requestJson<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
    const token = this.token();
    if (!token) {
      throw new ServiceError(
        "SportMonks is not configured. Set SPORTMONKS_API_TOKEN and restart the API.",
        503,
        "SPORTMONKS_NOT_CONFIGURED",
      );
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : this.baseUrl + "/";
    const url = new URL(path.replace(/^\/+/, ""), base);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
    url.searchParams.set("api_token", token);

    let response: Response;
    try {
      response = await this.request(url, {
        redirect: "error",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      // Do not include the URL in the error: it contains the API token.
      throw new ServiceError("SportMonks request failed.", 502, "SPORTMONKS_UNAVAILABLE");
    }
    const left = response.headers.get("x-ratelimit-remaining");
    this.remaining = left === null ? undefined : Number(left);
    if (response.status === 401 || response.status === 403) {
      throw new ServiceError(
        "SportMonks rejected the API token. Check SPORTMONKS_API_TOKEN.",
        503,
        "SPORTMONKS_AUTH",
      );
    }
    if (response.status === 429) {
      throw new ServiceError(
        "SportMonks rate limit reached. Try again later.",
        429,
        "SPORTMONKS_RATE_LIMIT",
      );
    }
    if (!response.ok) {
      throw new ServiceError(
        `SportMonks request failed (${response.status}).`,
        502,
        "SPORTMONKS_ERROR",
      );
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new ServiceError("SportMonks returned invalid JSON.", 502, "SPORTMONKS_ERROR");
    }
  }

  async live(include: string) {
    const json = await this.requestJson<{ data: unknown[] }>("livescores", { include });
    if (!Array.isArray(json.data))
      throw new ServiceError("Invalid live feed", 502, "SPORTMONKS_ERROR");
    return json.data;
  }

  async fixtures(params: {
    include?: string;
    from?: string;
    to?: string;
    page?: number;
  }): Promise<SportMonksFixture[]> {
    const fixtures: SportMonksFixture[] = [];
    for (let page = params.page ?? 1; ; page++) {
      const json = await this.requestJson<{
        data?: unknown;
        meta?: { pagination?: { total_pages?: number } };
        last_page?: number;
      }>("fixtures", {
        include: params.include,
        "filter[starts_between]":
          params.from && params.to ? `${params.from},${params.to}` : undefined,
        page,
      });
      if (!Array.isArray(json.data))
        throw new ServiceError("Invalid fixture data", 502, "SPORTMONKS_ERROR");
      fixtures.push(...json.data.filter((item) => item && typeof item === "object"));
      const pages = Number(json.meta?.pagination?.total_pages ?? json.last_page ?? 1);
      if (params.page !== undefined || page >= pages) return fixtures;
      if (page >= 10 || (this.remaining ?? 0) <= 20)
        throw new ServiceError(
          "Narrow the fixture date range or retry later.",
          429,
          "SPORTMONKS_RATE_LIMIT",
        );
    }
  }

  async fixture(id: number, include?: string): Promise<SportMonksFixture> {
    const json = await this.requestJson<{ data?: unknown }>(`fixtures/${id}`, { include });
    if (!json.data || typeof json.data !== "object" || Array.isArray(json.data)) {
      throw new ServiceError(`SportMonks fixture ${id} not found.`, 404, "SPORTMONKS_NOT_FOUND");
    }
    return json.data as SportMonksFixture;
  }
}
