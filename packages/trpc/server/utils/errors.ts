import { TRPCError, type TRPCDefaultErrorShape } from "@trpc/server";
import { ServiceError } from "@repo/services";

const STATUS_TO_CODE: Record<number, TRPCError["code"]> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "UNPROCESSABLE_CONTENT",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_SERVER_ERROR",
  502: "BAD_GATEWAY",
  503: "SERVICE_UNAVAILABLE",
  504: "GATEWAY_TIMEOUT",
};

export interface ValidationIssue {
  path: string;
  message: string;
}

export type FormattedErrorData = TRPCDefaultErrorShape["data"] & {
  /** Stable error code from the domain service, for example `MATCH_NOT_FOUND`. */
  reason?: string;
  /** Field-level input validation errors. */
  issues?: ValidationIssue[];
};

export interface FormattedErrorShape extends TRPCDefaultErrorShape {
  data: FormattedErrorData;
}

interface FormatterInput {
  shape: TRPCDefaultErrorShape;
  error: TRPCError;
}

function readIssuePath(path: unknown): string {
  if (!Array.isArray(path)) return "";
  return path
    .map((segment) => {
      if (segment && typeof segment === "object" && "key" in segment) {
        return String((segment as { key: unknown }).key);
      }
      return String(segment);
    })
    .join(".");
}

function getValidationIssues(error: TRPCError): ValidationIssue[] | undefined {
  if (error.code !== "BAD_REQUEST") return undefined;
  const cause = error.cause;
  if (!cause || typeof cause !== "object" || !("issues" in cause)) return undefined;
  const issues = (cause as { issues?: unknown }).issues;
  if (!Array.isArray(issues)) return undefined;

  const formatted = issues.flatMap((issue): ValidationIssue[] => {
    if (!issue || typeof issue !== "object") return [];
    const { path, message } = issue as { path?: unknown; message?: unknown };
    return [
      {
        path: readIssuePath(path),
        message: typeof message === "string" && message ? message : "Invalid value",
      },
    ];
  });
  return formatted.length > 0 ? formatted : undefined;
}

function describeIssues(issues: ValidationIssue[]): string {
  const shown = issues.slice(0, 3).map((issue) =>
    issue.path ? `${issue.path}: ${issue.message}` : issue.message,
  );
  const rest = issues.length - shown.length;
  return `Invalid input: ${shown.join("; ")}${rest > 0 ? ` (+${rest} more)` : ""}`;
}

/** Builds one response shape for every tRPC and OpenAPI error. */
export function formatError({ shape, error }: FormatterInput): FormattedErrorShape {
  const issues = getValidationIssues(error);
  const service = error.cause instanceof ServiceError ? error.cause : undefined;

  let message = shape.message;
  if (issues) {
    message = describeIssues(issues);
  } else if (shape.data.code === "INTERNAL_SERVER_ERROR" && process.env.NODE_ENV === "production") {
    message = "Internal server error";
  }

  return {
    ...shape,
    message,
    data: {
      ...shape.data,
      ...(service ? { reason: service.code } : {}),
      ...(issues ? { issues } : {}),
    },
  };
}

export function toTRPCError(error: unknown): never {
  if (error instanceof TRPCError) throw error;
  if (!(error instanceof ServiceError)) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Internal server error",
      cause: error,
    });
  }
  const code = STATUS_TO_CODE[error.statusCode] ?? "INTERNAL_SERVER_ERROR";
  throw new TRPCError({ code, message: error.message, cause: error });
}
