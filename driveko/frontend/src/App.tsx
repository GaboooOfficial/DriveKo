import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import { errorMessage, refreshSession, watchUser, type User } from "./api";
import { UserContext } from "./auth";
import FilesPage from "./pages/FilesPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  // Uses the login cookie to find out who is logged in after the page loads.
  const start = useCallback(() => {
    refreshSession().then(
      () => setReady(true),
      (reason) => setError(errorMessage(reason)),
    );
  }, []);

  useEffect(() => {
    watchUser(setUser);
    start();
  }, [start]);

  if (!ready) {
    return (
      <main className="starting">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              className="primary"
              onClick={() => {
                setError("");
                start();
              }}
            >
              Try again
            </button>
          </>
        ) : (
          <p>Loading…</p>
        )}
      </main>
    );
  }

  return (
    <UserContext value={user}>
      <Routes>
        {/* The key starts the page fresh if a different user logs in. */}
        <Route
          path="/"
          element={
            user ? (
              <FilesPage key={user.id} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <LoginPage />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/" replace /> : <RegisterPage />}
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UserContext>
  );
}
