"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ResetPasswordView } from "../components/reset-password";
import { authClient } from "../lib/auth-client";
import {
  MIN_PASSWORD_LENGTH,
  NETWORK_ERROR_MESSAGE,
  authErrorMessage,
} from "../lib/auth-utils";

export function ResetPassword() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    const nextFieldErrors: typeof fieldErrors = {};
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
      const { error: err } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (err) {
        setError(authErrorMessage(err, "Could not update your password. Request a new link."));
        return;
      }
      setDone(true);
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResetPasswordView
      confirmPassword={confirmPassword}
      done={done}
      error={error}
      fieldErrors={fieldErrors}
      forgotHref="/forgot-password"
      hasToken={Boolean(token)}
      loading={loading}
      loginHref="/login"
      onConfirmPasswordChange={(value) => {
        setConfirmPassword(value);
        setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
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
