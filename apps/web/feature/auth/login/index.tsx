"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { LoginFormView } from "../components/login";
import { authClient } from "../lib/auth-client";
import {
  EMAIL_PATTERN,
  NETWORK_ERROR_MESSAGE,
  absoluteUrl,
  authErrorMessage,
  safeRedirect,
  withRedirect,
} from "../lib/auth-utils";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params.get("redirect"));

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [unverified, setUnverified] = useState(false);

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const { error: err } = await authClient.signIn.social({
        provider: "google",
        callbackURL: absoluteUrl(redirect),
      });
      if (err) {
        setError(authErrorMessage(err, "Google sign-in did not work. Try again."));
      }
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextFieldErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextFieldErrors.password = "Enter your password.";
    }
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setLoading(true);
    setError(null);
    setUnverified(false);
    try {
      const { error: err } = await authClient.signIn.email({
        email: email.trim(),
        password,
        rememberMe: remember,
        callbackURL: absoluteUrl(redirect),
      });
      if (err) {
        if (err.status === 403 || err.code === "EMAIL_NOT_VERIFIED") {
          setUnverified(true);
          return;
        }
        setError(authErrorMessage(err, "Could not sign you in. Try again."));
        return;
      }
      router.replace(redirect);
      router.refresh();
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginFormView
      email={email}
      error={error}
      fieldErrors={fieldErrors}
      forgotHref={`/forgot-password${
        email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""
      }`}
      googleLoading={googleLoading}
      loading={loading}
      onEmailChange={(value) => {
        setEmail(value);
        setFieldErrors((current) => ({ ...current, email: undefined }));
      }}
      onGoogle={handleGoogle}
      onPasswordChange={(value) => {
        setPassword(value);
        setFieldErrors((current) => ({ ...current, password: undefined }));
      }}
      onRememberChange={setRemember}
      onSubmit={handleSubmit}
      password={password}
      registerHref={withRedirect("/signup", redirect)}
      remember={remember}
      unverified={unverified}
      verifyHref={withRedirect(`/verify-email?email=${encodeURIComponent(email.trim())}`, redirect)}
    />
  );
}

export { authClient } from "../lib/auth-client";
