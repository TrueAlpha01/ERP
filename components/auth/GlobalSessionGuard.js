"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../../lib/firebaseClient";
import {
  ensureSessionPersistence,
  getLogoutRedirectPath,
  SESSION_TIMEOUT_MINUTES,
  trackLogout,
} from "../../lib/auth-session";

const WARNING_BEFORE_LOGOUT_MS = 60 * 1000;
const ACTIVITY_DEBOUNCE_MS = 5000;

export default function GlobalSessionGuard() {
  const [currentUser, setCurrentUser] = useState(null);
  const timeoutRef = useRef(null);
  const warningRef = useRef(null);
  const lastActivityRef = useRef(0);

  useEffect(() => {
    ensureSessionPersistence();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const timeoutMs = SESSION_TIMEOUT_MINUTES * 60 * 1000;
    const warningMs = Math.max(timeoutMs - WARNING_BEFORE_LOGOUT_MS, 0);

    const clearTimers = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (warningRef.current) {
        clearTimeout(warningRef.current);
      }
      timeoutRef.current = null;
      warningRef.current = null;
    };

    const finishLogout = async (reason, useBeacon = false) => {
      try {
        await trackLogout(currentUser, {
          loginAddress: window.location.pathname || "/",
          logoutReason: reason,
          useBeacon,
        });
      } catch (error) {
        console.warn("Failed to track logout:", error);
      }

      try {
        await signOut(auth);
      } catch {
        // Ignore sign-out failures during unload or timeout cleanup.
      }

      window.location.replace(getLogoutRedirectPath(window.location.pathname || "/"));
    };

    const resetTimer = () => {
      clearTimers();

      warningRef.current = window.setTimeout(() => {
        console.warn("Session will expire in 1 minute due to inactivity.");
      }, warningMs);

      timeoutRef.current = window.setTimeout(() => {
        finishLogout("idle-timeout");
      }, timeoutMs);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current < ACTIVITY_DEBOUNCE_MS) {
        return;
      }

      lastActivityRef.current = now;
      resetTimer();
    };

    const handlePageHide = () => {
      trackLogout(currentUser, {
        loginAddress: window.location.pathname || "/",
        logoutReason: "browser-closed",
        useBeacon: true,
      }).catch(() => {});
    };

    const activityEvents = [
      "mousedown",
      "mousemove",
      "keydown",
      "keypress",
      "scroll",
      "touchstart",
      "click",
    ];

    activityEvents.forEach((eventName) => {
      document.addEventListener(eventName, handleActivity, true);
    });
    window.addEventListener("pagehide", handlePageHide);
    resetTimer();

    return () => {
      clearTimers();
      activityEvents.forEach((eventName) => {
        document.removeEventListener(eventName, handleActivity, true);
      });
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [currentUser]);

  return null;
}
