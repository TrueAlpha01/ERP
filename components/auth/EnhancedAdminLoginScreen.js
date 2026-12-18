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
    case "failed-attempts":
      return "Account locked due to multiple failed login attempts. Try again later.";
    default:
      return "";
  }
}

export default function EnhancedAdminLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ipAddress, setIpAddress] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNotice(getNoticeMessage(params.get("notice")));
    
    // Fetch IP address
    fetch("https://api.ipify.org?format=json")
      .then((res) => res.json())
      .then((data) => setIpAddress(data.ip))
      .catch(() => setIpAddress("unknown"));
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

        // Check failed attempts
        if (userRecord.failedLoginAttempts >= 5) {
          await signOut(auth);
          router.replace("/admin/enhanced-login?notice=failed-attempts");
          return;
        }

        if (userRecord.accountLocked || accessStatus === ACCESS_STATUS.LOCKED) {
          await signOut(auth);
          router.replace("/admin/enhanced-login?notice=user-locked");
          return;
        }

        // Log the successful login attempt
        try {
          await fetch("/api/admin-login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              uid: credential.user.uid,
              email: credential.user.email,
              phone: userRecord.phone || "",
              ipAddress,
              rememberMe,
              loginType: "enhanced-admin",
              ...getClientSessionMetadata({
                loginAddress: "/admin/enhanced-login",
              }),
            }),
          });
        } catch (trackError) {
          console.warn("Login tracking error:", trackError);
        }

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
    [email, password, router, ipAddress, rememberMe]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-950 via-slate-900 to-slate-800 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-purple-500/30 bg-purple-500/10 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-purple-300">Admin Portal</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">Admin Access</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-200">
              Enhanced security login for approved administrators. Your login activities are monitored.
            </p>

            <div className="mt-8 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
                <p className="font-semibold text-white">🔒 Security Features</p>
                <ul className="mt-3 space-y-2 text-xs">
                  <li>✓ IP address tracking</li>
                  <li>✓ Failed attempt detection</li>
                  <li>✓ Session monitoring</li>
                  <li>✓ Activity logging</li>
                </ul>
              </div>

              <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 p-6 text-sm text-slate-300">
                <p className="font-semibold text-purple-200">Need Super Admin Access?</p>
                <p className="mt-2 text-xs">
                  Super administrators use a separate secure portal with additional protections.
                </p>
                <Link
                  href="/superadmin/login"
                  className="mt-3 inline-flex text-purple-300 transition hover:text-purple-200 text-xs font-semibold"
                >
                  Super Admin Portal →
                </Link>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-700 bg-slate-900/85 p-8 shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Sign in as Admin</h2>
                <p className="mt-2 text-sm text-slate-400">Use your admin account to continue.</p>
              </div>

              {notice ? (
                <div className="rounded-xl border border-purple-500/40 bg-purple-500/10 p-4 text-sm text-purple-100">
                  {notice}
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-red-500/50 bg-red-500/15 p-4 text-sm font-medium text-red-200">
                  {error}
                </div>
              ) : null}

              <div>
                <label className="block text-sm font-medium text-slate-300">Admin Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  disabled={isLoading}
                  className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300">Password</label>
                <div className="relative mt-2">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800"
                />
                <span className="text-sm text-slate-400">Remember this device</span>
              </label>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-purple-600 px-4 py-3 font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
              >
                {isLoading ? "Signing in..." : "Sign In"}
              </button>

              <div className="flex gap-2 pt-2 text-xs text-slate-500">
                <span>IP: {ipAddress || "detecting..."}</span>
              </div>

              <div className="pt-4 text-center text-sm text-slate-400">
                <span>Not an admin? </span>
                <Link href="/login" className="text-blue-400 transition hover:text-blue-300">
                  User Login
                </Link>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
