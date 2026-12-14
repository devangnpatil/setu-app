import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <p className="eyebrow">Account recovery</p>
      <h1>Reset your password</h1>
      <p className="muted">
        Enter your email and we will send a secure reset link.
      </p>
      <ForgotPasswordForm />
    </div>
  );
}

