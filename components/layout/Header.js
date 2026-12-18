"use client";

import { useAuth } from "../../hooks/useAuth";
import { auth } from "../../services/firebase";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";

export default function Header() {
  const { user } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    try {
      await signOut(auth);
      router.replace("/login");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  }

  return (
    <header className="h-14 border-b border-neutral-800 flex items-center justify-between px-6 text-sm">
      <span className="font-medium">Dashboard</span>
      <div className="flex items-center gap-4">
        <span className="text-neutral-400">{user?.email || "Loading..."}</span>
        <button
          onClick={handleLogout}
          className="px-3 py-1.5 text-xs border border-neutral-700 rounded hover:bg-neutral-800 transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
