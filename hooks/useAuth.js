"use client";

import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../services/firebase";
import { getDocument } from "../lib/firestore-store";
import {
  ACCESS_STATUS,
  ROLES,
  normalizeAccessStatus,
  normalizeRole,
} from "../lib/access-control";

export function useAuth(options = {}) {
  const { requireAuth = true } = options;
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setRole(null);
        setLoading(false);
        return;
      }

      try {
        const profile = (await getDocument(`users/${currentUser.uid}`)) || {};

        const resolvedRole =
          normalizeRole(profile.role) ||
          normalizeRole(currentUser.role) ||
          ROLES.WAREHOUSE;

        const accessStatus =
          normalizeAccessStatus(profile.accessStatus) ||
          (resolvedRole === ROLES.PENDING ? ACCESS_STATUS.PENDING_APPROVAL : ACCESS_STATUS.ACTIVE);

        const hydratedUser = {
          ...currentUser,
          ...profile,
          uid: currentUser.uid,
          role: resolvedRole,
          accessStatus,
        };

        setUser(hydratedUser);
        setRole(resolvedRole);
      } catch (error) {
        console.error("Failed to load auth user profile:", error);
        const fallbackRole = normalizeRole(currentUser.role) || null;
        setUser({ ...currentUser, role: fallbackRole });
        setRole(fallbackRole);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [requireAuth]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      setUser(null);
      setRole(null);
      return true;
    } catch (error) {
      console.error("Logout failed:", error);
      throw error;
    }
  }, []);

  return { user, role, loading, logout };
}

export default useAuth;
