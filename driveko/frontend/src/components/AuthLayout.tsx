import type { ReactNode } from "react";
import Logo from "./Logo";
import { FullFolderPicture } from "./Pictures";

type Props = { title: string; intro?: string; children: ReactNode };

/** The frame around the login, register and password pages. */
export default function AuthLayout({ title, intro, children }: Props) {
  return (
    <div className="auth-page">
      <title>{`${title} - DriveKo`}</title>
      <main className="auth">
        <Logo />
        <div>
          <h1>{title}</h1>
          {intro && <p className="muted">{intro}</p>}
        </div>
        {children}
      </main>
      <aside className="auth-side">
        <FullFolderPicture />
        <p>Your photos, videos and documents, together in one place</p>
      </aside>
    </div>
  );
}
