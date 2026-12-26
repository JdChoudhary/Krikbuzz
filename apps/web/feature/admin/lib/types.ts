export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  banned?: boolean | null;
  banReason?: string | null;
  banExpires?: string | Date | null;
  emailVerified?: boolean;
  createdAt: string | Date;
  updatedAt?: string | Date;
}

export interface AdminSession {
  id: string;
  token: string;
  userId: string;
  createdAt: string | Date;
  expiresAt: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  impersonatedBy?: string | null;
}

export interface SessionsState {
  loading: boolean;
  error: string | null;
  sessions: AdminSession[];
}

export interface AdminFeedback {
  tone: "success" | "error";
  message: string;
}

export interface SimulateResult {
  ok?: boolean;
  matchId?: string;
  seq?: number;
  overNumber?: number;
  ballInOver?: number;
  deliveryType?: string;
  runs?: number;
  extraRuns?: number;
  isWicket?: boolean;
  totalRuns?: number;
  totalWickets?: number;
  legalBalls?: number;
  error?: string;
}

export const PAGE_SIZE = 10;

export const BAN_DURATION_OPTIONS = [
  { value: "", label: "Permanent" },
  { value: "3600", label: "1 hour" },
  { value: "86400", label: "1 day" },
  { value: "604800", label: "7 days" },
] as const;
