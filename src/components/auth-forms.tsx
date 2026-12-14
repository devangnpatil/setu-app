"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

type FieldErrors = Record<string, string[]>;

async function parseError(response: Response) {
  const data = await response.json().catch(() => null);
  return {
    message: data?.error ?? "Something went wrong. Please try again.",
    details: (data?.details ?? {}) as FieldErrors,
  };
}

function ErrorNotice({
  message,
  errors,
}: {
  message?: string;
  errors?: FieldErrors;
}) {
  if (!message) return null;
  return (
    <div className="notice notice-error" role="alert">
      <p>{message}</p>
      {errors && Object.keys(errors).length > 0 && (
        <ul>
          {Object.entries(errors).map(([field, messages]) =>
            messages.map((item) => <li key={`${field}-${item}`}>{item}</li>),
          )}
        </ul>
      )}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setErrors(undefined);
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false,
    });
    setBusy(false);

    if (result?.error) {
      setError("Email or password is incorrect.");
      return;
    }
    router.push("/home");
    router.refresh();
  }

  async function googleLogin() {
    setGoogleBusy(true);
    setError("");
    try {
      await signIn("google", { callbackUrl: "/home" });
    } catch {
      setError("Could not start Google login. Please try again.");
      setGoogleBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} errors={errors} />
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <div className="form-row">
        <Link href="/forgot-password">Forgot password?</Link>
      </div>
      <button className="button button-primary" disabled={busy}>
        {busy ? "Logging in…" : "Log in"}
      </button>
      <div className="auth-divider">
        <span>or</span>
      </div>
      <button
        type="button"
        className="button button-secondary"
        disabled={busy || googleBusy}
        onClick={googleLogin}
      >
        {googleBusy ? "Connecting…" : "Continue with Google"}
      </button>
      <p className="muted">
        New to Setu? <Link href="/signup">Create an account</Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setErrors(undefined);
    const form = new FormData(event.currentTarget);
    const payload = {
      email: form.get("email"),
      username: form.get("username"),
      displayName: form.get("displayName"),
      password: form.get("password"),
    };
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const result = await parseError(response);
      setError(result.message);
      setErrors(result.details);
      setBusy(false);
      return;
    }

    const result = await signIn("credentials", {
      email: payload.email,
      password: payload.password,
      redirect: false,
    });
    setBusy(false);
    if (result?.error) {
      setError("Account created. Please log in.");
      return;
    }
    router.push("/home");
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} errors={errors} />
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Username
        <input
          name="username"
          type="text"
          autoComplete="username"
          minLength={3}
          maxLength={30}
          required
        />
        <small>3–30 letters, numbers, or underscores</small>
      </label>
      <label>
        Display name
        <input
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={50}
          required
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
        />
        <small>8+ characters with uppercase, lowercase, and a number</small>
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? "Creating account…" : "Create account"}
      </button>
      <p className="muted">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email") }),
    });
    setBusy(false);
    if (!response.ok) {
      setError((await parseError(response)).message);
      return;
    }
    setMessage("If that email exists, a reset link has been sent.");
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} />
      {message && (
        <div className="notice notice-success" role="status">
          {message}
        </div>
      )}
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? "Sending…" : "Send reset link"}
      </button>
      <p className="muted">
        <Link href="/login">Back to log in</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        password: form.get("password"),
      }),
    });
    setBusy(false);
    if (!response.ok) {
      setError((await parseError(response)).message);
      return;
    }
    setMessage("Your password has been reset. You can now log in.");
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} />
      {message && (
        <div className="notice notice-success" role="status">
          {message}
        </div>
      )}
      <label>
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
        />
        <small>8+ characters with uppercase, lowercase, and a number</small>
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? "Resetting…" : "Reset password"}
      </button>
      <p className="muted">
        <Link href="/login">Back to log in</Link>
      </p>
    </form>
  );
}
