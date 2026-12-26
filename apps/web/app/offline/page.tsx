import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/brand-mark";
import { StatusLink, StatusScreen } from "@/components/status-screen";

export const metadata: Metadata = {
  title: "Offline — Krikbuzz Live",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <StatusScreen
      actions={
        <>
          <StatusLink href="/offline-scorecards.html">View saved scorecards</StatusLink>
          <StatusLink href="/" variant="secondary">
            Back to home
          </StatusLink>
        </>
      }
      brand={
        <Link aria-label="Krikbuzz home" className="inline-flex items-center gap-2.5" href="/">
          <BrandMark />
        </Link>
      }
      description="Check your connection. Your saved scorecards are available offline, and live scores will refresh when you are back online."
      eyebrow="Connection lost"
      title="You are offline"
    />
  );
}
