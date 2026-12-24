import type { Metadata } from "next";

import { StatusLink, StatusScreen } from "@/components/status-screen";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <StatusScreen
      actions={
        <>
          <StatusLink href="/">Back to home</StatusLink>
          <StatusLink href="/login" variant="secondary">
            Sign in
          </StatusLink>
        </>
      }
      code="404"
      description="The page you are looking for does not exist, was moved, or the link is broken."
      eyebrow="Not found"
      title="We could not find that page"
    />
  );
}
