"use client";

import { useCallback, useEffect, useState } from "react";
import { getCollectionDocuments } from "../lib/firestore-store.js";

const collectionCache = new Map();
const CACHE_DURATION_MS = 60 * 1000;
function compareValues(left, right) {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  return String(left ?? "").localeCompare(String(right ?? ""));
}

function toCollectionErrorMessage(path, error) {
  if (error?.message) {
    return error.message;
  }

  return `Unable to load ${path}.`;
}

export function useFirestoreCollection(path, options = {}) {
  const { limit = null, orderBy = null, orderDirection = "asc" } = options;
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const cacheKey = `${path}:${limit ?? "all"}:${orderBy ?? "none"}:${orderDirection}`;

  const fetchData = useCallback(
    async (forceRefresh = false) => {
      try {
        const cached = collectionCache.get(cacheKey);
        if (!forceRefresh && cached && Date.now() - cached.timestamp < CACHE_DURATION_MS) {
          setData(cached.data);
          setHasMore(cached.hasMore);
          setError(null);
          setLoading(false);
          return;
        }

        setLoading(true);
        setError(null);

        let nextData = await getCollectionDocuments(path, {
          limit,
          orderBy,
          orderDirection,
        });

        if (!orderBy) {
          nextData = [...nextData].sort((left, right) =>
            compareValues(left.id, right.id)
          );
        }

        const nextHasMore = Boolean(limit) && nextData.length >= limit;

        collectionCache.set(cacheKey, {
          timestamp: Date.now(),
          data: nextData,
          hasMore: nextHasMore,
        });

        setData(nextData);
        setHasMore(nextHasMore);
        setError(null);
      } catch (err) {
        const cached = collectionCache.get(cacheKey);

        if (cached) {
          setData(cached.data);
          setHasMore(cached.hasMore);
        }

        console.error("Error fetching data:", err);

        setError(toCollectionErrorMessage(path, err));
      } finally {
        setLoading(false);
      }
    },
    [cacheKey, limit, orderBy, orderDirection, path]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const refetch = useCallback(() => {
    return fetchData(true);
  }, [fetchData]);

  return { data, loading, error, refetch, hasMore };
}
