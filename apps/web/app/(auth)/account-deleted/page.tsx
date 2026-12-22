import type { Metadata } from "next";

import { AccountDeleted } from "@/feature/auth/account-deleted";

export const metadata: Metadata = {
  title: "Account deleted",
  description: "Your Krikbuzz account has been deleted.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <AccountDeleted />;
}
