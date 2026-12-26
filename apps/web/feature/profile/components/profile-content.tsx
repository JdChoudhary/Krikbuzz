"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  EyeOff,
  Save,
  Target,
  Trophy,
} from "lucide-react";

import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDisplayName } from "@/lib/format-name";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { authClient } from "~/feature/auth/lib/auth-client";
import { useProfile, useUpdateLeaderboardVisibility } from "~/hooks/api/profile";
import {
  PROFILE_NAME_MAX,
  formatMemberSince,
  initials,
  isAdminRole,
  validateProfileName,
  type ProfileUser,
} from "../lib/format";

function StatTile({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <li className="rounded-xl border bg-background/60 p-3.5 sm:p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span aria-hidden="true" className="text-foreground/70">
          {icon}
        </span>
        {label}
      </div>
      <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </li>
  );
}

function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

function NameForm({
  user,
  onSaved,
}: {
  user: ProfileUser;
  onSaved: () => Promise<void> | void;
}) {
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const baseName = formatDisplayName(user.name);
  const name = nameDraft ?? baseName;
  const dirty = name.trim() !== baseName;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSuccess(false);
    const problem = validateProfileName(name);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: authError } = await authClient.updateUser({ name: name.trim() });
      if (authError) {
        setError(authError.message || "Could not update your name. Try again.");
        return;
      }
      await onSaved();
      setNameDraft(null);
      setSuccess(true);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="mt-5 border-t pt-5" noValidate onSubmit={submit}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="profile-name">Display name</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-describedby={error ? "profile-name-error" : "profile-name-hint"}
            aria-invalid={Boolean(error)}
            autoComplete="name"
            className="h-11 rounded-xl border border-input bg-background px-3.5 text-base shadow-xs sm:max-w-sm sm:text-sm"
            disabled={saving}
            id="profile-name"
            maxLength={PROFILE_NAME_MAX}
            name="name"
            onChange={(event) => {
              setNameDraft(event.target.value);
              setError(null);
              setSuccess(false);
            }}
            placeholder="Your display name"
            type="text"
            value={name}
          />
          <Button
            className="min-h-11 shrink-0 rounded-xl px-4 font-semibold"
            disabled={saving || !dirty}
            type="submit"
          >
            {saving ? <Spinner /> : <Save aria-hidden="true" />}
            {saving ? "Saving…" : "Save name"}
          </Button>
        </div>
        {error ? (
          <p className="text-xs font-medium text-destructive" id="profile-name-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground" id="profile-name-hint">
            This name shows in the account menu, fan chat and the leaderboard. Use up to{" "}
            {PROFILE_NAME_MAX} characters.
          </p>
        )}
        {success && (
          <Alert className="mt-1 border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400">
            <CircleCheck aria-hidden="true" />
            <AlertDescription className="text-emerald-700 dark:text-emerald-400">
              Your display name is updated.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </form>
  );
}

