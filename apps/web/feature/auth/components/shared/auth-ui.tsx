"use client";

import Link from "next/link";
import {
  Check,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Info,
  Loader2,
} from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { passwordStrength } from "../../lib/auth-utils";

export const authLinkClass =
  "font-medium text-foreground underline underline-offset-4 transition-colors hover:text-foreground/80";

export const authButtonLinkClass =
  "inline-flex h-12 w-full items-center justify-center rounded-xl border border-input bg-background px-4 text-base font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 sm:h-11 sm:text-sm";

export interface AuthAside {
  eyebrow?: string;
  title: string;
  description?: string;
  points?: string[];
}

function BrandIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <rect height="16" rx="2.5" width="12" x="3" y="4" />
      <path d="M7 9h4M7 13h4M7 17h2" />
      <path d="m16.5 11 2 2 3-4" />
    </svg>
  );
}

function Brand({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "grid size-8 place-items-center rounded-lg",
          inverted ? "bg-white text-zinc-950" : "bg-foreground text-background",
        )}
      >
        <BrandIcon className="size-4" />
      </span>
      <span className="text-base font-semibold tracking-tight">Krikbuzz</span>
    </span>
  );
}

export function AuthShell({
  title,
  description,
  footer,
  aside,
  children,
}: {
  title: ReactNode;
  description: ReactNode;
  footer?: ReactNode;
  aside?: AuthAside;
  children: ReactNode;
}) {
  if (!aside) {
    return (
      <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-6 sm:px-6 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, color-mix(in oklch, var(--foreground) 12%, transparent) 1px, transparent 0)",
            backgroundSize: "24px 24px",
            maskImage: "radial-gradient(ellipse at top, black, transparent 70%)",
          }}
        />
        <div className="relative w-full max-w-md">
          <Link
            className="mb-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:mb-7"
            href="/"
          >
            <Brand />
          </Link>
          <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
            <div className="mb-5 sm:mb-6">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {description}
              </div>
            </div>
            {children}
            {footer && (
              <div className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground sm:mt-7">
                {footer}
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-svh bg-background">
      <div className="grid min-h-svh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <aside className="relative hidden overflow-hidden bg-zinc-950 p-10 text-zinc-50 lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              maskImage: "radial-gradient(ellipse at top left, black, transparent 75%)",
            }}
          />
          <div className="relative">
            <Link
              className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
              href="/"
            >
              <Brand inverted />
            </Link>
          </div>

          <div className="relative max-w-md">
            {aside.eyebrow && (
              <p className="mb-4 text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">
                {aside.eyebrow}
              </p>
            )}
            <h2 className="text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">
              {aside.title}
            </h2>
            {aside.description && (
              <p className="mt-4 text-base leading-relaxed text-zinc-400">
                {aside.description}
              </p>
            )}
            {aside.points && aside.points.length > 0 && (
              <ul className="mt-8 flex flex-col gap-3.5">
                {aside.points.map((point) => (
                  <li className="flex items-start gap-3 text-sm text-zinc-300" key={point}>
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-white/10 text-white">
                      <Check className="size-3" strokeWidth={2.5} />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="relative text-xs text-zinc-500">
            Stream in style. Built for everyone.
          </p>
        </aside>

        <section className="flex min-h-svh flex-col px-4 py-5 sm:px-8 sm:py-7 lg:px-12">
          <Link
            className="inline-flex min-h-11 -ml-2 items-center self-start rounded-lg px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
            href="/"
          >
            <Brand />
          </Link>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-6 sm:py-8">
            <div className="mb-5 sm:mb-7">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
              <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {description}
              </div>
            </div>
            {children}
            {footer && (
              <div className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground sm:mt-8 sm:pt-6">
                {footer}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export function FormAlert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "info" | "success";
}) {
  const styles = {
    error: "border-destructive/20 bg-destructive/5 text-destructive",
    info: "border-border bg-muted/60 text-foreground",
    success: "border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400",
  };
  const Icon = tone === "error" ? CircleAlert : tone === "success" ? CircleCheck : Info;
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed",
        styles[tone],
      )}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const inputClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base shadow-xs transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/25 focus-visible:border-foreground/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-4 aria-[invalid=true]:ring-destructive/10 disabled:cursor-not-allowed disabled:opacity-50 sm:h-11 sm:text-sm";

export function AuthField({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
  hint?: ReactNode;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium leading-none" htmlFor={inputId}>
        {label}
      </label>
      <input
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        aria-invalid={Boolean(error)}
        className={cn(inputClass, className)}
        id={inputId}
        {...props}
      />
      {hint && (
        <div className="text-xs text-muted-foreground" id={`${inputId}-hint`}>
          {hint}
        </div>
      )}
      {error && (
        <p className="text-xs font-medium text-destructive" id={`${inputId}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordField({
  label,
  error,
  hint,
  trailing,
  id,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  error?: string | null;
  hint?: ReactNode;
  trailing?: ReactNode;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium leading-none" htmlFor={inputId}>
          {label}
        </label>
        {trailing}
      </div>
      <div className="relative">
        <input
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          aria-invalid={Boolean(error)}
          className={cn(inputClass, "pr-12 sm:pr-11", className)}
          id={inputId}
          type={visible ? "text" : "password"}
          {...props}
        />
        <button
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:size-9"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && (
        <div className="text-xs text-muted-foreground" id={`${inputId}-hint`}>
          {hint}
        </div>
      )}
      {error && (
        <p className="text-xs font-medium text-destructive" id={`${inputId}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  const colors = [
    "bg-muted",
    "bg-red-500",
    "bg-amber-500",
    "bg-sky-500",
    "bg-emerald-500",
  ];
  const textColors = [
    "text-muted-foreground",
    "text-red-600",
    "text-amber-600",
    "text-sky-600",
    "text-emerald-600",
  ];
  return (
    <div
      aria-label={`Password strength: ${label}`}
      className="mt-1 flex items-center gap-3"
      role="status"
    >
      <div aria-hidden="true" className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((index) => (
          <span
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              password && index < score ? colors[score] : "bg-muted",
            )}
            key={index}
          />
        ))}
      </div>
      <span className={cn("w-14 text-right text-xs", textColors[score])}>
        {password ? label : ""}
      </span>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function GoogleButton({
  label,
  loading,
  onClick,
}: {
  label: string;
  loading?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-input bg-background px-4 text-base font-medium shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 sm:h-11 sm:text-sm"
      disabled={loading}
      onClick={onClick}
      type="button"
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : <GoogleMark />}
      {loading ? "Redirecting…" : label}
    </button>
  );
}

export function OrDivider() {
  return (
    <div
      aria-hidden="true"
      className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted-foreground"
    >
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function SubmitButton({
  loading,
  children,
  variant = "default",
  disabled,
}: {
  loading?: boolean;
  children: ReactNode;
  variant?: "default" | "outline";
  disabled?: boolean;
}) {
  return (
    <button
      className={cn(
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold shadow-xs transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 sm:h-11 sm:text-sm",
        variant === "outline"
          ? "border border-input bg-background hover:bg-muted/60"
          : "bg-primary text-primary-foreground hover:opacity-90",
      )}
      disabled={disabled || loading}
      type="submit"
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function AuthIcon({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "success" | "warning";
}) {
  const tones = {
    default: "bg-muted text-foreground",
    success: "bg-emerald-500/10 text-emerald-700",
    warning: "bg-amber-500/10 text-amber-700",
  };
  return (
    <span
      className={`mb-4 flex size-12 items-center justify-center rounded-xl ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
