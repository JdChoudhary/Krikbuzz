import type { Metadata } from "next";
import { Suspense } from "react";

import { ForgotPassword } from "@/feature/auth/forgot-password";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Get a link to reset your Krikbuzz password.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-background" />}>
      <ForgotPassword />
    </Suspense>
  );
}
