import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPassword } from "@/feature/auth/reset-password";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Choose a new Krikbuzz password.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-background" />}>
      <ResetPassword />
    </Suspense>
  );
}
