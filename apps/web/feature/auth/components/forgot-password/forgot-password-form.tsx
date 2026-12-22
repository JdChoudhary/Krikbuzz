import { MailCheck } from "lucide-react";
import Link from "next/link";

import {
  AuthField,
  AuthIcon,
  AuthShell,
  FormAlert,
  SubmitButton,
  authLinkClass,
} from "../shared";

export interface ForgotPasswordViewProps {
  email: string;
  loading: boolean;
  sent: boolean;
  error: string | null;
  fieldError?: string;
  loginHref: string;
  onEmailChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function ForgotPasswordView({
  email,
  loading,
  sent,
  error,
  fieldError,
  loginHref,
  onEmailChange,
  onSubmit,
}: ForgotPasswordViewProps) {
  if (sent) {
    return (
      <AuthShell
        description="Check your inbox for the next step."
        footer={
          <>
            Remembered your password?{" "}
            <Link className={authLinkClass} href={loginHref}>
              Sign in
            </Link>
          </>
        }
        title="Check your email"
      >
        <div className="flex flex-col gap-4 sm:gap-5">
          <AuthIcon tone="success">
            <MailCheck className="size-5" />
          </AuthIcon>
          <FormAlert tone="success">
            If an account exists for <strong>{email}</strong>, we sent a link to reset your
            password. The link expires soon, so use it right away.
          </FormAlert>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      description="Enter your email and we will send you a reset link."
      footer={
        <>
          Remembered your password?{" "}
          <Link className={authLinkClass} href={loginHref}>
            Sign in
          </Link>
        </>
      }
      title="Forgot your password?"
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        {error && <FormAlert>{error}</FormAlert>}
        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <AuthField
            autoComplete="email"
            error={fieldError}
            label="Email"
            name="email"
            onChange={(event) => onEmailChange(event.target.value)}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
          <SubmitButton loading={loading}>Send reset link</SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