function LeaderboardPrivacy({ user }: { user: ProfileUser }) {
  const { profile, isError, error, isLoading, refetch } = useProfile();
  const { updateVisibility, isPending } = useUpdateLeaderboardVisibility();
  const [hiddenOverride, setHiddenOverride] = useState<boolean | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading leaderboard privacy">
        <div className="h-5 w-48 animate-pulse rounded bg-muted" />
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <InlineError>
        {error?.message ?? "Could not load your leaderboard privacy setting."}{" "}
        <button
          className="cursor-pointer font-semibold underline underline-offset-4"
          onClick={() => void refetch()}
          type="button"
        >
          Try again
        </button>
      </InlineError>
    );
  }

  const hidden = hiddenOverride ?? profile.hideLeaderboardName;

  const toggle = async (next: boolean) => {
    setHiddenOverride(next);
    setStatus(null);
    setSaveError(null);
    try {
      await updateVisibility({ hideLeaderboardName: next });
      setHiddenOverride(null);
      setStatus(
        next
          ? "Your name is now hidden on the leaderboard."
          : "Your name is visible on the leaderboard again.",
      );
    } catch {
      setHiddenOverride(null);
      setSaveError("Could not save this setting. Try again.");
    }
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label className="text-sm font-semibold leading-6" htmlFor="hide-leaderboard-name">
            <EyeOff aria-hidden="true" className="size-4 text-muted-foreground" />
            Hide my name on the leaderboard
          </Label>
          <p
            className="mt-1 text-sm leading-relaxed text-muted-foreground"
            id="hide-leaderboard-hint"
          >
            Your picks, points and rank stay the same. Other fans see “Hidden fan” instead of your
            name. This applies to every match. Chat still shows your display name.
          </p>
        </div>
        <Switch
          aria-describedby="hide-leaderboard-hint"
          checked={hidden}
          disabled={isPending}
          id="hide-leaderboard-name"
          onCheckedChange={(checked) => void toggle(checked)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/60 px-3.5 py-3">
        <p className="text-xs text-muted-foreground">
          Leaderboard preview:{" "}
          <span className="font-semibold text-foreground">
            {hidden ? "Hidden fan" : formatDisplayName(user.name)}
          </span>
        </p>
        <Link
          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:text-foreground/80 sm:min-h-9"
          href="/matches/demo#leaderboard"
        >
          View leaderboard
          <ArrowUpRight aria-hidden="true" size={13} />
        </Link>
      </div>

      {saveError && (
        <p className="mt-3 text-xs font-medium text-destructive" role="alert">
          {saveError}
        </p>
      )}
      {status && (
        <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
          {status}
        </p>
      )}
      {isPending && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Spinner className="size-3.5" />
          Saving privacy setting…
        </p>
      )}
    </div>
  );
}

function Stats() {
  const { profile, isError, error, isLoading, refetch } = useProfile();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="status" aria-label="Loading stats">
        {[0, 1, 2, 3].map((item) => (
          <div className="h-24 animate-pulse rounded-xl bg-muted" key={item} />
        ))}
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <InlineError>
        {error?.message ?? "Could not load your prediction stats."}{" "}
        <button
          className="cursor-pointer font-semibold underline underline-offset-4"
          onClick={() => void refetch()}
          type="button"
        >
          Try again
        </button>
      </InlineError>
    );
  }

  const { stats } = profile;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile
        hint="All scored matches"
        icon={<Trophy aria-hidden="true" className="size-3.5" />}
        label="Total points"
        value={stats.totalPoints}
      />
      <StatTile
        hint="Overs predicted"
        icon={<Target aria-hidden="true" className="size-3.5" />}
        label="Predictions"
        value={stats.predictionsCount}
      />
      <StatTile
        hint="Picks on the exact bucket"
        icon={<CheckCheck aria-hidden="true" className="size-3.5" />}
        label="Exact picks"
        value={stats.correctPredictions}
      />
      <StatTile
        icon={<CalendarDays aria-hidden="true" className="size-3.5" />}
        label="Matches played"
        value={stats.matchesPlayed}
      />
    </ul>
  );
}

export function ProfileContent({
  user,
  onUserChange,
}: {
  user: ProfileUser;
  onUserChange: () => Promise<void> | void;
}) {
  const admin = isAdminRole(user.role);
  const joined = formatMemberSince(user.createdAt);

  return (
    <div className="grid gap-4 sm:gap-5">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="flex items-center gap-4 sm:gap-5" id="identity-heading">
              <span
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-2xl bg-foreground text-lg font-bold text-background sm:size-18 sm:text-xl"
              >
                {initials(user.name)}
              </span>
              <span className="min-w-0">
                <span className="block break-words text-xl font-semibold tracking-tight">
                  {formatDisplayName(user.name)}
                </span>
                <span className="mt-0.5 block break-all text-sm font-normal text-muted-foreground">
                  {user.email}
                </span>
                <span className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground">
                    {admin ? "Admin" : "Fan"}
                  </span>
                  {joined && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="size-3" />
                      Joined {joined}
                    </span>
                  )}
                </span>
              </span>
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <NameForm onSaved={onUserChange} user={user} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Prediction summary
            </h2>
          </CardTitle>
          <CardDescription>Points come from scored overs in every match.</CardDescription>
        </CardHeader>
        <CardContent>
          <Stats />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Leaderboard privacy
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LeaderboardPrivacy user={user} />
        </CardContent>
      </Card>
    </div>
  );
}
