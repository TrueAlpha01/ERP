/**
 * Admin Console - Approval Center
 * Displays pending approvals and allows Super Admin to approve/reject
 * Enterprise Blueprint Section 5: "APPROVAL WORKFLOW ENGINE"
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../hooks/useAuth";
import { isSuperAdmin } from "../../lib/access-control";
import Link from "next/link";
import { auth } from "../../services/firebase";

export default function ApprovalCenter() {
  const { user, loading } = useAuth();
  const [approvals, setApprovals] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [dataLoading, setDataLoading] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const getAuthorizationHeaders = useCallback(async (json = false) => {
    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.uid !== user?.uid) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return {
      ...(json ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${await currentUser.getIdToken()}`,
    };
  }, [user?.uid]);

  const fetchApprovals = useCallback(async () => {
    setDataLoading(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/admin/approval-workflow/list", {
        headers: await getAuthorizationHeaders(),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Failed to fetch approvals.");
      }
      setApprovals(Array.isArray(data?.approvals) ? data.approvals : []);
      setStats(data?.stats || { total: 0, pending: 0, approved: 0, rejected: 0 });
    } catch (error) {
      console.error("Error fetching approvals:", error);
      setErrorMessage(error.message || "Failed to fetch approvals.");
    } finally {
      setDataLoading(false);
    }
  }, [getAuthorizationHeaders]);

  useEffect(() => {
    if (!loading && !isSuperAdmin(user)) {
      window.location.href = "/";
      return;
    }

    if (!loading && isSuperAdmin(user)) {
      fetchApprovals();
    }
  }, [loading, user, fetchApprovals]);

  const handleApprove = async (approvalId) => {
    setActionInProgress(true);
    setErrorMessage("");
    try {
      const response = await fetch(
        `/api/admin/approval-workflow/${encodeURIComponent(approvalId)}/approve`,
        {
          method: "POST",
          headers: await getAuthorizationHeaders(true),
          body: JSON.stringify({ notes: "Approved by Super Admin" }),
        }
      );

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Failed to approve request.");
      }
      setSelectedApproval(null);
      await fetchApprovals();
    } catch (error) {
      console.error("Error approving:", error);
      setErrorMessage(error.message || "Failed to approve request.");
    } finally {
      setActionInProgress(false);
    }
  };

  const handleReject = async (approvalId, reason) => {
    setActionInProgress(true);
    setErrorMessage("");
    try {
      const response = await fetch(
        `/api/admin/approval-workflow/${encodeURIComponent(approvalId)}/reject`,
        {
          method: "POST",
          headers: await getAuthorizationHeaders(true),
          body: JSON.stringify({ reason }),
        }
      );

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Failed to reject request.");
      }
      setSelectedApproval(null);
      setRejectionReason("");
      await fetchApprovals();
    } catch (error) {
      console.error("Error rejecting:", error);
      setErrorMessage(error.message || "Failed to reject request.");
    } finally {
      setActionInProgress(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Approval Center</h1>
          <p className="text-gray-400">
            Review and process pending approvals
          </p>
        </div>

        {/* Navigation */}
        <div className="mb-6">
          <Link
            href="/admin/dashboard"
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded inline-block"
          >
            ← Back to Dashboard
          </Link>
        </div>

        {errorMessage && (
          <div className="mb-6 rounded-lg border border-red-700 bg-red-900/30 p-4 text-red-200" role="alert">
            {errorMessage}
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="text-gray-400 text-sm">Total Requests</div>
            <div className="text-3xl font-bold">{stats.total}</div>
          </div>
          <div className="bg-red-900/50 rounded-lg p-6 border border-red-700">
            <div className="text-red-200">Pending Approval</div>
            <div className="text-3xl font-bold text-red-400">{stats.pending}</div>
          </div>
          <div className="bg-green-900/50 rounded-lg p-6 border border-green-700">
            <div className="text-green-200">Approved</div>
            <div className="text-3xl font-bold text-green-400">
              {stats.approved}
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="text-gray-400">Rejected</div>
            <div className="text-3xl font-bold">{stats.rejected}</div>
          </div>
        </div>

        {/* Approvals List */}
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          {dataLoading ? (
            <div className="p-8 text-center text-gray-400">
              Loading approvals...
            </div>
          ) : approvals.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No pending approvals. All set!
            </div>
          ) : (
            <div className="divide-y divide-gray-700">
              {approvals.map((approval) => (
                <div key={approval.id} className="p-6 hover:bg-gray-700/50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-lg font-medium">{approval.title}</h3>
                      <p className="text-gray-400 mt-1">
                        {approval.description}
                      </p>
                      <div className="text-sm text-gray-500 mt-3">
                        <p>Requested by: {approval.requestedBy?.email}</p>
                        <p>
                          Created:{" "}
                          {new Date(approval.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="px-3 py-1 rounded text-xs font-medium bg-yellow-900 text-yellow-200">
                        {approval.status?.toUpperCase()}
                      </span>
                      <button
                        onClick={() => setSelectedApproval(approval)}
                        className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detail Modal */}
        {selectedApproval && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-gray-800 rounded-lg max-w-2xl w-full max-h-screen overflow-y-auto">
              <div className="p-6 border-b border-gray-700">
                <h2 className="text-2xl font-bold">
                  {selectedApproval.title}
                </h2>
                <p className="text-gray-400 mt-2">
                  {selectedApproval.description}
                </p>
              </div>

              <div className="p-6 border-b border-gray-700">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-400">Requested By</div>
                    <div>{selectedApproval.requestedBy?.email}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400">Request Type</div>
                    <div>{selectedApproval.type?.replace(/_/g, " ")}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400">Created</div>
                    <div>
                      {new Date(selectedApproval.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400">Expires</div>
                    <div>
                      {new Date(selectedApproval.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </div>

              {selectedApproval.targetData && (
                <div className="p-6 border-b border-gray-700">
                  <h3 className="font-medium mb-4">Details</h3>
                  <pre className="bg-gray-900 p-4 rounded text-xs overflow-x-auto">
                    {JSON.stringify(selectedApproval.targetData, null, 2)}
                  </pre>
                </div>
              )}

              <div className="px-6 pt-5">
                <label htmlFor="rejection-reason" className="mb-2 block text-sm text-gray-300">
                  Rejection reason (required to reject)
                </label>
                <textarea
                  id="rejection-reason"
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  rows={3}
                  className="w-full rounded border border-gray-600 bg-gray-900 p-3 text-white"
                  placeholder="Explain why this request is being rejected."
                />
              </div>

              <div className="p-6 flex gap-4">
                <button
                  onClick={() => setSelectedApproval(null)}
                  className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleReject(selectedApproval.id, rejectionReason);
                  }}
                  disabled={actionInProgress || !rejectionReason.trim()}
                  className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 rounded disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  onClick={() => handleApprove(selectedApproval.id)}
                  disabled={actionInProgress}
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 rounded disabled:opacity-50"
                >
                  Approve
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
