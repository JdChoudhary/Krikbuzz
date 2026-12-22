"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ForgotPasswordView } from "../components/forgot-password";
import { authClient } from "../lib/auth-client";
import {
  EMAIL_PATTERN,
  NETWORK_ERROR_MESSAGE,
  absoluteUrl,
  authErrorMessage,
} from "../lib/auth-utils";

export function ForgotPassword() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: absoluteUrl("/reset-password"),
      });
      if (err) {
        setError(authErrorMessage(err, "Could not send the reset link. Try again."));
        return;
      }
      setSent(true);
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ForgotPasswordView
      email={email}
      error={error}
      fieldError={fieldError}
      loading={loading}
      loginHref="/login"
      onEmailChange={(value) => {
        setEmail(value);
        setFieldError(undefined);
      }}
      onSubmit={handleSubmit}
      sent={sent}
    />
  );
}
