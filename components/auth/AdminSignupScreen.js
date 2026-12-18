"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../lib/firebaseClient";
import { createDocument, setDocument } from "../../lib/firestore-store";
import { getClientSessionMetadata } from "../../lib/client-session";
import { ensureSessionPersistence } from "../../lib/auth-session";
import {
  ACCESS_STATUS,
  ROLES,
  REQUEST_TYPES,
  createPendingAccessProfile,
} from "../../lib/access-control";

export default function AdminSignupScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();

      if (!email.trim() || !password || !phone.trim() || !fullName.trim() || !reason.trim()) {
        setError("Please complete all required fields.");
        return;
      }

      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }

      try {
        setIsLoading(true);
        setError("");

        await ensureSessionPersistence();

        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );

        const timestamp = new Date().toISOString();
        const pendingProfile = createPendingAccessProfile({
          email: credential.user.email,
          phone: phone.trim(),
          requestedRole: ROLES.ADMIN,
          hierarchyNote: reason,
        });

        await setDocument(
          `users/${credential.user.uid}`,
          {
            ...pendingProfile,
            uid: credential.user.uid,
            displayName: fullName.trim(),
            organizationName: organizationName.trim(),
            role: ROLES.PENDING,
            requestedRole: ROLES.ADMIN,
            accessStatus: ACCESS_STATUS.PENDING_APPROVAL,
            updatedAt: timestamp,
          },
          { merge: true }
        );

        await createDocument("access_requests", {
          type: REQUEST_TYPES.ACCOUNT_ACCESS,
          requesterUid: credential.user.uid,
          requesterEmail: credential.user.email,
          requestedRole: ROLES.ADMIN,
          hierarchyNote: reason.trim(),
          organizationName: organizationName.trim(),
          status: ACCESS_STATUS.PENDING_APPROVAL,
          submittedAt: timestamp,
          updatedAt: timestamp,
          ...getClientSessionMetadata({
            loginAddress: "/admin/signup",
          }),
        });

        try {
          await fetch("/api/register-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              uid: credential.user.uid,
              email: credential.user.email,
              phone: phone.trim(),
              role: ROLES.PENDING,
              requestedRole: ROLES.ADMIN,
              accessStatus: ACCESS_STATUS.PENDING_APPROVAL,
              hierarchyNote: reason.trim(),
              approvedPermissions: [],
              ...getClientSessionMetadata({
                loginAddress: "/admin/signup",
              }),
            }),
          });
        } catch (syncError) {
          console.warn("Admin request sync failed:", syncError);
        }

        router.push("/access-pending");
      } catch (submitError) {
        setError(submitError.message || "Admin request failed.");
      } finally {
        setIsLoading(false);
      }
    },
    [email, fullName, organizationName, password, phone, reason, router]
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-8 shadow-2xl">
            <p className="text-sm uppercase tracking-[0.35em] text-amber-300">Admin Request</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">Request Admin Access</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-200">
              Fill out this form to request an admin account. Your credentials will stay pending until the top admin approves them.
            </p>
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
              <p className="font-semibold text-white">Approval flow</p>
              <p className="mt-2">
                1. Submit the request.
                <br />
                2. Wait for super-admin review.
                <br />
                3. Access the admin portal only after approval.
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="text-2xl font-semibold">Admin Signup Request</h2>
                <p className="mt-2 text-sm text-slate-400">This does not grant access until approved.</p>
              </div>

              {error ? (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
                  {error}
                </div>
              ) : null}

              <input
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Admin email"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone number"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />
              <input
                type="text"
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                placeholder="Organization or company name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Why do you need admin access?"
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 outline-none transition focus:border-amber-400"
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 font-semibold text-white transition hover:from-amber-400 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? "Submitting..." : "Submit Admin Request"}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
                <Link href="/admin/login" className="text-amber-200 transition hover:text-amber-100">
                  Back to Admin Login
                </Link>
                <Link href="/login" className="text-cyan-300 transition hover:text-cyan-200">
                  Public Login
                </Link>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}







