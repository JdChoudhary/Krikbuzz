import { UserX } from "lucide-react";
import Link from "next/link";

import { AuthIcon, AuthShell, FormAlert, authLinkClass } from "../shared";

export function AccountDeleted({
  loginHref = "/login",
}: {
  loginHref?: string;
}) {
  return (
    <AuthShell
      description="Your account and its data have been removed."
      title="Account deleted"
    >
      <div className="flex flex-col gap-4">
        <AuthIcon>
          <UserX className="size-5" />
        </AuthIcon>
        <FormAlert tone="info">
          Thank you for using Krikbuzz. You can create a new account at any time.
        </FormAlert>
        <p className="text-sm text-muted-foreground">
          Changed your mind?{" "}
          <Link className={authLinkClass} href={loginHref}>
            Sign in with another account
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
