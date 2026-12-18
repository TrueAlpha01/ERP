"use client";

import Link from "next/link";
import { useAuth } from "../../hooks/useAuth";
import { getRoleLabel } from "../../lib/access-control";

export default function AccessPendingPage() {
  const { user, loading } = useAuth();
  const requestedRole = user?.requestedRole || user?.role || "pending";
  const accessStatusLabel = String(user?.accessStatus || "pending").replace(/_/g, " ");

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Checking approval status...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white p-6">
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-700 bg-slate-900/80 p-8 shadow-2xl">
        <p className="text-sm uppercase tracking-[0.3em] text-amber-300">
          Approval Required
        </p>
        <h1 className="mt-3 text-4xl font-bold">Account Awaiting Approval</h1>
        <p className="mt-4 text-slate-300">
          Your account is in the company approval queue. Access to protected
          modules will remain locked until the system administrator approves
          your requested role.
        </p>

        <div className="mt-8 grid gap-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-6 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Account
            </p>
            <p className="mt-2 text-lg font-semibold">{user?.email || "Unknown"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Requested Role
            </p>
            <p className="mt-2 text-lg font-semibold">
              {getRoleLabel(requestedRole)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Access Status
            </p>
            <p className="mt-2 text-lg font-semibold capitalize">
              {accessStatusLabel}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Hierarchy Note
            </p>
            <p className="mt-2 text-lg font-semibold">
              {user?.hierarchyNote || "No note provided"}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-blue-600 px-5 py-3 font-semibold transition hover:bg-blue-500"
          >
            Back to Login
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-600 px-5 py-3 font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
