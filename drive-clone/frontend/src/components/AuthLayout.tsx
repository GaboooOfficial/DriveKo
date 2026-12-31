import type { ReactNode } from 'react'
import Logo from './Logo'

/** The frame around the login, register and password pages. */
export default function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <title>{`${title} - DriveKo`}</title>
      <Logo />
      <h1>{title}</h1>
      {children}
    </main>
  )
}
