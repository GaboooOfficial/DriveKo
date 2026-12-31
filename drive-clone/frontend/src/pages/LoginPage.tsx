import { Link } from 'react-router'
import { login } from '../api'
import AuthLayout from '../components/AuthLayout'
import Field from '../components/Field'
import { useSubmit } from '../useSubmit'

export default function LoginPage() {
  const { onSubmit, busy, error, fields } = useSubmit((form) =>
    login(String(form.get('email')), String(form.get('password'))),
  )

  return (
    <AuthLayout title="Log in">
      <form onSubmit={onSubmit}>
        <Field label="Email" name="email" type="email" autoComplete="username" maxLength={254} error={fields.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          error={fields.password}
        />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  )
}
