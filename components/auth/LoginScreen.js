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
  normalizeAccessStatus,
  normalizeRole,
} from "../../lib/access-control";
import { useAuth } from "../../hooks/useAuth";
import { getClientSessionMetadata } from "../../lib/client-session";
import { ensureSessionPersistence } from "../../lib/auth-session";

function getDestinationForUser(user) {
  if (!user) {
    return "/login";
  }

  if (user.accessStatus && user.accessStatus !== ACCESS_STATUS.ACTIVE) {
    return "/access-pending";
  }

  if (user.role === ROLES.VENDOR) {
    return "/vendor/dashboard";
  }

  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.ADMIN) {
    return "/admin/dashboard";
  }

  return "/employee";
}

function getPortalDestination(portal) {
  switch (portal) {
    case "client":
      return "/client";
    case "employee":
      return "/employee";
    case "vendor":
      return "/vendor/dashboard";
    case "admin":
      return "/admin/dashboard";
    default:
      return null;
  }
}

function getPortalLabel(portal) {
  switch (portal) {
    case "client":
      return "Client Login";
    case "employee":
      return "Employee Login";
    case "vendor":
      return "Vendor Login";
    case "admin":
      return "Admin Login";
    default:
      return "Public Login";
  }
}

function getNoticeMessage(notice) {
  switch (notice) {
    case "user-locked":
      return "This account is locked. Please contact your administrator.";
    case "org-locked":
      return "This organization is locked. Please contact your administrator.";
    case "session-expired":
      return "Your session expired due to inactivity. Please sign in again.";
    default:
      return "";
  }
}

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [portal, setPortal] = useState("public");
  const router = useRouter();
  const { user, loading: authLoading } = useAuth({ requireAuth: false });

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    const portalDestination = getPortalDestination(portal);
    router.replace(portalDestination || getDestinationForUser(user));
  }, [authLoading, portal, router, user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setPortal(params.get("portal") || "public");
    setNotice(getNoticeMessage(params.get("notice")));
  }, []);

  const handleLogin = useCallback(
    async (event) => {
      event.preventDefault();

      if (!email.trim() || !password) {
        setError("Please enter your email and password.");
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
        const resolvedRole = normalizeRole(userRecord.role) || ROLES.WAREHOUSE;
        const accessStatus =
          normalizeAccessStatus(userRecord.accessStatus) ||
          (resolvedRole === ROLES.PENDING
            ? ACCESS_STATUS.PENDING_APPROVAL
            : ACCESS_STATUS.ACTIVE);

        if (userRecord.accountLocked || accessStatus === ACCESS_STATUS.LOCKED) {
          await signOut(auth);
          router.replace("/login?notice=user-locked");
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
              loginAddress: "/login",
            }),
          }),
        });

        const portalDestination = getPortalDestination(portal);
        router.replace(
          portalDestination ||
            getDestinationForUser({
              ...userRecord,
              role: resolvedRole,
              accessStatus,
            })
        );
      } catch (loginError) {
        const code = loginError?.code || "";

        if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
          setError("Invalid email or password.");
        } else if (code === "auth/user-not-found") {
          setError("No account was found for that email.");
        } else {
          setError(loginError?.message || "Login failed. Please try again.");
        }
      } finally {
        setIsLoading(false);
      }
    },
    [email, password, portal, router]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-slate-700 bg-slate-900/85 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">{getPortalLabel(portal)}</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">Welcome back</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-300">
              Sign in to the portal you opened. Super-admin access stays separate from client, employee, and vendor sign-in paths.
            </p>

            <div className="mt-8 grid gap-3 md:grid-cols-2">
              <Link
                href="/client"
                className="rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-4 transition hover:border-cyan-400 hover:bg-cyan-500/15"
              >
                <p className="text-sm uppercase tracking-[0.2em] text-cyan-300">Client Portal</p>
                <p className="mt-2 text-sm text-slate-300">Customer licenses, contracts, and tracking.</p>
              </Link>
              <Link
                href="/signup"
                className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 transition hover:border-emerald-400 hover:bg-emerald-500/15"
              >
                <p className="text-sm uppercase tracking-[0.2em] text-emerald-300">Create Account</p>
                <p className="mt-2 text-sm text-slate-300">Request access for a new user.</p>
              </Link>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-700 bg-slate-900/85 p-8 shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Portal Login</h2>
                <p className="mt-2 text-sm text-slate-400">Use the portal-specific login path you opened.</p>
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
                <label className="mb-2 block text-sm font-medium text-slate-300">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">Password</label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Your password"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(event) => setShowPassword(event.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-cyan-400 focus:ring-cyan-400"
                />
                Show password
              </label>

              <button
                type="submit"
                disabled={isLoading || authLoading}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 font-semibold text-white transition hover:from-cyan-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Signing in..." : "Login"}
              </button>

              <Link href="/forgot-password" className="inline-flex text-sm text-cyan-300 transition hover:text-cyan-200">
                Forgot Password?
              </Link>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}





