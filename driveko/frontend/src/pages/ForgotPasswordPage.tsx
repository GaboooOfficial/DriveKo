import { useState } from "react";
import { Link } from "react-router";
import { forgotPassword } from "../api";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";
import { useSubmit } from "../useSubmit";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState("");
  const { onSubmit, busy, error, fields } = useSubmit(async (form) => {
    const email = String(form.get("email"));
    await forgotPassword(email);
    setSentTo(email);
  });

  if (sentTo) {
    return (
      <AuthLayout title="Check your email">
        <p role="status">
          If <strong>{sentTo}</strong> has an account, a reset link is on its
          way. It works for 30 minutes. If you don't see it, check your spam
          folder.
        </p>
        <p>
          <Link to="/login">Back to log in</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      intro="Enter your email and we'll send you a link to set a new password."
    >
      <form onSubmit={onSubmit}>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          maxLength={254}
          error={fields.email}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p>
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  );
}
