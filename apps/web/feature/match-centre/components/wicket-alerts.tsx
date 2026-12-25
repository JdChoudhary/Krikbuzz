"use client";
import { Bell, BellRing } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
  PopoverDescription,
} from "@/components/ui/popover";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useWicketPush } from "~/hooks/api/push";
import {
  describePushError,
  enableDevice,
  getPushManager,
  supportsPush,
  toDevice,
} from "../lib/wicket-push";

export function WicketAlerts({ matchId, ended }: { matchId: string; ended: boolean }) {
  const session = authClient.useSession();
  const user = session.data?.user.id;
  const { publicKey, manage, loading, pending } = useWicketPush();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState<boolean>();
  useEffect(() => {
    let active = true;
    async function inspect() {
      setSupported(supportsPush());
      setBusy(false);
      setError("");
      if (!user || !supportsPush() || Notification.permission !== "granted") {
        setEnabled(false);
        return;
      }
      setBusy(true);
      try {
        const subscription = await (await getPushManager()).getSubscription();
        const status =
          subscription &&
          (await manage({ action: "status", matchId, device: toDevice(subscription) }));
        if (active) {
          setEnabled(Boolean(status?.enabled));
          setError("");
        }
      } catch (e) {
        console.error("[WicketAlerts] Failed to check subscription", e);
        if (active) setError(describePushError(e, "Could not check alerts. Try again."));
      } finally {
        if (active) setBusy(false);
      }
    }
    void inspect();
    return () => {
      active = false;
    };
  }, [matchId, user, manage]);
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (enabled) {
        const subscription = await (await getPushManager()).getSubscription();
        if (subscription)
          await manage({ matchId, device: toDevice(subscription), action: "disable" });
        setEnabled(false);
      } else if (publicKey) {
        const device = await enableDevice(publicKey);
        if (!device) {
          setError("Allow notifications in your browser settings to get alerts.");
          return;
        }
        const result = await manage({ matchId, device, action: "enable" });
        setEnabled(result.enabled);
      }
    } catch (e) {
      console.error("[WicketAlerts] Failed to update subscription", e);
      setError(
        describePushError(
          e,
          "Could not update alerts. Check browser permissions and try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  if (ended && !enabled) return null;
  const Icon = enabled ? BellRing : Bell;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={enabled ? "Wicket alerts on" : "Wicket alerts"}
        title="Wicket alerts"
        className={
          "grid size-10 shrink-0 place-items-center rounded-xl border shadow-xs hover:bg-muted " +
          (enabled ? "bg-primary/10 text-primary" : "bg-background text-muted-foreground")
        }
      >
        <Icon aria-hidden className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="max-w-[calc(100vw-2rem)]">
        <PopoverTitle>Wicket alerts</PopoverTitle>
        <PopoverDescription>
          Get a notification on this device when a wicket falls in this match, even with the tab
          closed.
        </PopoverDescription>
        {!supported ? (
          <p>Use a supported browser over HTTPS. On iPhone, open Krikbuzz from your Home Screen.</p>
        ) : session.isPending || loading ? (
          <p>Checking alerts…</p>
        ) : !user ? (
          <Link className="font-semibold text-primary underline" href="/login">
            Sign in to manage alerts
          </Link>
        ) : !publicKey && !enabled ? (
          <p>Wicket alerts are unavailable right now.</p>
        ) : (
          <button
            type="button"
            disabled={busy || pending}
            onClick={toggle}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {busy || pending ? "Updating…" : enabled ? "Turn off alerts" : "Turn on alerts"}
          </button>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
