"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { VerifyEmailView } from "../components/verify-email";
import { authClient } from "../lib/auth-client";
import {
  EMAIL_PATTERN,
  NETWORK_ERROR_MESSAGE,
  absoluteUrl,
  authErrorMessage,
  safeRedirect,
  withRedirect,
} from "../lib/auth-utils";

export function VerifyEmail() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params.get("redirect"));
  const verifiedParam = params.get("verified");
  const token = params.get("token");
  const errorParam = params.get("error");

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [status, setStatus] = useState<"pending" | "verified" | "error">(
    verifiedParam === "1" ? "verified" : errorParam ? "error" : "pending",
  );
  const verifyAttempted = useRef(false);

  useEffect(() => {
    if (!token || verifyAttempted.current) return;
    verifyAttempted.current = true;
    let active = true;
    void authClient
      .verifyEmail({ query: { token } })
      .then(({ error: err }) => {
        if (!active) return;
        if (err) {
          setError(authErrorMessage(err, "The confirmation link is invalid or has expired."));
          setStatus("error");
          return;
        }
        setStatus("verified");
      })
      .catch(() => {
        if (!active) return;
        setError("The confirmation link is invalid or has expired.");
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    setError(null);
    setSent(false);
    try {
      const { error: err } = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: absoluteUrl(
          `/verify-email?verified=1&redirect=${encodeURIComponent(redirect)}`,
        ),
      });
      if (err) {
        setError(authErrorMessage(err, "Could not send the confirmation link. Try again."));
        return;
      }
      setSent(true);
    } catch {
      setError(NETWORK_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    router.replace(redirect);
    router.refresh();
  };

  return (
    <VerifyEmailView
      email={email}
      error={error}
      fieldError={fieldError}
      loading={loading}
      loginHref={withRedirect("/login", redirect)}
      onContinue={handleContinue}
      onEmailChange={(value) => {
        setEmail(value);
        setFieldError(undefined);
        setSent(false);
      }}
      onResend={handleResend}
      redirect={redirect}
      sent={sent}
      status={status}
    />
  );
}
