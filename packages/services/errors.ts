/** Error thrown by domain services. `statusCode` maps directly to the HTTP response. */
export class ServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "SERVICE_ERROR") {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}
