"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../hooks/useAuth";
import Link from "next/link";
import { getCollectionDocuments } from "../../lib/firestore-store";

export default function ActivityLogs() {
  useAuth();
  
  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterEmail, setFilterEmail] = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Fetch all activity logs
  const fetchActivityLogs = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const logs = await getCollectionDocuments("activity_logs", {
        orderBy: "timestamp",
        orderDirection: "desc",
      });

      if (logs.length > 0) {
        const sortedLogs = logs
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)); // Sort by timestamp descending

        setActivities(sortedLogs);
      } else {
        setActivities([]);
      }
    } catch (err) {
      console.error("Error fetching activity logs:", err);
      setError("Failed to load activity logs");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivityLogs();
  }, [fetchActivityLogs]);

  // Filter and search activities
  const filteredActivities = useMemo(() => {
    return activities.filter(activity => {
      const matchEmail = !filterEmail || activity.email.toLowerCase().includes(filterEmail.toLowerCase());
      const matchAction = !filterAction || activity.action === filterAction;
      const matchDate = !filterDate || activity.date === filterDate;
      const matchSearch = !searchTerm || 
        activity.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        activity.ipAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
        activity.phone.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchEmail && matchAction && matchDate && matchSearch;
    });
  }, [activities, filterEmail, filterAction, filterDate, searchTerm]);

  const getStatusBadge = useCallback((status) => {
    const statusStyles = {
      success: "bg-green-500/20 text-green-200 border border-green-500",
      failed: "bg-red-500/20 text-red-200 border border-red-500",
      warning: "bg-yellow-500/20 text-yellow-200 border border-yellow-500"
    };
    return statusStyles[status] || statusStyles.warning;
  }, []);

  const getActionBadge = useCallback((action) => {
    const actionStyles = {
      LOGIN: "bg-blue-500/20 text-blue-200 border border-blue-500",
      LOGOUT: "bg-purple-500/20 text-purple-200 border border-purple-500",
      PASSWORD_RESET: "bg-orange-500/20 text-orange-200 border border-orange-500"
    };
    return actionStyles[action] || "bg-slate-500/20 text-slate-200 border border-slate-500";
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-400 mx-auto mb-4"></div>
          <p className="text-slate-300">Loading activity logs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-transparent bg-gradient-to-r from-blue-400 to-green-400 bg-clip-text">
              Activity Logs
            </h1>
            <p className="text-slate-400 mt-2">Track all user login and logout activities</p>
          </div>
          <Link href="/billing" className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded transition">
            Back
          </Link>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-200 p-4 rounded mb-6">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold text-white mb-4">Filters</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <input
              type="text"
              placeholder="Search by email, IP, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-slate-700 border border-slate-600 text-white p-2 rounded placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />

            <input
              type="email"
              placeholder="Filter by email..."
              value={filterEmail}
              onChange={(e) => setFilterEmail(e.target.value)}
              className="bg-slate-700 border border-slate-600 text-white p-2 rounded placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />

            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="bg-slate-700 border border-slate-600 text-white p-2 rounded focus:outline-none focus:border-blue-500"
            >
              <option value="">All Actions</option>
              <option value="LOGIN">Login</option>
              <option value="LOGOUT">Logout</option>
            </select>

            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="bg-slate-700 border border-slate-600 text-white p-2 rounded focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Total Activities</p>
            <p className="text-3xl font-bold text-blue-400">{filteredActivities.length}</p>
          </div>
          
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Total Logins</p>
            <p className="text-3xl font-bold text-green-400">
              {filteredActivities.filter(a => a.action === "LOGIN").length}
            </p>
          </div>
          
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Total Logouts</p>
            <p className="text-3xl font-bold text-purple-400">
              {filteredActivities.filter(a => a.action === "LOGOUT").length}
            </p>
          </div>
          
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
            <p className="text-slate-400 text-sm">Unique Users</p>
            <p className="text-3xl font-bold text-orange-400">
              {new Set(filteredActivities.map(a => a.email)).size}
            </p>
          </div>
        </div>

        {/* Activity Table */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Email</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Phone</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Action</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Date & Time</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">IP Address</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-slate-300">Duration / Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.length > 0 ? (
                filteredActivities.map((activity) => (
                  <tr key={activity.id} className="border-b border-slate-700 hover:bg-slate-700/50 transition">
                    <td className="px-6 py-4 text-sm text-white">{activity.email}</td>
                    <td className="px-6 py-4 text-sm text-slate-300">{activity.phone}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`px-3 py-1 rounded text-xs font-semibold ${getActionBadge(activity.action)}`}>
                        {activity.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      <div>{activity.date}</div>
                      <div className="text-xs text-slate-400">{activity.time}</div>
                    </td>
                    <td className="px-6 py-4 text-sm font-mono text-blue-300">{activity.ipAddress}</td>
                    <td className="px-6 py-4 text-sm">
                      {activity.action === "LOGIN" ? (
                        <span className={`px-3 py-1 rounded text-xs ${getStatusBadge(activity.status)}`}>
                          {activity.status}
                        </span>
                      ) : (
                        <span className="text-slate-300 text-xs">{activity.sessionDuration}</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-400">
                    No activities found
                  </td>
                </tr>
              )} 
            </tbody>
          </table>
        </div>

        {/* Pagination Info */}
        <div className="mt-4 text-right text-sm text-slate-400">
          Showing {filteredActivities.length} of {activities.length} activities
        </div>
      </div>
    </div>
  );
}
