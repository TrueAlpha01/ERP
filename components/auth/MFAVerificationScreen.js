"use client";

import { useCallback, useState } from "react";

export default function MFAVerificationScreen({ user, onSuccess, onBack }) {
  const [totpCode, setTotpCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);

  const MAX_ATTEMPTS = 5;
  const isLocked = attempts >= MAX_ATTEMPTS;

  const handleVerifyTOTP = useCallback(async () => {
    if (!totpCode || totpCode.length !== 6) {
      setError("Please enter a valid 6-digit code.");
      return;
    }

    try {
      setIsVerifying(true);
      setError("");

      const response = await fetch("/api/verify-mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: user.uid,
          totpCode,
          type: "totp",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setAttempts(prev => prev + 1);
        setError(result.message || "Invalid authentication code. Please try again.");
        setTotpCode("");
        return;
      }

      // Success
      setAttempts(0);
      if (onSuccess) {
        await onSuccess(user.uid, user.email);
      }
    } catch (error) {
      setAttempts(prev => prev + 1);
      setError("Verification failed. Please try again.");
      console.error("MFA verification error:", error);
    } finally {
      setIsVerifying(false);
    }
  }, [totpCode, user, onSuccess]);

  const handleVerifyBackupCode = useCallback(async () => {
    if (!backupCode || backupCode.length < 8) {
      setError("Please enter a valid backup code.");
      return;
    }

    try {
      setIsVerifying(true);
      setError("");

      const response = await fetch("/api/verify-mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: user.uid,
          backupCode,
          type: "backup",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setAttempts(prev => prev + 1);
        setError(result.message || "Invalid backup code. Please try again.");
        setBackupCode("");
        return;
      }

      // Success
      setAttempts(0);
      if (onSuccess) {
        await onSuccess(user.uid, user.email);
      }
    } catch (error) {
      setAttempts(prev => prev + 1);
      setError("Verification failed. Please try again.");
      console.error("MFA backup code verification error:", error);
    } finally {
      setIsVerifying(false);
    }
  }, [backupCode, user, onSuccess]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-slate-900 to-slate-800 px-4 py-10 text-white flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-blue-500/30 bg-slate-900/90 p-8 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center">
            <svg className="h-6 w-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold">Two-Factor Authentication</h2>
          <p className="mt-2 text-sm text-slate-400">Welcome, {user.name}</p>
        </div>

        {isLocked ? (
          <div className="mt-6 rounded-xl border border-red-500/40 bg-red-500/15 p-4 text-center">
            <p className="text-sm text-red-200">
              Too many failed attempts. Please try again later.
            </p>
            <button
              onClick={onBack}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <>
            {!useBackupCode ? (
              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300">
                    Enter your authenticator code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    maxLength="6"
                    disabled={isVerifying}
                    className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-center text-2xl tracking-widest text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                  />
                </div>

                {error ? (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-3 text-sm text-red-200">
                    {error}
                    {attempts > 0 && (
                      <p className="mt-1 text-xs text-red-300">
                        Attempts: {attempts}/{MAX_ATTEMPTS}
                      </p>
                    )}
                  </div>
                ) : null}

                <button
                  onClick={handleVerifyTOTP}
                  disabled={isVerifying || totpCode.length !== 6}
                  className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {isVerifying ? "Verifying..." : "Verify"}
                </button>

                <button
                  type="button"
                  onClick={() => setUseBackupCode(true)}
                  className="w-full text-sm text-blue-400 transition hover:text-blue-300"
                >
                  Use backup code instead
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300">
                    Enter your backup code
                  </label>
                  <input
                    type="text"
                    value={backupCode}
                    onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                    placeholder="XXXX-XXXX-XXXX"
                    disabled={isVerifying}
                    className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-center text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50 font-mono"
                  />
                </div>

                {error ? (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/15 p-3 text-sm text-red-200">
                    {error}
                    {attempts > 0 && (
                      <p className="mt-1 text-xs text-red-300">
                        Attempts: {attempts}/{MAX_ATTEMPTS}
                      </p>
                    )}
                  </div>
                ) : null}

                <button
                  onClick={handleVerifyBackupCode}
                  disabled={isVerifying || backupCode.length < 8}
                  className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {isVerifying ? "Verifying..." : "Verify Backup Code"}
                </button>

                <button
                  type="button"
                  onClick={() => setUseBackupCode(false)}
                  className="w-full text-sm text-blue-400 transition hover:text-blue-300"
                >
                  Use authenticator code instead
                </button>
              </div>
            )}

            <button
              onClick={onBack}
              disabled={isVerifying}
              className="mt-6 w-full rounded-lg border border-slate-600 px-4 py-3 font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              Back to Login
            </button>
          </>
        )}
      </div>
    </div>
  );
}
