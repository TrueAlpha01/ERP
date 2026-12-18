"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth } from "../../lib/firebaseClient";
import {
  createDocument,
  getCollectionDocuments,
  getDocument,
  setDocument,
} from "../../lib/firestore-store";
import {
  ACCESS_STATUS,
  createPendingAccessProfile,
  getRoleLabel,
  REQUEST_TYPES,
  REQUESTABLE_ROLES,
  ROLES,
} from "../../lib/access-control";
import { useAuth } from "../../hooks/useAuth";
import { getClientSessionMetadata } from "../../lib/client-session";
import { ensureSessionPersistence } from "../../lib/auth-session";
import {
  normalizeAccessStatus,
  normalizeRole,
} from "../../lib/access-control";

const AUTH_VARIANTS = {
  LOGIN: "login",
  SIGNUP: "signup",
  ADMIN_LOGIN: "admin-login",
};

function getAuthCopy(variant) {
  switch (variant) {
    case AUTH_VARIANTS.SIGNUP:
      return {
        title: "Create Your Account",
        subtitle:
          "Request access to Smart ERP with your company role and reporting line.",
        submitLabel: "Create Account",
      };
    case AUTH_VARIANTS.ADMIN_LOGIN:
      return {
        title: "Admin Login",
        subtitle:
          "Reserved for approved administrators and the top-level system authority.",
        submitLabel: "Login as Admin",
      };
    default:
      return {
        title: "Login",
        subtitle: "Sign in to continue to billing, inventory, and operations.",
        submitLabel: "Login",
      };
  }
}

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

function getAuthLinks(variant) {
  const links = [
    { href: "/login", label: "User Login" },
    { href: "/signup", label: "Sign Up" },
    { href: "/client", label: "Client Portal" },
  ];

  return links.filter((link) => {
    if (variant === AUTH_VARIANTS.LOGIN) {
      return link.href !== "/login";
    }

    if (variant === AUTH_VARIANTS.SIGNUP) {
      return link.href !== "/signup";
    }

    return true;
  });
}

