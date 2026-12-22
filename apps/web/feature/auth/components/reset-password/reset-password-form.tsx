import { KeyRound } from "lucide-react";
import Link from "next/link";

import {
  AuthIcon,
  AuthShell,
  FormAlert,
  PasswordField,
  PasswordStrength,
  SubmitButton,
  authButtonLinkClass,
  authLinkClass,
} from "../shared";

export interface ResetPasswordViewProps {
  hasToken: boolean;
  password: string;
  confirmPassword: string;
  loading: boolean;
  done: boolean;
  error: string | null;
  fieldErrors: { password?: string; confirmPassword?: string };
  loginHref: string;
  forgotHref: string;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function ResetPasswordView({
  hasToken,
  password,
  confirmPassword,
  loading,
  done,
  error,
  fieldErrors,
  loginHref,
  forgotHref,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: ResetPasswordViewProps) {
  if (!hasToken) {
    return (
      <AuthShell
        description="This reset link is incomplete or has expired."
        title="Reset link is invalid"
      >
        <div className="flex flex-col gap-4">
          <AuthIcon tone="warning">
            <KeyRound className="size-5" />
          </AuthIcon>
          <FormAlert tone="info">
            Request a new reset link to choose a new password.
          </FormAlert>
          <Link className={authButtonLinkClass} href={forgotHref}>
            Request a new link
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell
        description="You can now sign in with your new password."
        title="Password updated"
      >
        <div className="flex flex-col gap-4">
          <AuthIcon tone="success">
            <KeyRound className="size-5" />
          </AuthIcon>
          <FormAlert tone="success">Your password has been changed.</FormAlert>
          <Link className={authButtonLinkClass} href={loginHref}>
            Continue to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      description="Choose a strong password you have not used before."
      footer={
        <>
          Remembered it?{" "}
          <Link className={authLinkClass} href={loginHref}>
            Sign in
          </Link>
        </>
      }
      title="Choose a new password"
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        {error && <FormAlert>{error}</FormAlert>}
        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <div>
            <PasswordField
              autoComplete="new-password"
              error={fieldErrors.password}
              label="New password"
              name="password"
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="At least 8 characters"
              value={password}
            />
            <PasswordStrength password={password} />
          </div>
          <PasswordField
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            label="Confirm new password"
            name="confirmPassword"
            onChange={(event) => onConfirmPasswordChange(event.target.value)}
            placeholder="Repeat your new password"
            value={confirmPassword}
          />
          <SubmitButton loading={loading}>Update password</SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
