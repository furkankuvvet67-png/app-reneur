"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "sign-in" | "sign-up";

type AuthShellProps = {
  supabaseProjectHost: string;
};

export function AuthShell({ supabaseProjectHost }: AuthShellProps) {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        router.replace("/");
        router.refresh();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router, supabase]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsSubmitting(true);

    try {
      if (mode === "sign-up") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });

        if (signUpError) {
          throw signUpError;
        }

        setMessage("Account created. Check your email if confirmation is enabled, then sign in.");
        setMode("sign-in");
      } else {
        const {
          data: { session, user },
          error: signInError,
        } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          throw signInError;
        }

        if (!session || !user) {
          throw new Error(
            "Sign-in did not create an active session. If this account was just created, confirm the email in Supabase first.",
          );
        }

        router.replace("/");
        router.refresh();
      }
    } catch (caughtError) {
      const nextError =
        caughtError instanceof Error ? getReadableAuthError(caughtError.message) : "Something went wrong.";
      setError(nextError);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendConfirmation() {
    if (!email) {
      setError("Enter your email address first so we know where to resend the confirmation email.");
      return;
    }

    setError("");
    setMessage("");
    setIsResendingConfirmation(true);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });

      if (resendError) {
        throw resendError;
      }

      setMessage("Confirmation email sent. Check your inbox and spam folder.");
    } catch (caughtError) {
      const nextError =
        caughtError instanceof Error ? getReadableAuthError(caughtError.message) : "Something went wrong.";
      setError(nextError);
    } finally {
      setIsResendingConfirmation(false);
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(253,186,116,0.28),_transparent_32%),linear-gradient(180deg,_#fffdf7_0%,_#fff7ed_42%,_#fff_100%)] text-slate-900">
      <section className="mx-auto grid min-h-screen w-full max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-12">
        <div className="flex flex-col justify-between rounded-[2rem] border border-white/80 bg-white/75 p-8 shadow-[0_30px_80px_rgba(148,84,21,0.12)] backdrop-blur">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-4 py-2 text-sm font-medium text-orange-700">
              Warmly
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
              Supabase-native foundation
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
              Sign in to turn relationship memory into a private, living system.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              This version is wired for Supabase Auth and is ready for user-owned contacts, reminders, occasions, and interaction history protected by Row Level Security.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <AuthFeature
              title="Private by default"
              body="Each user signs in to their own workspace and only sees their own records."
            />
            <AuthFeature
              title="Built for real data"
              body="The schema is ready for people, interactions, follow-ups, and occasions with cascade deletes."
            />
            <AuthFeature
              title="Connected project"
              body={`Current Supabase host: ${supabaseProjectHost}`}
            />
          </div>
        </div>

        <div className="rounded-[2rem] border border-orange-100 bg-white p-8 shadow-[0_24px_60px_rgba(251,146,60,0.16)]">
          <div className="flex rounded-full bg-orange-50 p-1">
            <button
              type="button"
              onClick={() => setMode("sign-in")}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                mode === "sign-in" ? "bg-slate-950 text-white" : "text-slate-600"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode("sign-up")}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                mode === "sign-up" ? "bg-slate-950 text-white" : "text-slate-600"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {mode === "sign-up" ? (
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Full name</span>
                <input
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className="input"
                  placeholder="Selin Kara"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
              <div className="relative">
                <input
                  required
                  type={isPasswordVisible ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input pr-12"
                  placeholder="At least 6 characters"
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setIsPasswordVisible((current) => !current)}
                  aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                  aria-pressed={isPasswordVisible}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 transition hover:text-slate-700"
                >
                  {isPasswordVisible ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </label>

            {message ? (
              <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>
            ) : null}
            {error ? (
              <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-2xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting
                ? "Working..."
                : mode === "sign-up"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <p className="mt-5 text-sm leading-6 text-slate-500">
            If email confirmation is enabled in Supabase, sign-up will ask the user to confirm their email before the first session becomes active.
          </p>
          <button
            type="button"
            onClick={handleResendConfirmation}
            disabled={isSubmitting || isResendingConfirmation}
            className="mt-4 text-sm font-medium text-orange-700 transition hover:text-orange-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isResendingConfirmation ? "Sending confirmation email..." : "Resend confirmation email"}
          </button>
        </div>
      </section>
    </main>
  );
}

function getReadableAuthError(message: string) {
  const normalizedMessage = message.toLowerCase();

  if (normalizedMessage.includes("email not confirmed")) {
    return "This account exists, but the email address has not been confirmed yet. Open the confirmation email from Supabase, then try signing in again.";
  }

  if (normalizedMessage.includes("invalid login credentials")) {
    return "The email or password did not match. If you just created the account, also check whether email confirmation is enabled in Supabase.";
  }

  if (normalizedMessage.includes("email rate limit exceeded")) {
    return "Email sending is temporarily rate-limited in Supabase. For production, configure custom SMTP such as Resend in Supabase Authentication settings.";
  }

  if (normalizedMessage.includes("sign-in did not create an active session")) {
    return message;
  }

  return message;
}

function AuthFeature({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[1.5rem] border border-orange-100 bg-gradient-to-br from-orange-50 to-white p-5">
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-slate-600">{body}</p>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 12s3.75-6.75 9.75-6.75S21.75 12 21.75 12 18 18.75 12 18.75 2.25 12 2.25 12Z"
      />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 3l18 18"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.58 10.58A3 3 0 0 0 13.42 13.42"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.88 5.09A10.94 10.94 0 0 1 12 4.88c6 0 9.75 7.12 9.75 7.12a19.06 19.06 0 0 1-4.13 4.98"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6.61 6.61A19.12 19.12 0 0 0 2.25 12S6 18.75 12 18.75c1.73 0 3.28-.56 4.63-1.37"
      />
    </svg>
  );
}
