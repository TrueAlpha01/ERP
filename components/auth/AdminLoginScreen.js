"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth } from "../../lib/firebaseClient";
import { getDocument } from "../../lib/firestore-store";
import {
  ACCESS_STATUS,
  ROLES,
  canAccessAdminConsole,
  normalizeAccessStatus,
  normalizeRole,
} from "../../lib/access-control";
import { getClientSessionMetadata } from "../../lib/client-session";
import { ensureSessionPersistence } from "../../lib/auth-session";

function getNoticeMessage(notice) {
  switch (notice) {
    case "user-locked":
      return "This account is locked. Please contact your administrator.";
    case "pending":
      return "Your admin request is pending approval.";
    case "session-expired":
      return "Your session expired due to inactivity. Please sign in again.";
    default:
      return "";
  }
}

export default function AdminLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNotice(getNoticeMessage(params.get("notice")));
  }, []);

  const handleLogin = useCallback(
    async (event) => {
      event.preventDefault();

      if (!email.trim() || !password) {
        setError("Please enter your admin email and password.");
        return;
      }

      try {
        setIsLoading(true);
        setError("");

        await ensureSessionPersistence();

        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );
        const userRecord = (await getDocument(`users/${credential.user.uid}`)) || {};
        if (Object.keys(userRecord).length === 0) {
          await signOut(auth);
          setError(
            "Your admin profile is missing from Firestore. Ask a super admin to sync the user record for this account."
          );
          return;
        }
        const resolvedRole = normalizeRole(userRecord.role) || ROLES.WAREHOUSE;
        const accessStatus =
          normalizeAccessStatus(userRecord.accessStatus) ||
          (resolvedRole === ROLES.PENDING
            ? ACCESS_STATUS.PENDING_APPROVAL
            : ACCESS_STATUS.ACTIVE);

        if (userRecord.accountLocked || accessStatus === ACCESS_STATUS.LOCKED) {
          await signOut(auth);
          router.replace("/admin/login?notice=user-locked");
          return;
        }

        await fetch("/api/track-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: credential.user.uid,
            email: credential.user.email,
            phone: userRecord.phone || "",
            ...getClientSessionMetadata({
              loginAddress: "/admin/login",
            }),
          }),
        });

        if (accessStatus !== ACCESS_STATUS.ACTIVE) {
          router.replace("/access-pending");
          return;
        }

        if (!canAccessAdminConsole({ ...userRecord, role: resolvedRole, accessStatus })) {
          await signOut(auth);
          setError("This page is only for approved admin accounts.");
          return;
        }

        router.replace("/admin/dashboard");
      } catch (loginError) {
        const code = loginError?.code || "";

        if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
          setError("Invalid admin email or password.");
        } else if (code === "auth/user-not-found") {
          setError("No admin account was found for that email.");
        } else {
          setError(loginError?.message || "Admin login failed. Please try again.");
        }
      } finally {
        setIsLoading(false);
      }
    },
    [email, password, router]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-amber-300">Admin Access</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">Admin Login</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-200">
              This page is only for approved administrative users.
            </p>
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
              <p className="font-semibold text-white">Need admin access?</p>
              <p className="mt-2">
                Submit an admin request and wait for the top admin to approve it.
              </p>
              <Link href="/admin/signup" className="mt-4 inline-flex text-amber-200 transition hover:text-amber-100">
                Request Admin Access
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-700 bg-slate-900/85 p-8 shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Sign in as Admin</h2>
                <p className="mt-2 text-sm text-slate-400">Use your admin account to continue.</p>
              </div>

              {notice ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
                  {notice}
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
                  {error}
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">Admin Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@company.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">Password</label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Admin password"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(event) => setShowPassword(event.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-amber-400 focus:ring-amber-400"
                />
                Show password
              </label>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 font-semibold text-white transition hover:from-amber-400 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Signing in..." : "Admin Login"}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
                <Link href="/login" className="text-cyan-300 transition hover:text-cyan-200">
                  Back to Public Login
                </Link>
                <Link href="/forgot-password" className="text-cyan-300 transition hover:text-cyan-200">
                  Forgot Password?
                </Link>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}








