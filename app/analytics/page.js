'use client';

/**
 * Analytics Dashboard Page
 * Complete analytics platform with real-time metrics and AI insights
 * Includes client-side caching to reduce API calls
 */

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { getFirestoreClient } from '@/lib/firebaseClient';

// Cache configuration
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const cacheRef = useRef(null);

  useEffect(() => {
    let unsubscribeInvoices = null;

    async function fetchAnalyticsData(forceRefresh = false) {
      try {
        // Check cache first (if not forcing refresh)
        if (!forceRefresh && cacheRef.current) {
          const cache = cacheRef.current;
          if (Date.now() - cache.timestamp < CACHE_DURATION_MS) {
            console.log('📦 Using cached analytics data');
            setData(cache.data);
            setInsights(cache.insights);
            setLastUpdate(new Date(cache.timestamp));
            setError(null);
            return;
          }
        }

        // Fetch fresh data
        const dashRes = await fetch('/api/analytics/dashboard');
        const dashData = await dashRes.json();

        // Fetch AI insights (with optimization and summary)
        const insRes = await fetch('/api/analytics/ai-insights?optimization=true&summary=true');
        const insData = await insRes.json();

        // Store in cache and state
        const cacheData = {
          timestamp: Date.now(),
          data: dashData.data,
          insights: insData.data
        };
        cacheRef.current = cacheData;

        setData(dashData.data);
        setInsights(insData.data);
        setLastUpdate(new Date());
        setError(null);
      } catch (err) {
        setError(err.message);
        console.error('Error fetching analytics:', err);
      } finally {
        setLoading(false);
      }
    }

    // Initial load
    fetchAnalyticsData();

    // Real-time listener on invoices - recalculate when new invoice added
    try {
      const firestore = getFirestoreClient();
      const invoicesQuery = query(
        collection(firestore, 'invoices'),
        orderBy('createdAt', 'desc'),
        limit(1)
      );

      let fallbackInterval = null;

      unsubscribeInvoices = onSnapshot(
        invoicesQuery,
        () => {
          // Clear fallback interval if listener works
          if (fallbackInterval) {
            clearInterval(fallbackInterval);
            fallbackInterval = null;
          }
          console.log('📊 Invoice detected, refreshing analytics...');
          fetchAnalyticsData(true); // Force refresh to bypass cache
        },
        (err) => {
          console.warn('Real-time listener error:', err);
          // Start polling fallback only if not already set
          if (!fallbackInterval) {
            console.log('🔄 Falling back to polling every 60 seconds...');
            fallbackInterval = setInterval(() => fetchAnalyticsData(true), 60000);
          }
        }
      );

      // Store cleanup function
      globalThis.analyticsCleanup = () => {
        if (fallbackInterval) clearInterval(fallbackInterval);
        if (unsubscribeInvoices) unsubscribeInvoices();
      };
    } catch (err) {
      console.warn('Failed to setup real-time listener:', err);
      // Fallback to polling
      const interval = setInterval(fetchAnalyticsData, 60000);
      return () => clearInterval(interval);
    }

    return () => {
      if (unsubscribeInvoices) unsubscribeInvoices();
    };
  }, []);

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p className="mt-2">Loading analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-100 text-red-700 rounded">
        <h2 className="font-bold">Error Loading Analytics</h2>
        <p>{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 bg-red-700 text-white px-4 py-2 rounded"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gradient-to-br from-slate-50 to-slate-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-slate-800">📊 Analytics Dashboard</h1>
        <p className="text-slate-600 mt-2">
          Real-time business metrics and AI-powered insights
        </p>
      </div>

      {/* Executive Summary */}
      {insights?.executiveSummary && (
        <div className="mb-6 p-6 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg shadow-lg">
          <h2 className="text-2xl font-bold mb-3">📋 Executive Summary</h2>
          <p className="text-blue-100 whitespace-pre-wrap">{insights.executiveSummary}</p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Revenue */}
        <div className="bg-blue-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Today&apos;s Revenue</div>
          <div className="text-3xl font-bold mt-2">
            ₹{data?.dailyStats.totalRevenue?.toLocaleString('en-IN') || 0}
          </div>
          <div className="text-sm opacity-75 mt-2">
            {data?.dailyStats.invoiceCount || 0} transactions
          </div>
        </div>

        {/* Profit */}
        <div className="bg-green-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Monthly Profit</div>
          <div className="text-3xl font-bold mt-2">
            ₹{data?.monthlySummary.totalProfit?.toLocaleString('en-IN') || 0}
          </div>
          <div className="text-sm opacity-75 mt-2">
            {data?.monthlySummary.profitMargin?.toFixed(1) || 0}% margin
          </div>
        </div>

        {/* Growth */}
        <div
          className={`text-white p-6 rounded-lg shadow ${
            data?.growth.revenueGrowth >= 0 ? 'bg-purple-600' : 'bg-orange-600'
          }`}
        >
          <div className="text-sm opacity-90">Revenue Growth</div>
          <div className="text-3xl font-bold mt-2">
            {data?.growth.revenueGrowth?.toFixed(1) || 0}%
          </div>
          <div className="text-sm opacity-75 mt-2">vs last month</div>
        </div>

        {/* Items Sold */}
        <div className="bg-amber-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Items Sold (Month)</div>
          <div className="text-3xl font-bold mt-2">
            {data?.monthlySummary.itemsSold?.toLocaleString() || 0}
          </div>
          <div className="text-sm opacity-75 mt-2">
            {(data?.monthlySummary.itemsSold / 30)?.toFixed(0) || 0} per day
          </div>
        </div>
      </div>

      {/* AI Insights Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Key Insights */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-2xl font-bold mb-4 text-slate-800">🤖 AI Insights</h2>
          {insights?.insights?.insights?.map((insight, i) => (
            <div key={i} className="mb-4 pb-4 border-b last:border-b-0">
              <h3 className="font-bold text-slate-700">{insight.title}</h3>
              <p className="text-slate-600 text-sm">{insight.description}</p>
              {insight.impact && (
                <p className="text-sm text-green-600 font-semibold mt-1">💡 {insight.impact}</p>
              )}
            </div>
          ))}
        </div>

        {/* Alerts */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-2xl font-bold mb-4 text-slate-800">⚠️ Alerts & Warnings</h2>
          {insights?.insights?.alerts && insights.insights.alerts.length > 0 ? (
            insights.insights.alerts.map((alert, i) => (
              <div
                key={i}
                className={`mb-3 p-3 rounded ${
                  alert.level === 'high'
                    ? 'bg-red-100 text-red-800'
                    : alert.level === 'medium'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-blue-100 text-blue-800'
                }`}
              >
                <p className="font-bold">{alert.title}</p>
                <p className="text-sm">{alert.description}</p>
              </div>
            ))
          ) : (
            <p className="text-green-600 font-semibold">✅ No active alerts</p>
          )}
        </div>
      </div>

      {/* Forecast & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* 30-Day Forecast */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-2xl font-bold mb-4 text-slate-800">📈 30-Day Forecast</h2>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-slate-600">Projected Revenue</p>
              <p className="text-2xl font-bold text-blue-600">
                ₹{data?.forecast.projectedRevenue?.toLocaleString('en-IN') || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600">Projected Profit</p>
              <p className="text-2xl font-bold text-green-600">
                ₹{data?.forecast.projectedProfit?.toLocaleString('en-IN') || 0}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600">Growth Factor</p>
              <p className="text-2xl font-bold text-purple-600">{data?.forecast.growthFactor || 0}%</p>
            </div>
            <div>
              <p className="text-sm text-slate-600">Confidence Level</p>
              <div className="mt-2 bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${data?.forecast.confidence || 0}%` }}
                ></div>
              </div>
              <p className="text-sm font-semibold mt-1">{data?.forecast.confidence || 0}%</p>
            </div>
          </div>
        </div>

        {/* Top Recommendations */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-2xl font-bold mb-4 text-slate-800">💡 Top Recommendations</h2>
          {insights?.insights?.recommendations?.map((rec, i) => (
            <div key={i} className="mb-4 pb-4 border-b last:border-b-0">
              <div className="flex items-start gap-3">
                <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center shrink-0 text-xs font-bold">
                  {rec.priority}
                </span>
                <div>
                  <h3 className="font-bold text-slate-700">{rec.title}</h3>
                  <p className="text-slate-600 text-sm">{rec.description}</p>
                  {rec.expectedImpact && (
                    <p className="text-sm text-green-600 font-semibold mt-1">
                      Expected Impact: {rec.expectedImpact}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Products */}
      <div className="bg-white p-6 rounded-lg shadow mb-6">
        <h2 className="text-2xl font-bold mb-4 text-slate-800">🏆 Top Performing Products</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2">
                <th className="text-left p-2">Product</th>
                <th className="text-right p-2">Revenue</th>
                <th className="text-right p-2">Profit</th>
                <th className="text-right p-2">Margin</th>
                <th className="text-right p-2">Units</th>
              </tr>
            </thead>
            <tbody>
              {data?.topProducts?.map((product, i) => (
                <tr key={i} className="border-b hover:bg-slate-50">
                  <td className="p-2">{product.productName}</td>
                  <td className="text-right p-2">₹{product.revenue?.toLocaleString('en-IN') || 0}</td>
                  <td className="text-right p-2 text-green-600 font-semibold">
                    ₹{product.profit?.toLocaleString('en-IN') || 0}
                  </td>
                  <td className="text-right p-2">{product.profitMargin?.toFixed(1) || 0}%</td>
                  <td className="text-right p-2">{product.unitsSold || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Profit Optimization */}
      {insights?.profitOptimization && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-2xl font-bold mb-4 text-slate-800">💰 Profit Optimization</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Immediate Actions */}
            <div>
              <h3 className="font-bold text-lg mb-2 text-slate-700">Immediate Actions</h3>
              {insights.profitOptimization.immediateActions?.map((action, i) => (
                <div key={i} className="mb-2 p-2 bg-green-50 rounded">
                  <p className="font-semibold text-sm">{action.title}</p>
                  <p className="text-xs text-slate-600">{action.description}</p>
                </div>
              ))}
            </div>

            {/* Short Term Plays */}
            <div>
              <h3 className="font-bold text-lg mb-2 text-slate-700">Short Term Plays</h3>
              {insights.profitOptimization.shortTermPlays?.map((play, i) => (
                <div key={i} className="mb-2 p-2 bg-blue-50 rounded">
                  <p className="font-semibold text-sm">{play.title}</p>
                  <p className="text-xs text-slate-600">{play.timeframe}</p>
                </div>
              ))}
            </div>
          </div>

          {insights.profitOptimization.potentialTotalProfitIncrease && (
            <div className="mt-4 p-4 bg-gradient-to-r from-green-100 to-green-50 rounded border-l-4 border-green-600">
              <p className="text-sm text-slate-600">Potential Monthly Profit Increase</p>
              <p className="text-2xl font-bold text-green-600">
                {insights.profitOptimization.potentialTotalProfitIncrease}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Navigation Links */}
      <div className="mt-8 text-center space-x-4 flex flex-wrap justify-center gap-4">
        <Link
          href="/analytics/sales"
          className="inline-block bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
        >
          📊 Sales Analytics
        </Link>
        <Link
          href="/analytics/products"
          className="inline-block bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700"
        >
          🏆 Product Performance
        </Link>
        <Link
          href="/analytics/comparison"
          className="inline-block bg-orange-600 text-white px-6 py-2 rounded hover:bg-orange-700"
        >
          🔄 Product Comparison
        </Link>
        <Link
          href="/analytics/reports"
          className="inline-block bg-purple-600 text-white px-6 py-2 rounded hover:bg-purple-700"
        >
          📈 Reports
        </Link>
      </div>

      {/* Last Updated */}
      <div className="mt-6 text-center text-sm text-slate-500">
        Last updated: {lastUpdate ? lastUpdate.toLocaleTimeString() : 'Loading...'} (Real-time sync enabled ✅)
      </div>
    </div>
  );
}
