import Link from "next/link";

import {
  AuthField,
  AuthShell,
  FormAlert,
  PasswordField,
  SubmitButton,
  authLinkClass,
} from "../shared";
import { LoginSocial } from "./login-social";

export interface LoginFormViewProps {
  email: string;
  password: string;
  remember: boolean;
  loading: boolean;
  googleLoading: boolean;
  error: string | null;
  fieldErrors: { email?: string; password?: string };
  unverified: boolean;
  registerHref: string;
  forgotHref: string;
  verifyHref: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRememberChange: (value: boolean) => void;
  onSubmit: (event: React.FormEvent) => void;
  onGoogle: () => void;
}

export function LoginFormView({
  email,
  password,
  remember,
  loading,
  googleLoading,
  error,
  fieldErrors,
  unverified,
  registerHref,
  forgotHref,
  verifyHref,
  onEmailChange,
  onPasswordChange,
  onRememberChange,
  onSubmit,
  onGoogle,
}: LoginFormViewProps) {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to continue to Krikbuzz."
      aside={{
        eyebrow: "Welcome back",
        title: "Stream in style, right where you left off.",
        description: "Your library, your watchlists, and your progress stay in sync.",
        points: [
          "Pick up on any device",
          "Save titles to your library",
          "Keep your watch history private",
        ],
      }}
      footer={
        <>
          New to Krikbuzz?{" "}
          <Link className={authLinkClass} href={registerHref}>
            Create an account
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        {error && <FormAlert>{error}</FormAlert>}
        {unverified && (
          <FormAlert tone="info">
            Confirm your email first.{" "}
            <Link className={authLinkClass} href={verifyHref}>
              Resend the link
            </Link>
          </FormAlert>
        )}

        <LoginSocial googleLoading={googleLoading} onGoogle={onGoogle} />

        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <AuthField
            autoComplete="email"
            error={fieldErrors.email}
            label="Email"
            name="email"
            onChange={(event) => onEmailChange(event.target.value)}
            placeholder="you@example.com"
            type="email"
            value={email}
          />

          <PasswordField
            autoComplete="current-password"
            error={fieldErrors.password}
            label="Password"
            name="password"
            onChange={(event) => onPasswordChange(event.target.value)}
            placeholder="Enter your password"
            trailing={
              <Link className="text-xs text-muted-foreground hover:text-foreground" href={forgotHref}>
                Forgot password?
              </Link>
            }
            value={password}
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
            <input
              checked={remember}
              className="size-5 rounded border-input accent-foreground sm:size-4"
              onChange={(event) => onRememberChange(event.target.checked)}
              type="checkbox"
            />
            Remember me on this device
          </label>

          <SubmitButton loading={loading}>Sign in</SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
