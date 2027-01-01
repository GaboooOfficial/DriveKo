import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError, resetPassword } from "../api";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";
import { useSubmit } from "../useSubmit";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [done, setDone] = useState(false);
  const { onSubmit, busy, error, fields } = useSubmit(async (form) => {
    const password = String(form.get("newPassword"));
    if (password !== form.get("repeat")) {
      throw new ApiError(400, "", { repeat: "The two passwords don't match." });
    }
    await resetPassword(token!, password);
    setDone(true);
  });

  if (done) {
    return (
      <AuthLayout title="Password changed">
        <p role="status">You can now log in with your new password.</p>
        <p>
          <Link to="/login">Log in</Link>
        </p>
      </AuthLayout>
    );
  }

  if (!token) {
    return (
      <AuthLayout title="This link isn't complete">
        <p>Open the link from your email again, or ask for a new one.</p>
        <p>
          <Link to="/forgot-password">Send a new link</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set a new password">
      <form onSubmit={onSubmit}>
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          hint="At least 8 characters"
          error={fields.newPassword}
        />
        <Field
          label="Repeat new password"
          name="repeat"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          error={fields.repeat}
        />
        {(error || fields.token) && (
          <p className="form-error" role="alert">
            {error || "This reset link is invalid."}{" "}
            <Link to="/forgot-password">Send a new link</Link>
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </AuthLayout>
  );
}
