'use client';

import { useState, useEffect } from 'react';
import {
  PieChart,
  Pie,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';

const COLORS = [
  '#3b82f6',
  '#ef4444',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#06b6d4',
  '#eab308',
];

export default function ProductComparison() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('30');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetch = async () => {
      try {
        setLoading(true);
        const category = selectedCategory === 'All' ? null : selectedCategory;
        const url = new URL('/api/analytics/product-comparison', window.location.origin);
        url.searchParams.append('timeframe', timeframe);
        if (category) url.searchParams.append('category', category);

        const response = await fetch(url);
        const result = await response.json();

        if (result.success) {
          setData(result);
          setError(null);
        } else {
          setError(result.error || 'Failed to load comparison data');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Error fetching comparison:', err);
          setError(err.message);
        }
      } finally {
        setLoading(false);
      }
    };
    fetch();
    return () => controller.abort();
  }, [timeframe, selectedCategory]);

  if (loading)
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="text-xl text-slate-600">Loading comparison data...</div>
      </div>
    );

  if (error)
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg m-6">
        <h2 className="text-red-800 font-bold">Error: {error}</h2>
        <p className="text-red-700 mt-2">Try creating some invoices first to see product comparisons.</p>
      </div>
    );

  if (!data)
    return (
      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-lg m-6">
        <h2 className="text-yellow-800 font-bold">No Data Available</h2>
        <p className="text-yellow-700 mt-2">Create invoices to see product comparisons.</p>
      </div>
    );

  const topProducts = data.comparisons?.slice(0, 10) || [];
  const categories = [
    'All',
    ...new Set(data.comparisons?.map((p) => p.category) || []),
  ];

  // Prepare data for similar products comparison (same category)
  const similarProductsData = selectedCategory !== 'All'
    ? data.topCompetitors?.[selectedCategory] || []
    : topProducts;

  // Price comparison data - for products that should have similar prices
  const priceComparisonData = (similarProductsData || []).map((p) => ({
    name: p.name.substring(0, 15),
    price: p.avgPrice,
    sales: p.unitsSold,
  }));

  // Market share by units
  const marketShareData = (similarProductsData || []).map((p) => ({
    name: p.name,
    value: p.unitsSold,
    revenue: p.totalRevenue,
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">📊 Product Comparison</h1>
        <p className="text-slate-400">Compare similar products and vendor performance</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Timeframe selector */}
        <select
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value)}
          className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="365">Last Year</option>
        </select>

        {/* Category selector */}
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {/* Summary Info */}
        <div className="bg-slate-700 rounded-lg p-4 text-white">
          <div className="text-sm text-slate-400">Total Products</div>
          <div className="text-2xl font-bold">{data.summary?.totalProducts || 0}</div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-blue-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Total Revenue</div>
          <div className="text-3xl font-bold mt-2">
            ₹{(data.summary?.totalRevenue || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-green-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Total Units Sold</div>
          <div className="text-3xl font-bold mt-2">
            {(data.summary?.totalUnits || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-purple-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Categories</div>
          <div className="text-3xl font-bold mt-2">{data.summary?.totalCategories || 0}</div>
        </div>
        <div className="bg-orange-600 text-white p-6 rounded-lg shadow">
          <div className="text-sm opacity-90">Timeframe</div>
          <div className="text-xl font-bold mt-2">{data.timeframe}</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Market Share Pie Chart */}
        {marketShareData.length > 0 && (
          <div className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">📈 Market Share by Units</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={marketShareData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name.substring(0, 12)}: ${value}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {marketShareData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => `${value} units`}
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #475569' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Category Market Share Pie Chart */}
        {data.categoryBreakdown && data.categoryBreakdown.length > 0 && (
          <div className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-4">🏷️ Market Share by Category</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={data.categoryBreakdown}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name.substring(0, 10)}: ${value}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {data.categoryBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => `${value} products`}
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #475569' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Sales Comparison Bar Chart */}
      {priceComparisonData.length > 0 && (
        <div className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700 mb-8">
          <h2 className="text-xl font-bold text-white mb-4">💰 Sales vs Price Comparison</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={priceComparisonData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #475569' }}
                formatter={(value) => value}
              />
              <Legend />
              <Bar dataKey="price" fill="#3b82f6" name="Avg Price (₹)" />
              <Bar dataKey="sales" fill="#10b981" name="Units Sold" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Top Products Table */}
      <div className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-4">
          🏆 Top Products
          {selectedCategory !== 'All' && ` in ${selectedCategory}`}
        </h2>

        {(similarProductsData || []).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-slate-300">
              <thead className="bg-slate-700 text-white">
                <tr>
                  <th className="px-4 py-3 text-left">Product Name</th>
                  <th className="px-4 py-3 text-right">Units Sold</th>
                  <th className="px-4 py-3 text-right">Total Revenue</th>
                  <th className="px-4 py-3 text-right">Avg Price</th>
                  <th className="px-4 py-3 text-right">Transactions</th>
                </tr>
              </thead>
              <tbody>
                {(similarProductsData || []).map((product, idx) => (
                  <tr
                    key={idx}
                    className="border-t border-slate-700 hover:bg-slate-700 transition"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold">{product.name}</div>
                      <div className="text-xs text-slate-500">{product.itemCode}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-green-400">
                      {product.unitsSold}
                    </td>
                    <td className="px-4 py-3 text-right text-blue-400">
                      ₹{product.totalRevenue?.toLocaleString('en-IN') || 0}
                    </td>
                    <td className="px-4 py-3 text-right text-yellow-400">
                      ₹{product.avgPrice?.toFixed(2) || 0}
                    </td>
                    <td className="px-4 py-3 text-right text-purple-400">
                      {product.transactions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400">No products found for this category.</p>
        )}
      </div>

      {/* Category Breakdown */}
      {data.categoryBreakdown && data.categoryBreakdown.length > 0 && (
        <div className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700 mt-8">
          <h2 className="text-xl font-bold text-white mb-4">📊 Category Breakdown</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.categoryBreakdown.map((cat, idx) => (
              <div key={idx} className="bg-slate-700 rounded-lg p-4">
                <div className="font-bold text-white mb-2">{cat.name}</div>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <div className="text-slate-400">Products</div>
                    <div className="text-lg font-bold text-blue-400">{cat.value}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Revenue</div>
                    <div className="text-lg font-bold text-green-400">
                      ₹{(cat.revenue / 1000)?.toFixed(1)}k
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Units</div>
                    <div className="text-lg font-bold text-yellow-400">{cat.units}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Footer */}
      <div className="mt-8 p-4 bg-slate-700 rounded-lg border border-slate-600">
        <p className="text-slate-400 text-sm">
          💡 This comparison shows similar products and their market performance. Compare prices,
          sales volumes, and customer preferences to optimize your inventory strategy.
        </p>
      </div>
    </div>
  );
}
