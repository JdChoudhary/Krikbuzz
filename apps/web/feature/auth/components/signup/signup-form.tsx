import Link from "next/link";

import {
  AuthField,
  AuthShell,
  FormAlert,
  GoogleButton,
  OrDivider,
  PasswordField,
  PasswordStrength,
  SubmitButton,
  authLinkClass,
} from "../shared";

export interface SignupFormViewProps {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  loading: boolean;
  googleLoading: boolean;
  error: string | null;
  fieldErrors: {
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  };
  loginHref: string;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onGoogle: () => void;
}

export function SignupFormView({
  name,
  email,
  password,
  confirmPassword,
  loading,
  googleLoading,
  error,
  fieldErrors,
  loginHref,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
  onGoogle,
}: SignupFormViewProps) {
  return (
    <AuthShell
      title="Create your account"
      description="Start streaming with Krikbuzz in a few seconds."
      aside={{
        eyebrow: "Join Krikbuzz",
        title: "One account for every screen.",
        description: "Sign up once and continue watching wherever you are.",
        points: [
          "Free to get started",
          "Sync watch progress",
          "Cancel anytime",
        ],
      }}
      footer={
        <>
          Already have an account?{" "}
          <Link className={authLinkClass} href={loginHref}>
            Sign in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        {error && <FormAlert>{error}</FormAlert>}

        <GoogleButton label="Continue with Google" loading={googleLoading} onClick={onGoogle} />
        <OrDivider />

        <form className="flex flex-col gap-4" noValidate onSubmit={onSubmit}>
          <AuthField
            autoComplete="name"
            error={fieldErrors.name}
            label="Name"
            name="name"
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="Your name"
            type="text"
            value={name}
          />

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

          <div>
            <PasswordField
              autoComplete="new-password"
              error={fieldErrors.password}
              label="Password"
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
            label="Confirm password"
            name="confirmPassword"
            onChange={(event) => onConfirmPasswordChange(event.target.value)}
            placeholder="Repeat your password"
            value={confirmPassword}
          />

          <SubmitButton loading={loading}>Create account</SubmitButton>
        </form>
      </div>
    </AuthShell>
  );
}
