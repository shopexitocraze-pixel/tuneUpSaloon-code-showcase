import { createFileRoute, Link, Outlet, useRouter } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { loginFn, logoutFn, meFn } from "@/fns/admin";
import { queryKeys } from "@/lib/queries";

export const Route = createFileRoute("/admin")({
  // Runs server-side during SSR, so the login form / dashboard shell is in the HTML.
  loader: () => meFn(),
  component: AdminLayout,
});

interface Session {
  authenticated: boolean;
  user: { username: string; role: "admin" | "staff" } | null;
}

const NAV_ITEMS = [
  { to: "/admin" as const, label: "Overview", exact: true },
  { to: "/admin/bookings" as const, label: "Bookings" },
  { to: "/admin/billing" as const, label: "Billing" },
  { to: "/admin/services" as const, label: "Services" },
  { to: "/admin/gallery" as const, label: "Gallery" },
];

function AdminLayout() {
  const session = Route.useLoaderData();
  const router = useRouter();
  const queryClient = useQueryClient();

  const refreshAll = () => {
    void router.invalidate();
    void queryClient.invalidateQueries({ queryKey: queryKeys.gallery });
    void queryClient.invalidateQueries({ queryKey: queryKeys.menu });
    void queryClient.invalidateQueries({ queryKey: queryKeys.adminBookings });
    void queryClient.invalidateQueries({ queryKey: queryKeys.bills });
    void queryClient.invalidateQueries({ queryKey: queryKeys.users });
  };

  if (!session.authenticated || !session.user) {
    return <LoginScreen onLogin={refreshAll} />;
  }

  return <AdminShell user={session.user} onRefresh={refreshAll} />;
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const login = useMutation({
    mutationFn: (input: { username: string; password: string }) => loginFn({ data: input }),
    onSuccess: (result) => {
      if (result.ok) {
        setError("");
        onLogin();
      } else {
        setError("Incorrect username or password.");
      }
    },
    onError: (cause) =>
      // Surface config problems (empty/missing SESSION_SECRET) instead of a generic
      // retry message — "try again" is useless when the server can't read the secret.
      setError(
        cause instanceof Error && cause.message.startsWith("Missing environment variable")
          ? cause.message
          : "Login failed. Please try again.",
      ),
  });

  return (
    <div className="admin-theme flex min-h-screen items-center justify-center bg-background px-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate({ username: username.trim(), password });
        }}
        className="admin-card w-full max-w-sm !p-8 shadow-sm"
      >
        <h1 className="admin-h1 mb-1">Tune Up Admin</h1>
        <p className="admin-muted mb-6">Sign in with your username and password.</p>

        <label htmlFor="admin-username" className="admin-label">
          Username
        </label>
        <input
          id="admin-username"
          type="text"
          autoFocus
          required
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="admin-input mb-4"
          placeholder="e.g. manager"
        />

        <label htmlFor="admin-password" className="admin-label">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="admin-input mb-4"
          placeholder="••••••••"
        />

        {error ? (
          <p className="mb-4 text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={login.isPending}
          className="admin-btn admin-btn-primary w-full !py-2.5"
        >
          {login.isPending ? "Signing in…" : "Sign In"}
        </button>
      </form>
    </div>
  );
}

function AdminShell({
  user,
  onRefresh,
}: {
  user: NonNullable<Session["user"]>;
  onRefresh: () => void;
}) {
  const logout = useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: onRefresh,
  });

  return (
    <div className="admin-theme bg-background">
      <header className="sticky top-0 z-30 border-b border-outline-variant/60 bg-surface-lowest/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Link to="/admin" className="text-sm font-bold tracking-tight text-on-surface">
            Tune Up <span className="text-primary">Admin</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact === true }}
                activeProps={{ className: "admin-nav-link admin-nav-link-active" }}
                className="admin-nav-link"
              >
                {item.label}
              </Link>
            ))}
            {user.role === "admin" ? (
              <Link
                to="/admin/users"
                activeProps={{ className: "admin-nav-link admin-nav-link-active" }}
                className="admin-nav-link"
              >
                Users
              </Link>
            ) : null}
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-on-surface-variant sm:inline">
              {user.username} · {user.role}
            </span>
            <button
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="admin-btn !py-1.5"
            >
              {logout.isPending ? "Logging out…" : "Log out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
