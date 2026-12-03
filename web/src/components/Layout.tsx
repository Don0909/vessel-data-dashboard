import { useEffect, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

const iconClass = "size-4 shrink-0 fill-none stroke-current stroke-[1.6]";

const NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    label: "Fleet",
    end: true,
    icon: (
      <svg aria-hidden="true" viewBox="0 0 16 16" className={iconClass}>
        <path d="M2 11h12l-2 3H4z" />
        <path d="M7.5 2v8H3.5z" />
        <path d="M9 4v6h3.5z" />
      </svg>
    ),
  },
  {
    to: "/trips",
    label: "Trips",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 16 16" className={iconClass}>
        <path d="M3 13c2-6 8-3 10-10" />
        <circle cx="3" cy="13" r="1.2" />
        <circle cx="13" cy="3" r="1.2" />
      </svg>
    ),
  },
  {
    to: "/alerts",
    label: "Alerts",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 16 16" className={iconClass}>
        <path d="M4 11V7a4 4 0 0 1 8 0v4l1.5 1.5h-11z" />
        <path d="M6.5 14a1.5 1.5 0 0 0 3 0" />
      </svg>
    ),
  },
  {
    to: "/helm",
    label: "Helm",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 16 16" className={iconClass}>
        <circle cx="8" cy="8" r="5.5" />
        <circle cx="8" cy="8" r="1.5" />
        <path d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15" />
      </svg>
    ),
  },
];

function navClass({ isActive }: { isActive: boolean }) {
  return `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
  }`;
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2 text-ink">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6">
        <rect width="24" height="24" rx="6" className="fill-surface-2" />
        <path d="M5 15c2.5-2 4.5-2 7 0s4.5 2 7 0" className="fill-none stroke-accent stroke-2" />
        <path d="M5 10c2.5-2 4.5-2 7 0s4.5 2 7 0" className="fill-none stroke-muted stroke-2" />
      </svg>
      <span className="text-lg font-bold tracking-tight">Logn</span>
      <span className="text-xs font-medium text-muted">Fleet console</span>
    </Link>
  );
}

function Nav({ className }: { className: string }) {
  return (
    <nav aria-label="Main" className={className}>
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
          {item.icon}
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <ScrollToTop />
      <div
        role="note"
        className="border-b border-warn-line bg-warn-bg px-4 py-2 text-center text-xs text-warn-fg"
      >
        Portfolio demo: Logn is not a real product, and every vessel, trip and reading is simulated.{" "}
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

      <div className="lg:flex">
        {/* Wide screens get a sidebar; phones and tablets a compact bar on top. */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex lg:min-h-[calc(100vh-2.25rem)]">
          <div className="px-4 py-5">
            <Brand />
          </div>
          <Nav className="flex flex-col gap-1 px-3" />
          <p className="mt-auto px-5 py-5 text-xs text-muted">
            Faxaflói, Iceland · November 2026
            <br />
            Times are Iceland time (UTC).
          </p>
        </aside>

        <header className="border-b border-line bg-surface lg:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Brand />
            <Nav className="flex items-center gap-1" />
          </div>
        </header>

        <div className="min-w-0 flex-1">
          <main className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
            <Outlet />
          </main>
          <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs text-muted lg:px-8">
            Map data © OpenStreetMap contributors.
            <span className="lg:hidden"> Times are Iceland time (UTC).</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
