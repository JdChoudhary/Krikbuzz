import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/feature/auth/login";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Krikbuzz.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-background" />}>
      <LoginForm />
    </Suspense>
  );
}
