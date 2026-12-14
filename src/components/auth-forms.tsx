"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { i18n } from "@/lib/i18n";

type FieldErrors = Record<string, string[]>;

async function parseError(response: Response) {
  const data = await response.json().catch(() => null);
  return {
    message: data?.error ?? i18n.errors.somethingWentWrong,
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
      setError(i18n.auth.invalidCredentials);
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
      setError(i18n.auth.googleError);
      setGoogleBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} errors={errors} />
      <label>
        {i18n.auth.emailLabel}
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        {i18n.auth.passwordLabel}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <div className="form-row">
        <Link href="/forgot-password">{i18n.auth.forgotPassword}</Link>
      </div>
      <button className="button button-primary" disabled={busy}>
        {busy ? i18n.auth.loggingIn : i18n.auth.login}
      </button>
      <div className="auth-divider">
        <span>{i18n.auth.or}</span>
      </div>
      <button
        type="button"
        className="button button-secondary"
        disabled={busy || googleBusy}
        onClick={googleLogin}
      >
        {googleBusy
          ? i18n.auth.connecting
          : i18n.auth.continueWithGoogle}
      </button>
      <p className="muted">
        {i18n.auth.newToSetu}{" "}
        <Link href="/signup">{i18n.auth.createAccount}</Link>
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
      setError(i18n.auth.accountCreated);
      return;
    }
    router.push("/home");
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <ErrorNotice message={error} errors={errors} />
      <label>
        {i18n.auth.emailLabel}
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        {i18n.auth.usernameLabel}
        <input
          name="username"
          type="text"
          autoComplete="username"
          minLength={3}
          maxLength={30}
          required
        />
        <small>{i18n.auth.usernameHint}</small>
      </label>
      <label>
        {i18n.auth.displayNameLabel}
        <input
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={50}
          required
        />
      </label>
      <label>
        {i18n.auth.passwordLabel}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
        />
        <small>{i18n.auth.passwordHint}</small>
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? i18n.auth.creatingAccount : i18n.auth.createAccount}
      </button>
      <p className="muted">
        {i18n.auth.alreadyHaveAccount}{" "}
        <Link href="/login">{i18n.auth.login}</Link>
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
    setMessage(i18n.auth.resetLinkSent);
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
        {i18n.auth.emailLabel}
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? i18n.auth.sendingResetLink : i18n.auth.sendResetLink}
      </button>
      <p className="muted">
        <Link href="/login">{i18n.auth.backToLogin}</Link>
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
    setMessage(i18n.auth.passwordReset);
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
        {i18n.auth.newPasswordLabel}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
        />
        <small>{i18n.auth.passwordHint}</small>
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy
          ? i18n.auth.resettingPassword
          : i18n.auth.resetPassword}
      </button>
      <p className="muted">
        <Link href="/login">{i18n.auth.backToLogin}</Link>
      </p>
    </form>
  );
}
