'use client';

/**
 * Product Performance Analytics Page
 * Detailed analysis of product sales, profitability, and performance metrics
 * Period-aware product revenue and margin analysis
 */

import { useEffect, useState } from 'react';
import { collection, getDocs, query, Timestamp, where } from 'firebase/firestore';
import { getFirestoreClient } from '@/lib/firebaseClient';

export default function ProductAnalytics() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('revenue');
  const [period, setPeriod] = useState('month');
  const [categories, setCategories] = useState({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchProductData() {
      try {
        setLoading(true);
        setError(null);
        const firestore = getFirestoreClient();
        const now = new Date();
        const periodStart = new Date(now);
        periodStart.setHours(0, 0, 0, 0);

        if (period === 'week') {
          periodStart.setDate(periodStart.getDate() - ((periodStart.getDay() + 6) % 7));
        } else if (period === 'month') {
          periodStart.setDate(1);
        } else if (period === 'year') {
          periodStart.setMonth(0, 1);
        }

        const invoicesRef = collection(firestore, 'invoices');
        const [productsSnap, invoiceSnapshots] = await Promise.all([
          getDocs(collection(firestore, 'products')),
          period === 'all'
            ? getDocs(invoicesRef).then((snapshot) => [snapshot])
            : Promise.all([
                getDocs(query(
                  invoicesRef,
                  where('createdAt', '>=', Timestamp.fromDate(periodStart))
                )),
                getDocs(query(
                  invoicesRef,
                  where('createdAt', '>=', periodStart.toISOString())
                )),
              ]),
        ]);
        const invoiceDocs = new Map(
          invoiceSnapshots.flatMap((snapshot) => snapshot.docs)
            .map((invoiceDoc) => [invoiceDoc.id, invoiceDoc])
        );

        const productMap = new Map();
        const catMap = {};

        // Build product lookup map
        productsSnap.docs.forEach(doc => {
          productMap.set(doc.id, { ...doc.data(), id: doc.id });
        });

        // Aggregate selected invoices once across all products.
        const productStats = {};
        invoiceDocs.forEach(invoiceDoc => {
          const invoice = invoiceDoc.data();
          const status = String(invoice.status || '').toLowerCase();
          if (['cancelled', 'canceled', 'draft', 'void'].includes(status)) return;

          if (period !== 'all') {
            const rawDate = invoice.createdAt ?? invoice.invoiceDate ?? invoice.date;
            const invoiceDate =
              rawDate && typeof rawDate.toDate === 'function'
                ? rawDate.toDate()
                : new Date(rawDate);
            if (
              Number.isNaN(invoiceDate.getTime()) ||
              invoiceDate < periodStart ||
              invoiceDate > now
            ) {
              return;
            }
          }

          if (invoice.items && Array.isArray(invoice.items)) {
            invoice.items.forEach(item => {
              if (!item || typeof item !== 'object') return;

              const productId = item.productId || item.id;
              const product = productMap.get(productId);
              
              if (product) {
                const quantity = Number(item.quantity ?? item.qty ?? 0);
                const itemAmount = item.amount == null ? Number.NaN : Number(item.amount);
                const unitPrice = Number(item.price ?? item.unitPrice ?? 0);
                const revenue = Number.isFinite(itemAmount)
                  ? itemAmount
                  : unitPrice * quantity;
                if (!Number.isFinite(revenue) || revenue <= 0) return;

                const costAmount = item.costAmount == null ? Number.NaN : Number(item.costAmount);
                const unitCost = Number(item.costPrice ?? product.costPrice ?? product.cost ?? 0);
                const cost = Number.isFinite(costAmount)
                  ? costAmount
                  : (Number.isFinite(quantity) && quantity > 0 ? quantity : 0) *
                    (Number.isFinite(unitCost) && unitCost > 0 ? unitCost : 0);

                if (!productStats[productId]) {
                  productStats[productId] = {
                    id: productId,
                    name: product.name,
                    category: product.category || 'Other',
                    revenue: 0,
                    units: 0,
                    profit: 0,
                    costPrice: product.costPrice || 0,
                  };
                }

                productStats[productId].revenue += revenue;
                productStats[productId].units += Number.isFinite(quantity) && quantity > 0
                  ? quantity
                  : 0;
                productStats[productId].profit += revenue - cost;

                // Track category
                const cat = product.category || 'Other';
                catMap[cat] = (catMap[cat] || 0) + revenue;
              }
            });
          }
        });

        // Calculate margins
        const productData = Object.values(productStats)
          .map(p => ({
            ...p,
            margin: p.revenue > 0 ? Math.round((p.profit / p.revenue) * 100 * 100) / 100 : 0,
            avgPrice: p.units > 0 ? Math.round((p.revenue / p.units) * 100) / 100 : 0
          }))
          .filter(p => p.revenue > 0);

        if (!cancelled) {
          setProducts(productData);
          setCategories(catMap);
        }
      } catch (error) {
        console.error('Error fetching product data:', error);
        if (!cancelled) {
          setError(error instanceof Error ? error.message : 'Unable to load product analytics.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchProductData();

    return () => {
      cancelled = true;
    };
  }, [period, reloadKey]);

  const sortedProducts = [...products].sort((a, b) => {
    if (sortBy === 'revenue') return b.revenue - a.revenue;
    if (sortBy === 'profit') return b.profit - a.profit;
    if (sortBy === 'margin') return b.margin - a.margin;
    if (sortBy === 'units') return b.units - a.units;
    return 0;
  });

  const totalRevenue = products.reduce((sum, p) => sum + p.revenue, 0);
  const totalProfit = products.reduce((sum, p) => sum + p.profit, 0);
  const totalUnits = products.reduce((sum, p) => sum + p.units, 0);
  const averageMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p className="mt-2">Loading product analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-100 p-6">
        <section className="mx-auto max-w-2xl rounded-lg border border-red-200 bg-white p-6 text-red-800" role="alert">
          <h1 className="text-xl font-bold">Unable to load product analytics</h1>
          <p className="mt-2 text-sm">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-4 rounded bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800"
          >
            Retry
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="p-6 bg-gradient-to-br from-slate-50 to-slate-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-slate-800">🏆 Product Performance</h1>
        <p className="text-slate-600 mt-2">Detailed product sales and margins for the selected period</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-slate-600">Total Revenue</p>
          <p className="text-2xl font-bold text-blue-600">
            ₹{totalRevenue?.toLocaleString('en-IN') || 0}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-slate-600">Total Profit</p>
          <p className="text-2xl font-bold text-green-600">
            ₹{totalProfit?.toLocaleString('en-IN') || 0}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-slate-600">Items Sold</p>
          <p className="text-2xl font-bold text-purple-600">{totalUnits?.toLocaleString()}</p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <p className="text-sm text-slate-600">Avg Margin</p>
          <p className="text-2xl font-bold text-amber-600">
          {averageMargin.toFixed(2)}
            %
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="mb-6 flex gap-4">
        <select
          aria-label="Sort products"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-4 py-2 border rounded bg-white"
        >
          <option value="revenue">Sort by Revenue</option>
          <option value="profit">Sort by Profit</option>
          <option value="margin">Sort by Margin</option>
          <option value="units">Sort by Units Sold</option>
        </select>

        <select
          aria-label="Analytics period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-4 py-2 border rounded bg-white"
        >
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
          <option value="all">All Time</option>
        </select>
      </div>

      {/* Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {Object.entries(categories)
          .sort(([, a], [, b]) => b - a)
          .map(([category, revenue]) => (
            <div key={category} className="bg-white p-4 rounded-lg shadow">
              <h3 className="font-bold text-slate-700">{category}</h3>
              <p className="text-2xl font-bold text-blue-600">
                ₹{revenue?.toLocaleString('en-IN')}
              </p>
              <p className="text-sm text-slate-600">
                {((revenue / totalRevenue) * 100).toFixed(1)}% of total
              </p>
            </div>
          ))}
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-100 border-b">
              <tr>
                <th className="text-left p-4">Product Name</th>
                <th className="text-left p-4">Category</th>
                <th className="text-right p-4">Units</th>
                <th className="text-right p-4">Revenue</th>
                <th className="text-right p-4">Profit</th>
                <th className="text-right p-4">Margin %</th>
                <th className="text-center p-4">Trend</th>
              </tr>
            </thead>
            <tbody>
              {sortedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No product sales found for this period.
                  </td>
                </tr>
              ) : sortedProducts.map((product) => (
                <tr key={product.id} className="border-b hover:bg-slate-50 transition">
                  <td className="p-4 font-semibold text-slate-700">{product.name}</td>
                  <td className="p-4 text-slate-600">{product.category}</td>
                  <td className="text-right p-4 text-slate-600">{product.units?.toLocaleString()}</td>
                  <td className="text-right p-4 font-semibold text-blue-600">
                    ₹{product.revenue?.toLocaleString('en-IN')}
                  </td>
                  <td className="text-right p-4 font-semibold text-green-600">
                    ₹{product.profit?.toLocaleString('en-IN')}
                  </td>
                  <td className="text-right p-4">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${
                        product.margin > 30
                          ? 'bg-green-100 text-green-800'
                          : product.margin > 20
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {product.margin.toFixed(1)}%
                    </span>
                  </td>
                  <td className="text-center p-4">
                    {product.revenue > (totalRevenue / products.length) ? (
                      <span className="text-green-600 font-bold">📈</span>
                    ) : (
                      <span className="text-orange-600 font-bold">📉</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top & Bottom Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Top Performers */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4 text-slate-800">🏅 Top 5 Performers</h2>
          <div className="space-y-3">
            {sortedProducts.slice(0, 5).map((product, i) => (
              <div key={product.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded">
                <span className="text-lg font-bold text-slate-400">#{i + 1}</span>
                <div className="flex-1">
                  <p className="font-semibold text-slate-700">{product.name}</p>
                  <p className="text-sm text-slate-600">₹{product.revenue?.toLocaleString('en-IN')}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-600">
                    {((product.revenue / totalRevenue) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* High Margin Products */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4 text-slate-800">💰 Highest Margin</h2>
          <div className="space-y-3">
            {[...sortedProducts]
              .sort((a, b) => b.margin - a.margin)
              .slice(0, 5)
              .map((product) => (
                <div key={product.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded">
                  <span className="text-lg font-bold text-green-500">★</span>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-700">{product.name}</p>
                    <p className="text-sm text-slate-600">{product.units} units sold</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-600">{product.margin.toFixed(1)}%</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Insights */}
      <div className="mt-6 bg-blue-50 border-l-4 border-blue-600 p-6 rounded">
        <h2 className="text-lg font-bold text-blue-900 mb-3">💡 Key Insights</h2>
        <ul className="space-y-2 text-blue-800">
          <li>✅ Total products: {products.length}</li>
          <li>✅ Average margin: {averageMargin.toFixed(1)}%</li>
          <li>
            ✅ Top category: {Object.entries(categories).sort(([, a], [, b]) => b - a)[0]?.[0] || 'No sales yet'}
          </li>
          <li>✅ Items/revenue: {totalRevenue > 0 ? (totalUnits / totalRevenue).toFixed(2) : '0.00'} units per rupee</li>
        </ul>
      </div>
    </div>
  );
}