export default function AuthScreen({ variant = AUTH_VARIANTS.LOGIN }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [requestedRole, setRequestedRole] = useState(ROLES.WAREHOUSE);
  const [hierarchyNote, setHierarchyNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const { user, loading: authLoading } = useAuth({ requireAuth: false });
  const authCopy = useMemo(() => getAuthCopy(variant), [variant]);
  const isSignup = variant === AUTH_VARIANTS.SIGNUP;
  const isAdminLogin = variant === AUTH_VARIANTS.ADMIN_LOGIN;
  const signupRoles = REQUESTABLE_ROLES.filter((roleOption) => roleOption !== ROLES.ADMIN);

  useEffect(() => {
    if (authLoading || !user || isAdminLogin) {
      return;
    }

    router.replace(getDestinationForUser(user));
  }, [authLoading, isAdminLogin, router, user]);

  const trackLogin = useCallback(async (firebaseUser) => {
    try {
      await fetch("/api/track-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          phone: "",
          ...getClientSessionMetadata({
            loginAddress: variant === AUTH_VARIANTS.ADMIN_LOGIN ? "/admin/login" : "/login",
          }),
        }),
      });
    } catch (trackingError) {
      console.warn("Failed to track login:", trackingError);
    }
  }, [variant]);

  const handleLogin = useCallback(async () => {
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    try {
      setIsLoading(true);
      setError("");

        await ensureSessionPersistence();

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const userRecord =
        (await getDocument(`users/${userCredential.user.uid}`)) || {};
      const resolvedRole = normalizeRole(userRecord.role) || ROLES.WAREHOUSE;
      const accessStatus =
        normalizeAccessStatus(userRecord.accessStatus) ||
        (resolvedRole === ROLES.PENDING
          ? ACCESS_STATUS.PENDING_APPROVAL
          : ACCESS_STATUS.ACTIVE);

      if (
        isAdminLogin &&
        ![ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(resolvedRole)
      ) {
        await signOut(auth);
        throw new Error(
          "This admin login is only for approved administrator accounts."
        );
      }

      if (accessStatus !== ACCESS_STATUS.ACTIVE) {
        await trackLogin(userCredential.user);
        router.push("/access-pending");
        return;
      }

      await trackLogin(userCredential.user);
      router.push(
        getDestinationForUser({
          ...userRecord,
          role: resolvedRole,
          accessStatus,
        })
      );
    } catch (loginError) {
      setError(loginError.message || "Login failed. Check your credentials.");
    } finally {
      setIsLoading(false);
    }
  }, [email, isAdminLogin, password, router, trackLogin]);

  const handleRegister = useCallback(async () => {
    if (!email || !password || !phone) {
      setError("Please fill in all fields (email, password, phone)");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (phone.length < 10) {
      setError("Please enter a valid phone number");
      return;
    }

    try {
      setIsLoading(true);
      setError("");

        await ensureSessionPersistence();

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const hasSuperAdmin = (
        await getCollectionDocuments("users", {
          where: {
            field: "role",
            value: ROLES.SUPER_ADMIN,
          },
          limit: 1,
        })
      ).length > 0;
      const timestamp = new Date().toISOString();

      const normalizedEmail = String(userCredential.user.email || '').toLowerCase();
      const isPrimaryOwner =
        normalizedEmail === 'sanjayputta0304@gmail.com' || !hasSuperAdmin;

      if (!hasSuperAdmin) {
        await setDocument(
          `users/${userCredential.user.uid}`,
          {
            email: userCredential.user.email,
            phone: phone.trim(),
            role: ROLES.SUPER_ADMIN,
            primarySuperAdmin: true,
            protectedAccount: true,
            accessStatus: ACCESS_STATUS.ACTIVE,
            approvedPermissions: [],
            hierarchyNote: hierarchyNote.trim(),
            createdAt: timestamp,
            updatedAt: timestamp,
          },
          { merge: true }
        );
      } else if (isPrimaryOwner) {
        await setDocument(
          `users/${userCredential.user.uid}`,
          {
            email: userCredential.user.email,
            phone: phone.trim(),
            role: ROLES.SUPER_ADMIN,
            primarySuperAdmin: true,
            protectedAccount: true,
            accessStatus: ACCESS_STATUS.ACTIVE,
            approvedPermissions: [],
            hierarchyNote: hierarchyNote.trim(),
            createdAt: timestamp,
            updatedAt: timestamp,
          },
          { merge: true }
        );
      } else {
        const pendingProfile = createPendingAccessProfile({
          email: userCredential.user.email,
          phone: phone.trim(),
          requestedRole,
          hierarchyNote,
        });

        await setDocument(`users/${userCredential.user.uid}`, pendingProfile, {
          merge: true,
        });

        await createDocument("access_requests", {
          type: REQUEST_TYPES.ACCOUNT_ACCESS,
          requesterUid: userCredential.user.uid,
          requesterEmail: userCredential.user.email,
          requestedRole,
          hierarchyNote: hierarchyNote.trim(),
          status: ACCESS_STATUS.PENDING_APPROVAL,
          submittedAt: timestamp,
          updatedAt: timestamp,
        });
      }

      try {
        await fetch("/api/register-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: userCredential.user.uid,
            email: userCredential.user.email,
            phone: phone.trim(),
            role: !hasSuperAdmin ? ROLES.SUPER_ADMIN : ROLES.PENDING,
            requestedRole: hasSuperAdmin ? requestedRole : null,
            accessStatus: !hasSuperAdmin
              ? ACCESS_STATUS.ACTIVE
              : ACCESS_STATUS.PENDING_APPROVAL,
            hierarchyNote: hierarchyNote.trim(),
            approvedPermissions: [],
            ...getClientSessionMetadata({
              loginAddress: "/signup",
            }),
          }),
        });
      } catch (syncError) {
        console.warn("User created but sync failed:", syncError);
      }

      if (!hasSuperAdmin) {
        router.push("/admin/dashboard");
        return;
      }

      router.push("/access-pending");
    } catch (registerError) {
      setError(registerError.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  }, [email, hierarchyNote, password, phone, requestedRole, router]);

  const handleKeyPress = useCallback(
    (event) => {
      if (event.key !== "Enter") {
        return;
      }

      if (isSignup) {
        handleRegister();
        return;
      }

      handleLogin();
    },
    [handleLogin, handleRegister, isSignup]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-slate-700 bg-slate-900/85 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">
              Smart ERP
            </p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">
              {authCopy.title}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-300">
              {authCopy.subtitle}
            </p>

            <div className="mt-10 grid gap-4 rounded-2xl border border-slate-700 bg-slate-950/60 p-6 md:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-white">
                  Structured access
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Role requests follow your company hierarchy so access can be
                  approved before protected modules open.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Secure operations
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Billing, inventory, admin setup, and extensions stay gated by
                  account role and approval status.
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/"
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                Home
              </Link>
              {getAuthLinks(variant).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl">
            <h2 className="text-2xl font-semibold text-white">
              {isSignup ? "Sign Up" : authCopy.title}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {isSignup
                ? "Create your account and submit your role request."
                : "Enter your credentials to continue."}
            </p>

            {error && (
              <div className="mt-6 rounded-lg border border-red-500 bg-red-500/15 p-3 text-sm text-red-100">
                {error}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isLoading || authLoading}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white placeholder-slate-400 outline-none transition focus:border-cyan-400 disabled:opacity-60"
              />

              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isLoading || authLoading}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white placeholder-slate-400 outline-none transition focus:border-cyan-400 disabled:opacity-60"
              />

              {isSignup && (
                <>
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    disabled={isLoading || authLoading}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white placeholder-slate-400 outline-none transition focus:border-cyan-400 disabled:opacity-60"
                  />

                  <select
                    value={requestedRole}
                    onChange={(event) => setRequestedRole(event.target.value)}
                    disabled={isLoading || authLoading}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white outline-none transition focus:border-cyan-400 disabled:opacity-60"
                  >
                    {signupRoles.map((roleOption) => (
                      <option key={roleOption} value={roleOption}>
                        Request {getRoleLabel(roleOption)}
                      </option>
                    ))}
                  </select>

                  <textarea
                    placeholder="Hierarchy note or reporting line"
                    value={hierarchyNote}
                    onChange={(event) => setHierarchyNote(event.target.value)}
                    disabled={isLoading || authLoading}
                    rows={4}
                    className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white placeholder-slate-400 outline-none transition focus:border-cyan-400 disabled:opacity-60"
                  />
                </>
              )}
            </div>

            <button
              onClick={isSignup ? handleRegister : handleLogin}
              disabled={isLoading || authLoading}
              className="mt-6 w-full rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 p-3 font-semibold text-white transition hover:from-cyan-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? "Processing..." : authCopy.submitLabel}
            </button>

            {!isSignup && (
              <div className="mt-6 text-center">
                <Link
                  href="/forgot-password"
                  className="text-sm text-cyan-300 transition hover:text-cyan-200"
                >
                  Forgot Password?
                </Link>
              </div>
            )}

            <p className="mt-6 text-center text-xs text-slate-500">
              {isAdminLogin
                ? "Only active admin and super admin accounts can use this page."
                : "Your access level is enforced after authentication."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export { AUTH_VARIANTS };
















