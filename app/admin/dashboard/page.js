"use client";

import Link from "next/link";
import { useAuth } from "../../../hooks/useAuth";
import { canAccessAdminConsole } from "../../../lib/access-control";

const adminCards = [
  {
    href: "/access-control",
    title: "Access Control",
    description: "Approve roles, manage lockouts, and handle privileged requests.",
    className: "from-rose-500 to-rose-600",
  },
  {
    href: "/activity-logs",
    title: "Activity Logs",
    description: "Review login history, IP addresses, and audit trails.",
    className: "from-orange-500 to-orange-600",
  },
  {
    href: "/admin/setup",
    title: "System Setup",
    description: "Initialize data, manage vendors, and configure system tools.",
    className: "from-blue-500 to-cyan-600",
  },
  {
    href: "/extensions",
    title: "Extensions",
    description: "Manage add-ons and advanced system modules.",
    className: "from-teal-500 to-teal-600",
  },
];

export default function AdminDashboardPage() {
  const { user, loading, logout } = useAuth();
  const adminReady = user && canAccessAdminConsole(user);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="lg:flex lg:min-h-screen">
        <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:gap-8 lg:border-r lg:border-white/10 lg:bg-slate-950/95 lg:px-6 lg:py-8">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-cyan-300">Admin Workspace</p>
            <h2 className="mt-4 text-3xl font-semibold">Smart ERP</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Focused admin tools with clean workspace and no full-width header.
            </p>
          </div>

          <nav className="space-y-3">
            <Link
              href="/admin/dashboard"
              className="block rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white transition hover:border-cyan-400"
            >
              Dashboard
            </Link>
            <Link
              href="/access-control"
              className="block rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-400"
            >
              Access Control
            </Link>
            <Link
              href="/activity-logs"
              className="block rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-400"
            >
              Activity Logs
            </Link>
            <Link
              href="/billing"
              className="block rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-400"
            >
              Billing
            </Link>
          </nav>

          <div className="mt-auto rounded-[1.75rem] border border-white/10 bg-slate-900/80 p-5 text-sm text-slate-300">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Quick action</p>
            <Link
              href="/admin/setup"
              className="mt-4 inline-block rounded-full bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              Open setup
            </Link>
          </div>
        </aside>

        <div className="flex-1 lg:px-10 lg:py-8">
          <div className="border-b border-white/10 pb-6 lg:mb-8 lg:flex lg:items-center lg:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Admin Console</p>
              <h1 className="mt-3 text-4xl font-semibold">Admin dashboard</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
                The admin environment is built around a sidebar workspace and a minimal top strip.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-0">
              <div className="rounded-full border border-white/10 bg-slate-900/80 px-4 py-2 text-sm text-slate-200">
                {loading ? "Loading user..." : user?.email || "Not signed in"}
              </div>
              {!loading && user && (
                <button
                  onClick={logout}
                  className="rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-rose-400"
                >
                  Logout
                </button>
              )}
            </div>
          </div>

          {!loading && user && !adminReady ? (
            <div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-100">
              Admin console access is restricted to approved personnel.
            </div>
          ) : null}

          {adminReady ? (
            <div className="grid gap-6 lg:grid-cols-2">
              {adminCards.map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className="group rounded-[2rem] bg-gradient-to-br from-slate-900/90 to-slate-950 p-8 shadow-2xl shadow-slate-950/20 transition hover:-translate-y-1 hover:shadow-cyan-500/20"
                >
                  <div className={`rounded-3xl ${card.className} p-6 text-white`}>
                    <h2 className="text-2xl font-semibold">{card.title}</h2>
                    <p className="mt-4 text-sm leading-6 text-white/80">{card.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
