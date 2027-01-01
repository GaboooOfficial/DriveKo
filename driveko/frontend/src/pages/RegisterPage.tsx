import { Link } from "react-router";
import { login, register } from "../api";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";
import { useSubmit } from "../useSubmit";

export default function RegisterPage() {
  const { onSubmit, busy, error, fields } = useSubmit(async (form) => {
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    await register({
      firstName: String(form.get("firstName")),
      lastName: String(form.get("lastName")),
      email,
      password,
    });
    await login(email, password);
  });

  return (
    <AuthLayout title="Create an account">
      <form onSubmit={onSubmit}>
        <div className="side-by-side">
          <Field
            label="First name"
            name="firstName"
            autoComplete="given-name"
            maxLength={100}
            error={fields.firstName}
          />
          <Field
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            maxLength={100}
            error={fields.lastName}
          />
        </div>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          maxLength={254}
          error={fields.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          hint="At least 8 characters"
          error={fields.password}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
