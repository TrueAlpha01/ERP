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
import { getClientSessionMetadata } from "../../lib/client-session";
import { ensureSessionPersistence } from "../../lib/auth-session";
import MFAVerificationScreen from "./MFAVerificationScreen";

function getNoticeMessage(notice) {
  switch (notice) {
    case "user-locked":
      return "This super admin account is locked. Contact system authority.";
    case "not-superadmin":
      return "Only Super Admin accounts can access this portal.";
    case "mfa-required":
      return "Multi-factor authentication required for super admin access.";
    case "session-expired":
      return "Your session expired due to inactivity. Please sign in again.";
    default:
      return "";
  }
}

export default function SuperAdminLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingUser, setPendingUser] = useState(null);
  const [showMFA, setShowMFA] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNotice(getNoticeMessage(params.get("notice")));
  }, []);

  const completeSuperAdminLogin = useCallback(async (uid, userEmail, userRecord) => {
    try {
      await fetch("/api/track-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid,
          email: userEmail,
          phone: userRecord.phone || "",
          loginType: "superadmin",
          ...getClientSessionMetadata({
            loginAddress: "/superadmin/login",
          }),
        }),
      });

      router.replace("/superadmin/dashboard");
    } catch (trackError) {
      console.error("Login tracking error:", trackError);
      // Still proceed to dashboard even if tracking fails
      router.replace("/superadmin/dashboard");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  const handleLogin = useCallback(
    async (event) => {
      event.preventDefault();

      if (!email.trim() || !password) {
        setError("Please enter your super admin email and password.");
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
            "Your super admin profile is missing from Firestore. Ask an existing super admin to sync the user record, or repair the profile with admin credentials."
          );
          return;
        }

        // Verify Super Admin role
        if (normalizeRole(userRecord.role) !== ROLES.SUPER_ADMIN) {
          await signOut(auth);
          router.replace("/superadmin/login?notice=not-superadmin");
          return;
        }

        const accessStatus =
          normalizeAccessStatus(userRecord.accessStatus) || ACCESS_STATUS.ACTIVE;

        // Check if account is locked
        if (userRecord.accountLocked || accessStatus === ACCESS_STATUS.LOCKED) {
          await signOut(auth);
          router.replace("/superadmin/login?notice=user-locked");
          return;
        }

        // Check if access is active
        if (accessStatus !== ACCESS_STATUS.ACTIVE) {
          await signOut(auth);
          router.replace("/superadmin/login?notice=session-expired");
          return;
        }

        // Store pending user for MFA verification
        setPendingUser({
          uid: credential.user.uid,
          email: credential.user.email,
          name: userRecord.name || "Super Admin",
          mfaEnabled: userRecord.mfaEnabled || false,
        });

        // If MFA is enabled, show MFA screen
        if (userRecord.mfaEnabled) {
          setShowMFA(true);
        } else {
          // Direct login without MFA
          await completeSuperAdminLogin(credential.user.uid, credential.user.email, userRecord);
        }
      } catch (loginError) {
        const code = loginError?.code || "";

        if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
          setError("Invalid super admin email or password.");
        } else if (code === "auth/user-not-found") {
          setError("No super admin account found for that email.");
        } else {
          setError(loginError?.message || "Super admin login failed. Please try again.");
        }
        setIsLoading(false);
      }
    },
    [email, password, router, completeSuperAdminLogin]
  );

  const handleMFASuccess = async (uid, email) => {
    const userRecord = (await getDocument(`users/${uid}`)) || {};
    await completeSuperAdminLogin(uid, email, userRecord);
  };

  if (showMFA && pendingUser) {
    return (
      <MFAVerificationScreen
        user={pendingUser}
        onSuccess={handleMFASuccess}
        onBack={() => {
          setShowMFA(false);
          setPendingUser(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-950 via-slate-900 to-slate-800 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-red-500/30 bg-red-500/10 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-red-300">System Authority</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">Super Admin Portal</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-200">
              Restricted access for the primary system authority. All activities are monitored and logged.
            </p>
            <div className="mt-8 rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-sm text-slate-300">
              <p className="font-semibold text-red-200">🔐 Enhanced Security</p>
              <ul className="mt-3 space-y-2 text-xs">
                <li>• Multi-factor authentication required</li>
                <li>• All actions logged and monitored</li>
                <li>• IP address tracking enabled</li>
                <li>• Session timeout: 5 minutes</li>
              </ul>
            </div>
          </section>

          <section className="rounded-3xl border border-red-700 bg-slate-900/85 p-8 shadow-2xl">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">System Access</h2>
                <p className="mt-2 text-sm text-slate-400">Super admin authentication required.</p>
              </div>

              {notice ? (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
                  {notice}
                </div>
              ) : null}

              {error ? (
                <div className="rounded-xl border border-red-500/50 bg-red-500/15 p-4 text-sm font-medium text-red-200">
                  {error}
                </div>
              ) : null}

              <div>
                <label className="block text-sm font-medium text-slate-300">Super Admin Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  disabled={isLoading}
                  className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white placeholder-slate-500 focus:border-red-500 focus:outline-none disabled:opacity-50"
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
                    className="w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white placeholder-slate-500 focus:border-red-500 focus:outline-none disabled:opacity-50"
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

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-red-600 px-4 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {isLoading ? "Authenticating..." : "Access System"}
              </button>

              <div className="pt-4 text-center text-sm text-slate-400">
                <Link href="/admin/login" className="text-blue-400 transition hover:text-blue-300">
                  Admin Login
                </Link>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
