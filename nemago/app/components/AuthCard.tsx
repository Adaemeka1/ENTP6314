import Link from "next/link";
import { signInWithGoogle } from "@/app/auth/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="NemaGo home">
      <span className="logo-mark" aria-hidden="true">N</span>
      NemaGo
    </Link>
  );
}

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="auth-page">
      <div className="auth-brand">
        <Logo />
        <p className="auth-tagline">A verified technician. A locked price. Right where your car is.</p>
      </div>
      <div className="auth-card">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
        {children}
      </div>
      <ul className="trust-row" aria-label="Why car owners trust NemaGo">
        <li>
          <span className="badge badge-success">Verified technicians</span>
        </li>
        <li>
          <span className="badge badge-success">Price locked upfront</span>
        </li>
        <li>
          <span className="badge badge-success">Secure payment</span>
        </li>
      </ul>
    </main>
  );
}

export function Notice({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  return (
    <p className={`notice notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

export function GoogleButton({ next = "/", label = "Continue with Google" }: { next?: string; label?: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <SubmitButton className="btn btn-google" pendingText="Opening Google…">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {label}
      </SubmitButton>
    </form>
  );
}

export function Divider() {
  return (
    <div className="divider" role="separator">
      <span>or</span>
    </div>
  );
}
