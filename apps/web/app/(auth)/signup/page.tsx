import type { Metadata } from "next";
import { Suspense } from "react";

import { SignupForm } from "@/feature/auth/signup";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Create a free Krikbuzz account.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-background" />}>
      <SignupForm />
    </Suspense>
  );
}
