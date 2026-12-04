import Link from "next/link";
import { AppleButton } from "@/components/AppleButton";
import { Divider, GoogleButton, Logo, Notice } from "@/components/AuthCard";
import { LoginForm } from "@/components/LoginForm";
import { errorMessage } from "@/lib/messages";
import { safeNext } from "@/lib/redirect";

export const metadata = { title: "Sign in · NemaGo" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; signed_out?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const error = errorMessage(params.error);

  return (
    <div className="login-page">
      <header className="topbar">
        <Logo />
      </header>
      <main className="login-main">
        <h1>What&rsquo;s your phone number or email?</h1>
        <p className="muted">Car Owners and technicians sign in here.</p>

        {params.signed_out && <Notice kind="success">You’re signed out.</Notice>}
        {error && <Notice kind="error">{error}</Notice>}

        <LoginForm next={next} failed={Boolean(params.error)} />
        <Divider />
        <div className="login-providers">
          <GoogleButton next={next} />
          <AppleButton />
        </div>

        <p className="switch">
          New here? <Link href="/signup">Sign up</Link>
        </p>
      </main>
    </div>
  );
}
