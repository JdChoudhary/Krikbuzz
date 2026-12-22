import { MailCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";

import {
  AuthField,
  AuthIcon,
  AuthShell,
  FormAlert,
  SubmitButton,
  authButtonLinkClass,
  authLinkClass,
} from "../shared";

export interface VerifyEmailViewProps {
  status: "pending" | "verified" | "error";
  email: string;
  loading: boolean;
  sent: boolean;
  error: string | null;
  fieldError?: string;
  loginHref: string;
  redirect?: string;
  onEmailChange: (value: string) => void;
  onResend: (event: React.FormEvent) => void;
  onContinue: () => void;
}

export function VerifyEmailView({
  status,
  email,
  loading,
  sent,
  error,
  fieldError,
  loginHref,
  onEmailChange,
  onResend,
  onContinue,
}: VerifyEmailViewProps) {
  if (status === "verified") {
    return (
      <AuthShell
        description="Your email address is confirmed."
        title="Email confirmed"
      >
        <div className="flex flex-col gap-4">
          <AuthIcon tone="success">
            <ShieldCheck className="size-5" />
          </AuthIcon>
          <FormAlert tone="success">You are all set. Continue to your account.</FormAlert>
          <button className={authButtonLinkClass} onClick={onContinue} type="button">
            Continue
          </button>
        </div>
      </AuthShell>
    );
  }

  if (status === "error") {
    return (
      <AuthShell
        description="This confirmation link is invalid or has expired."
        title="Link expired"
      >
        <div className="flex flex-col gap-4">
          <AuthIcon tone="warning">
            <MailCheck className="size-5" />
          </AuthIcon>
          <FormAlert tone="info">
            Sign in to request a new confirmation link, or use the form below.
          </FormAlert>
          <ResendForm
            email={email}
            error={error}
            fieldError={fieldError}
            loading={loading}
            onEmailChange={onEmailChange}
            onResend={onResend}
            sent={sent}
          />
          <Link
            className={authLinkClass + " inline-flex min-h-11 items-center justify-center text-sm"}
            href={loginHref}
          >
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      description={
        email
          ? `We sent a confirmation link to ${email}.`
          : "Enter your email to get a new confirmation link."
      }
      footer={
        <>
          Already confirmed?{" "}
          <Link className={authLinkClass} href={loginHref}>
            Sign in
          </Link>
        </>
      }
      title="Confirm your email"
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        <AuthIcon>
          <MailCheck className="size-5" />
        </AuthIcon>
        {error && <FormAlert>{error}</FormAlert>}
        {sent && (
          <FormAlert tone="success">
            A new confirmation link is on its way. Check your inbox.
          </FormAlert>
        )}
        <ResendForm
          email={email}
          error={null}
          fieldError={fieldError}
          loading={loading}
          onEmailChange={onEmailChange}
          onResend={onResend}
          sent={false}
        />
      </div>
    </AuthShell>
  );
}

function ResendForm({
  email,
  loading,
  error,
  fieldError,
  onEmailChange,
  onResend,
}: {
  email: string;
  loading: boolean;
  sent: boolean;
  error: string | null;
  fieldError?: string;
  onEmailChange: (value: string) => void;
  onResend: (event: React.FormEvent) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {error && <FormAlert>{error}</FormAlert>}
      <form className="flex flex-col gap-4" noValidate onSubmit={onResend}>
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
        <SubmitButton loading={loading} variant="outline">
          Resend confirmation link
        </SubmitButton>
      </form>
    </div>
  );
}
