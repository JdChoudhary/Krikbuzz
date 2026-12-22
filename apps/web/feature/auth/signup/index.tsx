"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { SignupFormView } from "../components/signup";
import { authClient } from "../lib/auth-client";
import {
  EMAIL_PATTERN,
  MIN_PASSWORD_LENGTH,
  NETWORK_ERROR_MESSAGE,
  absoluteUrl,
  authErrorMessage,
  safeRedirect,
  withRedirect,
} from "../lib/auth-utils";

export function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params.get("redirect"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const { error: err } = await authClient.signIn.social({
        provider: "google",
        callbackURL: absoluteUrl(redirect),
      });
      if (err) {
        setError(authErrorMessage(err, "Google sign-up did not work. Try again."));
      }
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextFieldErrors: typeof fieldErrors = {};
    if (!name.trim()) nextFieldErrors.name = "Enter your name.";
    if (!EMAIL_PATTERN.test(email.trim())) nextFieldErrors.email = "Enter a valid email address.";
    if (password.length < MIN_PASSWORD_LENGTH) {
      nextFieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== password) {
      nextFieldErrors.confirmPassword = "Passwords do not match.";
    }
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setLoading(true);
    setError(null);
    try {
      const { error: err } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        callbackURL: absoluteUrl(
          `/verify-email?verified=1&redirect=${encodeURIComponent(redirect)}`,
        ),
      });
      if (err) {
        setError(authErrorMessage(err, "Could not create your account. Try again."));
        return;
      }
      const verifyParams = new URLSearchParams({ email: email.trim() });
      if (redirect !== "/") verifyParams.set("redirect", redirect);
      router.push(`/verify-email?${verifyParams.toString()}`);
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SignupFormView
      confirmPassword={confirmPassword}
      email={email}
      error={error}
      fieldErrors={fieldErrors}
      googleLoading={googleLoading}
      loading={loading}
      loginHref={withRedirect("/login", redirect)}
      name={name}
      onConfirmPasswordChange={(value) => {
        setConfirmPassword(value);
        setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
      }}
      onEmailChange={(value) => {
        setEmail(value);
        setFieldErrors((current) => ({ ...current, email: undefined }));
      }}
      onGoogle={handleGoogle}
      onNameChange={(value) => {
        setName(value);
        setFieldErrors((current) => ({ ...current, name: undefined }));
      }}
      onPasswordChange={(value) => {
        setPassword(value);
        setFieldErrors((current) => ({ ...current, password: undefined }));
      }}
      onSubmit={handleSubmit}
      password={password}
    />
  );
}
