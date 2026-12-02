import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { ThemeToggle } from "./ThemeToggle";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function navClass({ isActive }: { isActive: boolean }) {
  return `rounded-lg px-3 py-1.5 text-sm font-medium ${
    isActive ? "bg-surface-2 text-ink" : "text-link hover:underline"
  }`;
}

export function Layout() {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <ScrollToTop />
      <div
        role="note"
        className="border-b border-warn-line bg-warn-bg px-4 py-2 text-center text-xs text-warn-fg"
      >
        Portfolio demo: every vessel, trip and reading is simulated.{" "}
        <a
          className="underline"
          href="https://github.com/Don0909/vessel-data-dashboard"
          target="_blank"
          rel="noreferrer"
        >
          See how the data is generated
        </a>
        .
      </div>
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <p className="font-display text-xl font-extrabold tracking-tight text-ink">
            <Link to="/">Vessel Data Dashboard</Link>
          </p>
          <nav aria-label="Main" className="flex items-center gap-2">
            <NavLink to="/" end className={navClass}>
              Fleet
            </NavLink>
            <NavLink to="/trips" className={navClass}>
              Trips
            </NavLink>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted">
        Times are Iceland time (UTC). Map data © OpenStreetMap contributors.
      </footer>
    </div>
  );
}
