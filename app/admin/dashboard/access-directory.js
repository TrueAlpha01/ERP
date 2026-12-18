/**
 * Admin Console - Access Directory
 * Displays active users, roles, delegated permissions, and status
 * Enterprise Blueprint Section 7: "ADMIN CONSOLE (MASTER CONTROL PANEL)"
 */

"use client";

import { useState, useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";
import { isSuperAdmin } from "../../lib/access-control";
import { getCollectionDocuments } from "../../lib/firestore-store";
import Link from "next/link";

export default function AccessDirectory() {
  const { user, loading } = useAuth();
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [dataLoading, setDataLoading] = useState(false);

  useEffect(() => {
    if (!loading && !isSuperAdmin(user)) {
      window.location.href = "/";
      return;
    }

    if (!loading && isSuperAdmin(user)) {
      fetchUsers();
    }
  }, [loading, user]);

  const fetchUsers = async () => {
    setDataLoading(true);
    try {
      const allUsers = await getCollectionDocuments("users", {
        orderBy: "createdAt",
        orderDirection: "desc",
      });
      setUsers(allUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setDataLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesFilter =
      filter === "all" ||
      user.role === filter ||
      (filter === "pending" && user.status === "pending_approval");

    const matchesSearch =
      user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Access Directory</h1>
          <p className="text-gray-400">Manage users, roles, and permissions</p>
        </div>

        {/* Navigation */}
        <div className="bg-gray-800 rounded-lg p-4 mb-6 flex gap-4 flex-wrap">
          <Link
            href="/admin/dashboard"
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded"
          >
            ← Back to Dashboard
          </Link>
          <Link
            href="/admin/user-management"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded"
          >
            + Add User
          </Link>
        </div>

        {/* Filters */}
        <div className="bg-gray-800 rounded-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Search Users
              </label>
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Filter by Role
              </label>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="w-full px-4 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 outline-none"
              >
                <option value="all">All Users</option>
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="staff">Staff</option>
                <option value="warehouse">Warehouse</option>
                <option value="vendor">Vendor</option>
                <option value="pending">Pending Approval</option>
              </select>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          {dataLoading ? (
            <div className="p-8 text-center text-gray-400">
              Loading users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No users found matching your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      User Name
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      Role
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      Delegated Privileges
                    </th>
                    <th className="px-6 py-3 text-left text-sm font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {filteredUsers.map((user, idx) => (
                    <tr key={idx} className="hover:bg-gray-700 transition">
                      <td className="px-6 py-4 text-sm">{user.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {user.email}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`px-3 py-1 rounded text-xs font-medium ${
                            user.role === "super_admin"
                              ? "bg-red-900 text-red-200"
                              : user.role === "admin"
                              ? "bg-orange-900 text-orange-200"
                              : "bg-blue-900 text-blue-200"
                          }`}
                        >
                          {user.role?.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`px-3 py-1 rounded text-xs font-medium ${
                            user.status === "active"
                              ? "bg-green-900 text-green-200"
                              : user.status === "pending_approval"
                              ? "bg-yellow-900 text-yellow-200"
                              : "bg-red-900 text-red-200"
                          }`}
                        >
                          {user.status?.replace(/_/g, " ").toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-300">
                        {user.delegatedPermissions &&
                        user.delegatedPermissions.length > 0
                          ? user.delegatedPermissions.join(", ")
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <Link
                          href={`/admin/user-management?id=${user.id}`}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="bg-gray-800 rounded-lg p-6 mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="text-gray-400 text-sm">Total Users</div>
            <div className="text-2xl font-bold">{users.length}</div>
          </div>
          <div>
            <div className="text-gray-400 text-sm">Active Users</div>
            <div className="text-2xl font-bold text-green-400">
              {users.filter((u) => u.status === "active").length}
            </div>
          </div>
          <div>
            <div className="text-gray-400 text-sm">Admins</div>
            <div className="text-2xl font-bold text-orange-400">
              {users.filter((u) => u.role === "admin").length}
            </div>
          </div>
          <div>
            <div className="text-gray-400 text-sm">Pending Approval</div>
            <div className="text-2xl font-bold text-yellow-400">
              {users.filter((u) => u.status === "pending_approval").length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
