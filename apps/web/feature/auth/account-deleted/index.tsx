"use client";

import { AccountDeleted as AccountDeletedView } from "../components/account-deleted";

export function AccountDeleted() {
  return <AccountDeletedView loginHref="/login" />;
}
