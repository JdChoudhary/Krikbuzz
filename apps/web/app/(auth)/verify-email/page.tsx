import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmail } from "@/feature/auth/verify-email";

export const metadata: Metadata = {
  title: "Confirm your email",
  description: "Confirm your email address.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-background" />}>
      <VerifyEmail />
    </Suspense>
  );
}
