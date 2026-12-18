"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "../services/firebase";

function isValidMetrics(metrics) {
  return (
    metrics &&
    typeof metrics === "object" &&
    ["activeUsers", "pendingApprovals", "monthlyRevenue"].every(
      (key) =>
        metrics[key] !== null &&
        metrics[key] !== undefined &&
        metrics[key] !== "" &&
        Number.isFinite(Number(metrics[key])) &&
        Number(metrics[key]) >= 0
    ) &&
    typeof metrics.systemStatus === "string"
  );
}

export default function useDashboard(user) {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const metricsUserId = useRef(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const userId = user?.uid;

  useEffect(() => {
    if (!userId) {
      setMetrics(null);
      metricsUserId.current = null;
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    let requestInProgress = false;
    const hasLoaded = metricsUserId.current === userId;

    if (!hasLoaded) {
      setError(null);
    }
    const loadMetrics = async () => {
      if (requestInProgress) return;
      requestInProgress = true;
      setRefreshing(true);

      try {
        const currentUser = auth.currentUser;
        if (!currentUser || currentUser.uid !== userId) {
          throw new Error("Your session has changed. Please sign in again.");
        }

        const token = await currentUser.getIdToken();
        const response = await fetch("/api/dashboard", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(result?.error || "Unable to load dashboard metrics.");
        }
        if (!isValidMetrics(result?.metrics)) {
          throw new Error("The dashboard API returned invalid metrics.");
        }

        if (!cancelled) {
          setMetrics(result.metrics);
          metricsUserId.current = userId;
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        requestInProgress = false;
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    setLoading(!hasLoaded);
    void loadMetrics();
    const intervalId = window.setInterval(loadMetrics, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [userId, refreshKey]);

  return {
    metrics: metricsUserId.current === userId ? metrics : null,
    loading,
    refreshing,
    error,
    refresh,
  };
}
