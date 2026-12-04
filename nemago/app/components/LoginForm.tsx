"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signInWithPassword } from "@/app/auth/actions";
import { SubmitButton } from "@/components/SubmitButton";

const SMS_NOTICE = "SMS verification coming in pilot launch — please use Email or Google for demo.";

// The email being tried, kept in this browser tab only so a wrong password doesn't clear it.
const REMEMBER_KEY = "nemago.login.email";

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
// Digits with the usual separators, at least 7 digits.
const looksLikePhone = (value: string) => /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 7;

// One box for "phone number or email". An email reveals the password step, which signs in
// with the existing Supabase email and password action. Phone sign-in isn't built yet, so a
// phone number gets a friendly notice and nothing is sent anywhere.
export function LoginForm({ next, failed = false }: { next: string; failed?: boolean }) {
  const [identifier, setIdentifier] = useState("");
  const [step, setStep] = useState<"identify" | "password">("identify");
  const [notice, setNotice] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  // Until the page is interactive, "Continue" would post the form too early.
  const [ready, setReady] = useState(false);
  const password = useRef<HTMLInputElement>(null);

  useEffect(() => setReady(true), []);
  // After a failed sign-in, put the email back and go straight to the password step.
  useEffect(() => {
    try {
      const email = sessionStorage.getItem(REMEMBER_KEY);
      sessionStorage.removeItem(REMEMBER_KEY);
      if (failed && email) {
        setIdentifier(email);
        setStep("password");
      }
    } catch {
      // Nothing remembered: they type the email again.
    }
  }, [failed]);
  useEffect(() => {
    if (step === "password") password.current?.focus();
  }, [step]);

  function onSubmit(e: React.FormEvent) {
    if (step === "password") {
      try {
        sessionStorage.setItem(REMEMBER_KEY, identifier.trim());
      } catch {
        // Not essential.
      }
      return; // let the sign-in action run
    }
    e.preventDefault();
    const value = identifier.trim();
    if (looksLikeEmail(value)) {
      setNotice(null);
      setStep("password");
    } else if (looksLikePhone(value)) {
      setNotice({ kind: "info", text: SMS_NOTICE });
    } else {
      setNotice({ kind: "error", text: "Enter an email address or a phone number." });
    }
  }

  return (
    <form action={signInWithPassword} onSubmit={onSubmit} className="form login-form" noValidate>
      <input type="hidden" name="next" value={next} />
      <input
        name="email"
        type="text"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        aria-label="Phone number or email"
        placeholder="Enter phone number or email"
        value={identifier}
        onChange={(e) => {
          setIdentifier(e.target.value);
          setNotice(null);
          // Changing the address starts again, so the password goes with the right account.
          if (step === "password") setStep("identify");
        }}
      />

      {step === "password" && (
        <div className="login-password">
          <input
            ref={password}
            name="password"
            type="password"
            autoComplete="current-password"
            aria-label="Password"
            placeholder="Enter your password"
            required
          />
          <Link href="/forgot-password" className="link-small">
            Forgot password?
          </Link>
        </div>
      )}

      {notice && (
        <p className={`notice notice-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.text}
        </p>
      )}

      {step === "identify" ? (
        <button type="submit" className="btn btn-navy" disabled={!ready}>
          Continue
        </button>
      ) : (
        <SubmitButton className="btn btn-navy" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      )}
    </form>
  );
}
