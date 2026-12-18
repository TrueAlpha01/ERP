"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../hooks/useAuth";
import {
  ACCESS_STATUS,
  PRIVILEGED_PERMISSIONS,
  REQUEST_TYPES,
  REQUESTABLE_PRIVILEGES,
  REQUESTABLE_ROLES,
  ROLES,
  deriveOrganizationKey,
  deriveOrganizationName,
  getRoleLabel,
  isSuperAdmin,
  isPrimarySuperAdmin,
} from "../../lib/access-control";
import {
  createDocument,
  getCollectionDocuments,
  setDocument,
  updateDocument,
} from "../../lib/firestore-store";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function toDateValue(value) {
  if (!value) {
    return null;
  }

  if (typeof value?.toDate === "function") {
    return value.toDate();
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(value) {
  const parsed = toDateValue(value);

  if (!parsed) {
    return "N/A";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  const parsed = toDateValue(value);

  if (!parsed) {
    return "N/A";
  }

  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatCurrency(value) {
  return currencyFormatter.format(Number(value || 0));
}

export default function AccessControlPage() {
  const { user, loading: authLoading } = useAuth();
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [activities, setActivities] = useState([]);
  const [orders, setOrders] = useState([]);
  const [organizationControls, setOrganizationControls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [requestPermission, setRequestPermission] = useState(
    PRIVILEGED_PERMISSIONS.MANAGE_SYSTEM_UPDATES
  );
  const [requestNote, setRequestNote] = useState("");

  const canApproveRequests = isPrimarySuperAdmin(user);
  const canManageRoles = isPrimarySuperAdmin(user);

  const canModifyRoleForUser = useCallback(
    (target, nextRole) =>
      canManageRoles &&
      target &&
      target.id !== user?.uid &&
      !target.protectedAccount &&
      (![ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(nextRole) || isPrimarySuperAdmin(user)),
    [canManageRoles, user]
  );

  const canLockUserForTarget = useCallback(
    (target) =>
      isPrimarySuperAdmin(user) &&
      target &&
      target.id !== user?.uid &&
      !target.protectedAccount,
    [user]
  );

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [
        requestDocs,
        userDocs,
        invoiceDocs,
        licenseDocs,
        activityDocs,
        orderDocs,
        organizationControlDocs,
      ] =
        await Promise.all([
        getCollectionDocuments("access_requests", {
          orderBy: "submittedAt",
          orderDirection: "desc",
        }),
        getCollectionDocuments("users", {
          orderBy: "createdAt",
          orderDirection: "desc",
        }),
        getCollectionDocuments("invoices", {
          orderBy: "createdAt",
          orderDirection: "desc",
        }),
        getCollectionDocuments("licenses", {
          orderBy: "createdAt",
          orderDirection: "desc",
        }),
        getCollectionDocuments("activity_logs", {
          orderBy: "timestamp",
          orderDirection: "desc",
        }),
        getCollectionDocuments("orders", {
          orderBy: "createdAt",
          orderDirection: "desc",
        }),
        getCollectionDocuments("organization_controls", {
          orderBy: "updatedAt",
          orderDirection: "desc",
        }),
      ]);

      setRequests(requestDocs);
      setUsers(userDocs);
      setInvoices(invoiceDocs);
      setLicenses(licenseDocs);
      setActivities(activityDocs);
      setOrders(orderDocs);
      setOrganizationControls(organizationControlDocs);
    } catch (loadError) {
      setError(loadError.message || "Failed to load access control data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      loadData();
    }
  }, [authLoading, loadData, user]);

  const pendingRequests = useMemo(() => {
    return requests.filter((request) => request.status === ACCESS_STATUS.PENDING_APPROVAL);
  }, [requests]);

  const userMap = useMemo(() => {
    return new Map(users.map((entry) => [entry.id, entry]));
  }, [users]);

  const organizationControlMap = useMemo(() => {
    return new Map(
      organizationControls.map((entry) => [entry.organizationKey || entry.id, entry])
    );
  }, [organizationControls]);

  const employeeDirectory = useMemo(() => {
    const clientLinksByUser = new Map();
    const revenueByUser = new Map();

    invoices.forEach((invoice) => {
      if (!invoice.createdBy) {
        return;
      }

      const clientKey = [
        String(invoice.customer || "Walk-in customer").trim() || "Walk-in customer",
        String(invoice.customerPhone || "N/A").trim() || "N/A",
      ].join("::");

      if (!clientLinksByUser.has(invoice.createdBy)) {
        clientLinksByUser.set(invoice.createdBy, new Set());
      }

      clientLinksByUser.get(invoice.createdBy).add(clientKey);
      revenueByUser.set(
        invoice.createdBy,
        Number(revenueByUser.get(invoice.createdBy) || 0) +
          Number(invoice.totalAmount || invoice.total || 0)
      );
    });

    return users
      .filter((entry) => entry.role !== ROLES.VENDOR)
      .map((entry) => ({
        ...entry,
        linkedClientCount: clientLinksByUser.get(entry.id)?.size || 0,
        managedRevenue: revenueByUser.get(entry.id) || 0,
      }))
      .sort((left, right) => {
        return (
          toDateValue(right.lastLogin || right.createdAt)?.getTime?.() || 0
        ) - (toDateValue(left.lastLogin || left.createdAt)?.getTime?.() || 0);
      });
  }, [invoices, users]);

  const clientPortfolio = useMemo(() => {
    const clientMap = new Map();

    invoices.forEach((invoice) => {
      const customerName =
        String(invoice.customer || "Walk-in customer").trim() || "Walk-in customer";
      const customerPhone =
        String(invoice.customerPhone || "N/A").trim() || "N/A";
      const clientKey = `${customerName.toLowerCase()}::${customerPhone}`;
      const currentRecord =
        clientMap.get(clientKey) || {
          id: clientKey,
          customer: customerName,
          customerPhone,
          invoiceCount: 0,
          totalPaid: 0,
          lastInvoiceAt: null,
          lastPaymentMethod: "N/A",
          linkedEmployeeIds: new Set(),
          invoiceNumbers: [],
          orderCount: 0,
        };

      currentRecord.invoiceCount += 1;
      currentRecord.totalPaid += Number(invoice.totalAmount || invoice.total || 0);

      const invoiceDate = toDateValue(invoice.createdAt);
      const currentDate = toDateValue(currentRecord.lastInvoiceAt);
      if (invoiceDate && (!currentDate || invoiceDate > currentDate)) {
        currentRecord.lastInvoiceAt = invoice.createdAt;
        currentRecord.lastPaymentMethod = invoice.paymentMethod || "N/A";
      }

      if (invoice.createdBy) {
        currentRecord.linkedEmployeeIds.add(invoice.createdBy);
      }

      if (invoice.invoiceNumber) {
        currentRecord.invoiceNumbers.push(invoice.invoiceNumber);
      }

      clientMap.set(clientKey, currentRecord);
    });

    orders.forEach((order) => {
      const customerName =
        String(order.customer || "Walk-in customer").trim() || "Walk-in customer";
      const customerPhone =
        String(order.customerPhone || "N/A").trim() || "N/A";
      const clientKey = `${customerName.toLowerCase()}::${customerPhone}`;
      const currentRecord =
        clientMap.get(clientKey) || {
          id: clientKey,
          customer: customerName,
          customerPhone,
          invoiceCount: 0,
          totalPaid: 0,
          lastInvoiceAt: null,
          lastPaymentMethod: "N/A",
          linkedEmployeeIds: new Set(),
          invoiceNumbers: [],
          orderCount: 0,
        };

      currentRecord.orderCount += 1;
      clientMap.set(clientKey, currentRecord);
    });

    return Array.from(clientMap.values())
      .map((entry) => ({
        ...entry,
        linkedEmployees:
          Array.from(entry.linkedEmployeeIds)
            .map((userId) => userMap.get(userId)?.email)
            .filter(Boolean) || [],
        invoiceNumbers: entry.invoiceNumbers.slice(0, 3),
      }))
      .sort((left, right) => right.totalPaid - left.totalPaid);
  }, [invoices, orders, userMap]);

  const organizationPortfolio = useMemo(() => {
    const organizationMap = new Map();

    users.forEach((entry) => {
      const organizationKey =
        entry.organizationKey ||
        deriveOrganizationKey({
          email: entry.email,
          organizationName: entry.organizationName,
          companyName: entry.companyName,
        });
      const organizationName = deriveOrganizationName({
        email: entry.email,
        organizationName: entry.organizationName,
        companyName: entry.companyName,
      });
      const currentRecord =
        organizationMap.get(organizationKey) || {
          organizationKey,
          organizationName,
          memberCount: 0,
          activeMembers: 0,
          locked: false,
          lockReason: "",
          contractCount: 0,
          revenue: 0,
        };

      currentRecord.memberCount += 1;
      if (
        entry.accessStatus === ACCESS_STATUS.ACTIVE &&
        !entry.accountLocked
      ) {
        currentRecord.activeMembers += 1;
      }

      organizationMap.set(organizationKey, currentRecord);
    });

    licenses.forEach((license) => {
      const organizationKey = deriveOrganizationKey({
        organizationName: license.companyName,
      });
      const organizationName = deriveOrganizationName({
        organizationName: license.companyName,
      });
      const currentRecord =
        organizationMap.get(organizationKey) || {
          organizationKey,
          organizationName,
          memberCount: 0,
          activeMembers: 0,
          locked: false,
          lockReason: "",
          contractCount: 0,
          revenue: 0,
        };

      currentRecord.contractCount += 1;
      currentRecord.revenue += Number(license.totalPrice || 0);
      organizationMap.set(organizationKey, currentRecord);
    });

    return Array.from(organizationMap.values())
      .map((entry) => {
        const control = organizationControlMap.get(entry.organizationKey);

        return {
          ...entry,
          locked: Boolean(control?.isLocked),
          lockReason: control?.lockReason || "",
          lockedAt: control?.lockedAt || null,
        };
      })
      .sort((left, right) => right.memberCount - left.memberCount);
  }, [licenses, organizationControlMap, users]);

  const recentInvoices = useMemo(() => {
    return [...invoices]
      .sort(
        (left, right) =>
          (toDateValue(right.createdAt)?.getTime() || 0) -
          (toDateValue(left.createdAt)?.getTime() || 0)
      )
      .slice(0, 10);
  }, [invoices]);

  const contractPortfolio = useMemo(() => {
    return [...licenses]
      .map((license) => ({
        ...license,
        expiresAtDate: toDateValue(license.expiresAt),
      }))
      .sort(
        (left, right) =>
          (left.expiresAtDate?.getTime() || Number.MAX_SAFE_INTEGER) -
          (right.expiresAtDate?.getTime() || Number.MAX_SAFE_INTEGER)
      );
  }, [licenses]);

  const recentAccessLogs = useMemo(() => {
    return [...activities]
      .sort(
        (left, right) =>
          (toDateValue(right.timestamp)?.getTime() || 0) -
          (toDateValue(left.timestamp)?.getTime() || 0)
      )
      .slice(0, 12);
  }, [activities]);

  const overview = useMemo(() => {
    const invoiceRevenue = invoices.reduce(
      (total, invoice) => total + Number(invoice.totalAmount || invoice.total || 0),
      0
    );
    const contractRevenue = licenses.reduce(
      (total, license) => total + Number(license.totalPrice || 0),
      0
    );
    const activeContracts = licenses.filter((license) => license.status === "active");
    const expiringContracts = activeContracts.filter((license) => {
      const expiresAt = toDateValue(license.expiresAt);
      if (!expiresAt) {
        return false;
      }

      const daysUntilExpiry =
        (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return daysUntilExpiry >= 0 && daysUntilExpiry <= 30;
    });

    return {
      employeeCount: employeeDirectory.length,
      clientCount: clientPortfolio.length,
      invoiceRevenue,
      contractRevenue,
      activityCount: activities.length,
      activeContracts: activeContracts.length,
      expiringContracts: expiringContracts.length,
    };
  }, [activities.length, clientPortfolio.length, employeeDirectory.length, invoices, licenses]);

  const submitPrivilegeRequest = useCallback(async () => {
    if (!user) {
      return;
    }

    try {
      const timestamp = new Date().toISOString();
      setMessage("");
      setError("");

      await createDocument("access_requests", {
        type: REQUEST_TYPES.PRIVILEGED_ACCESS,
        requesterUid: user.uid,
        requesterEmail: user.email,
        requestedPermissions: [requestPermission],
        hierarchyNote: requestNote.trim(),
        status: ACCESS_STATUS.PENDING_APPROVAL,
        submittedAt: timestamp,
        updatedAt: timestamp,
      });

      setMessage("Privilege request submitted for administrator approval.");
      setRequestNote("");
      await loadData();
    } catch (submitError) {
      setError(submitError.message || "Failed to submit privilege request.");
    }
  }, [loadData, requestNote, requestPermission, user]);

  const approveRequest = useCallback(
    async (request) => {
      if (!user || !canApproveRequests) {
        return;
      }

      const timestamp = new Date().toISOString();

      try {
        if (request.type === REQUEST_TYPES.ACCOUNT_ACCESS) {
          await updateDocument(`users/${request.requesterUid}`, {
            role: request.requestedRole || ROLES.STAFF,
            accessStatus: ACCESS_STATUS.ACTIVE,
            approvedByUid: user.uid,
            approvedByEmail: user.email,
            approvedAt: timestamp,
            updatedAt: timestamp,
          });
        }

        if (request.type === REQUEST_TYPES.PRIVILEGED_ACCESS) {
          const targetUser = users.find((entry) => entry.id === request.requesterUid);
          const nextPermissions = Array.from(
            new Set([
              ...(targetUser?.approvedPermissions || []),
              ...(request.requestedPermissions || []),
            ])
          );

          await updateDocument(`users/${request.requesterUid}`, {
            approvedPermissions: nextPermissions,
            updatedAt: timestamp,
            lastPrivilegeApprovalAt: timestamp,
            lastPrivilegeApprovalBy: user.email,
          });
        }

        await updateDocument(`access_requests/${request.id}`, {
          status: "approved",
          approvedAt: timestamp,
          approvedByUid: user.uid,
          approvedByEmail: user.email,
          updatedAt: timestamp,
        });

        setMessage("Request approved successfully.");
        await loadData();
      } catch (approvalError) {
        setError(approvalError.message || "Failed to approve request.");
      }
    },
    [canApproveRequests, loadData, user, users]
  );

  const rejectRequest = useCallback(
    async (request) => {
      if (!user || !canApproveRequests) {
        return;
      }

      const timestamp = new Date().toISOString();

      try {
        if (request.type === REQUEST_TYPES.ACCOUNT_ACCESS) {
          await updateDocument(`users/${request.requesterUid}`, {
            accessStatus: ACCESS_STATUS.REJECTED,
            updatedAt: timestamp,
          });
        }

        await updateDocument(`access_requests/${request.id}`, {
          status: ACCESS_STATUS.REJECTED,
          rejectedAt: timestamp,
          rejectedByUid: user.uid,
          rejectedByEmail: user.email,
          updatedAt: timestamp,
        });

        setMessage("Request rejected.");
        await loadData();
      } catch (rejectError) {
        setError(rejectError.message || "Failed to reject request.");
      }
    },
    [canApproveRequests, loadData, user]
  );

  const updateUserRole = useCallback(
    async (targetUser, nextRole) => {
      if (!canModifyRoleForUser(targetUser, nextRole) || !user) {
        return;
      }

      const updatePayload = {
        role: nextRole,
        updatedAt: new Date().toISOString(),
        lastRoleUpdatedBy: user.email,
      };

      if (!targetUser.accountLocked && targetUser.accessStatus !== ACCESS_STATUS.LOCKED) {
        updatePayload.accessStatus = ACCESS_STATUS.ACTIVE;
      }

      try {
        await updateDocument(`users/${targetUser.id}`, updatePayload);
        setMessage("Role updated successfully.");
        await loadData();
      } catch (roleError) {
        setError(roleError.message || "Failed to update role.");
      }
    },
    [canModifyRoleForUser, loadData, user]
  );

  const revokePrivileges = useCallback(
    async (targetUserId) => {
      if (!canManageRoles || !user) {
        return;
      }

      try {
        await updateDocument(`users/${targetUserId}`, {
          approvedPermissions: [],
          updatedAt: new Date().toISOString(),
          lastRoleUpdatedBy: user.email,
        });
        setMessage("Delegated privileges removed.");
        await loadData();
      } catch (revokeError) {
        setError(revokeError.message || "Failed to revoke privileges.");
      }
    },
    [canManageRoles, loadData, user]
  );

  const toggleUserLock = useCallback(
    async (targetUser) => {
      if (!canLockUserForTarget(targetUser) || !user) {
        return;
      }

      const nextLockedState = !targetUser.accountLocked;
      const timestamp = new Date().toISOString();
      const accessStatusBeforeLock =
        targetUser.accessStatus && targetUser.accessStatus !== ACCESS_STATUS.LOCKED
          ? targetUser.accessStatus
          : targetUser.accessStatusBeforeLock || ACCESS_STATUS.ACTIVE;

      try {
        await updateDocument(`users/${targetUser.id}`, {
          accountLocked: nextLockedState,
          accessStatus: nextLockedState
            ? ACCESS_STATUS.LOCKED
            : targetUser.accessStatusBeforeLock || ACCESS_STATUS.ACTIVE,
          accessStatusBeforeLock: nextLockedState ? accessStatusBeforeLock : null,
          lockReason: nextLockedState
            ? "Locked by the super admin."
            : "",
          lockedAt: nextLockedState ? timestamp : null,
          lockedByEmail: nextLockedState ? user.email : null,
          unlockedAt: nextLockedState ? null : timestamp,
          unlockedByEmail: nextLockedState ? null : user.email,
          updatedAt: timestamp,
        });

        await createDocument("activity_logs", {
          action: nextLockedState ? "LOCK_USER" : "UNLOCK_USER",
          email: targetUser.email,
          phone: targetUser.phone || "N/A",
          uid: targetUser.id,
          status: "success",
          timestamp,
          date: new Date().toLocaleDateString("en-IN"),
          time: new Date().toLocaleTimeString("en-IN"),
          ipAddress: user.lastLoginIP || "Admin action",
          userAgent: "Access Control Console",
          performedBy: user.email,
        });

        setMessage(
          nextLockedState
            ? `${targetUser.email} has been locked out.`
            : `${targetUser.email} has been restored.`
        );
        await loadData();
      } catch (lockError) {
        setError(lockError.message || "Failed to update user lock status.");
      }
    },
    [canLockUserForTarget, loadData, user]
  );

  const toggleOrganizationLock = useCallback(
    async (organization) => {
      if (!isPrimarySuperAdmin(user) || !organization?.organizationKey) {
        return;
      }

      const nextLockedState = !organization.locked;
      const timestamp = new Date().toISOString();

      try {
        await setDocument(
          `organization_controls/${organization.organizationKey}`,
          {
            organizationKey: organization.organizationKey,
            organizationName: organization.organizationName,
            isLocked: nextLockedState,
            lockReason: nextLockedState
              ? `Locked by ${user.email}.`
              : "",
            lockedAt: nextLockedState ? timestamp : null,
            lockedByEmail: nextLockedState ? user.email : null,
            unlockedAt: nextLockedState ? null : timestamp,
            unlockedByEmail: nextLockedState ? null : user.email,
            updatedAt: timestamp,
          },
          { merge: true }
        );

        await createDocument("activity_logs", {
          action: nextLockedState ? "LOCK_ORGANIZATION" : "UNLOCK_ORGANIZATION",
          email: user.email,
          phone: user.phone || "N/A",
          uid: user.uid,
          status: "success",
          timestamp,
          date: new Date().toLocaleDateString("en-IN"),
          time: new Date().toLocaleTimeString("en-IN"),
          ipAddress: user.lastLoginIP || "Admin action",
          userAgent: "Access Control Console",
          organizationKey: organization.organizationKey,
          organizationName: organization.organizationName,
        });

        setMessage(
          nextLockedState
            ? `${organization.organizationName} has been locked from the software.`
            : `${organization.organizationName} has been restored.`
        );
        await loadData();
      } catch (lockError) {
        setError(lockError.message || "Failed to update organization lock status.");
      }
    },
    [loadData, user]
  );

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Loading access control...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="mt-2 text-4xl font-bold">Access Control</h1>
            <p className="mt-3 max-w-3xl text-slate-300">
              Approvals, role assignments, and privileged access are managed from this page.
            </p>
          </div>
          <Link
            href="/admin/dashboard"
            className="rounded-lg border border-slate-600 px-5 py-3 font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            Back to Dashboard
          </Link>
        </div>

        <div className="mb-6 rounded-2xl border border-slate-700 bg-slate-900/70 p-5">
          <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
            Signed In As
          </p>
          <p className="mt-2 text-2xl font-semibold">
            {user?.email} ({getRoleLabel(user?.role)})
          </p>
          <p className="mt-2 text-slate-300">
            {isPrimarySuperAdmin(user)
              ? "You are the primary super admin and have final authority for admin role assignments."
              : isSuperAdmin(user)
              ? "You are a super admin, but only the primary super admin can manage other admin-level roles."
              : "You can request elevated authority here, but approval must come from the primary system administrator."}
          </p>
          {isSuperAdmin(user) && !isPrimarySuperAdmin(user) && (
            <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
              <p className="font-semibold">Restricted super admin access</p>
              <p className="mt-2 text-sm text-amber-100/90">
                Only the primary super admin can assign or revoke Admin or Super Admin roles, restore locked user accounts, and lock/unlock organizations.
              </p>
            </div>
          )}
        </div>

        {message && (
          <div className="mb-4 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-4 text-emerald-100">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-red-100">
            {error}
          </div>
        )}

        <div className="mb-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-2xl font-semibold">Pending Requests</h2>
            <p className="mt-2 text-slate-300">
              Account-role and privileged-access requests waiting for review.
            </p>

            <div className="mt-6 space-y-4">
              {pendingRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-slate-400">
                  No pending requests right now.
                </div>
              ) : (
                pendingRequests.map((request) => (
                  <div
                    key={request.id}
                    className="rounded-xl border border-slate-700 bg-slate-950/60 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
                          {request.type.replaceAll("_", " ")}
                        </p>
                        <h3 className="mt-2 text-xl font-semibold">
                          {request.requesterEmail}
                        </h3>
                        <p className="mt-2 text-slate-300">
                          Requested role:{" "}
                          <span className="font-semibold">
                            {getRoleLabel(request.requestedRole || "not specified")}
                          </span>
                        </p>
                        {request.requestedPermissions?.length > 0 && (
                          <p className="mt-2 text-slate-300">
                            Requested permissions: {request.requestedPermissions.join(", ")}
                          </p>
                        )}
                        {request.hierarchyNote && (
                          <p className="mt-3 rounded-lg bg-slate-900 p-3 text-sm text-slate-300">
                            {request.hierarchyNote}
                          </p>
                        )}
                      </div>

                      {canApproveRequests && (
                        <div className="flex gap-3">
                          <button
                            onClick={() => approveRequest(request)}
                            className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold transition hover:bg-emerald-500"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => rejectRequest(request)}
                            className="rounded-lg border border-red-500 px-4 py-2 font-semibold text-red-200 transition hover:bg-red-500/10"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            {isPrimarySuperAdmin(user) ? (
              <>
                <h2 className="text-2xl font-semibold">Approval Authority</h2>
                <p className="mt-2 text-slate-300">
                  You are the primary super admin. System-update, role, and code-change approvals come to you.
                </p>

                <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5">
                  <p className="text-sm uppercase tracking-[0.2em] text-emerald-300">
                    Primary Super Admin
                  </p>
                  <p className="mt-3 text-lg font-semibold text-white">
                    {user?.email}
                  </p>
                  <p className="mt-2 text-slate-300">
                    Other personnel can request elevated access, but privileged actions only become active after your approval.
                  </p>
                </div>
              </>
            ) : isSuperAdmin(user) ? (
              <>
                <h2 className="text-2xl font-semibold">Super Admin Role</h2>
                <p className="mt-2 text-slate-300">
                  You are a super admin, but only the primary super admin can grant or revoke Admin or Super Admin roles.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-semibold">Request Elevated Access</h2>
                <p className="mt-2 text-slate-300">
                  Use this when you need system-update or code-change authority.
                </p>

                <div className="mt-6 space-y-4">
                  <select
                    value={requestPermission}
                    onChange={(event) => setRequestPermission(event.target.value)}
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 px-4 py-3 text-white"
                  >
                    {REQUESTABLE_PRIVILEGES.map((permission) => (
                      <option key={permission.id} value={permission.id}>
                        {permission.label}
                      </option>
                    ))}
                  </select>

              <textarea
                value={requestNote}
                onChange={(event) => setRequestNote(event.target.value)}
                rows={5}
                placeholder="Explain why you need this approval and what access you need."
                className="w-full rounded-lg border border-slate-600 bg-slate-950 px-4 py-3 text-white placeholder-slate-500"
              />

                  <button
                    onClick={submitPrivilegeRequest}
                    className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold transition hover:bg-blue-500"
                  >
                    Submit Request
                  </button>
                </div>
              </>
            )}
          </section>
        </div>

        <section className="mb-8 rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">Admin Operations Dashboard</h2>
              <p className="mt-2 text-slate-300">
                Linked employees, clients, revenue, invoices, contracts, and access records.
              </p>
            </div>
            <Link
              href="/activity-logs"
              className="rounded-lg border border-slate-600 px-4 py-2 font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Open Full Activity Logs
            </Link>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-5">
              <p className="text-sm text-slate-400">Employees</p>
              <p className="mt-2 text-3xl font-bold">{overview.employeeCount}</p>
              <p className="mt-2 text-sm text-slate-400">
                Users with role, access status, and tracked login history.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-5">
              <p className="text-sm text-slate-400">Linked Clients</p>
              <p className="mt-2 text-3xl font-bold">{overview.clientCount}</p>
              <p className="mt-2 text-sm text-slate-400">
                Derived from invoices and order relationships.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-5">
              <p className="text-sm text-slate-400">Invoice Revenue</p>
              <p className="mt-2 text-3xl font-bold">
                {formatCurrency(overview.invoiceRevenue)}
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Total billed across all stored invoices and payments.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-5">
              <p className="text-sm text-slate-400">Contracts Revenue</p>
              <p className="mt-2 text-3xl font-bold">
                {formatCurrency(overview.contractRevenue)}
              </p>
              <p className="mt-2 text-sm text-slate-400">
                {overview.activeContracts} active contracts, {overview.expiringContracts} expiring in 30 days.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
          <h2 className="text-2xl font-semibold">Access Directory</h2>
          <p className="mt-2 text-slate-300">
            Active users, requested roles, and delegated permissions across the company.
          </p>

          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-700 text-slate-400">
                <tr>
                  <th className="px-3 py-3">User</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Delegated Privileges</th>
                  <th className="px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-800 align-top">
                    <td className="px-3 py-4">
                      <p className="font-semibold">{entry.email}</p>
                      <p className="text-slate-400">{entry.hierarchyNote || "No access note"}</p>
                    </td>
                    <td className="px-3 py-4">
                      {canManageRoles && entry.id !== user?.uid && !entry.protectedAccount ? (
                        <select
                          value={entry.role || ROLES.PENDING}
                          onChange={(event) => updateUserRole(entry, event.target.value)}
                          className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-white"
                        >
                          {[ROLES.SUPER_ADMIN, ...REQUESTABLE_ROLES, ROLES.VENDOR, ROLES.PENDING].map(
                            (roleOption) => (
                              <option
                                key={roleOption}
                                value={roleOption}
                                disabled={
                                  [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(roleOption) &&
                                  !isPrimarySuperAdmin(user)
                                }
                              >
                                {getRoleLabel(roleOption)}
                              </option>
                            )
                          )}
                        </select>
                      ) : (
                        <span>{getRoleLabel(entry.role)}</span>
                      )}
                    </td>
                    <td className="px-3 py-4">
                      {String(entry.accessStatus || ACCESS_STATUS.ACTIVE).replaceAll("_", " ")}
                    </td>
                    <td className="px-3 py-4">
                      {entry.approvedPermissions?.length > 0
                        ? entry.approvedPermissions.join(", ")
                        : "None"}
                    </td>
                    <td className="px-3 py-4">
                      {canManageRoles && entry.role !== ROLES.SUPER_ADMIN ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => revokePrivileges(entry.id)}
                            className="rounded-lg border border-slate-600 px-3 py-2 text-slate-200 transition hover:bg-slate-800"
                          >
                            Revoke Delegation
                          </button>
                          {canLockUserForTarget(entry) && (
                            <button
                              onClick={() => toggleUserLock(entry)}
                              className={`rounded-lg px-3 py-2 font-semibold transition ${
                                entry.accountLocked || entry.accessStatus === ACCESS_STATUS.LOCKED
                                  ? "border border-emerald-500 text-emerald-200 hover:bg-emerald-500/10"
                                  : "border border-red-500 text-red-200 hover:bg-red-500/10"
                              }`}
                            >
                              {entry.accountLocked || entry.accessStatus === ACCESS_STATUS.LOCKED
                                ? "Restore User"
                                : "Lock User"}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
          <h2 className="text-2xl font-semibold">Organization Lockout Control</h2>
          <p className="mt-2 text-slate-300">
            As super admin, you can block or restore an entire organization from using the software.
          </p>

          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-700 text-slate-400">
                <tr>
                  <th className="px-3 py-3">Organization</th>
                  <th className="px-3 py-3">Members</th>
                  <th className="px-3 py-3">Contracts</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {organizationPortfolio.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-3 py-6 text-slate-400">
                      No organizations discovered yet.
                    </td>
                  </tr>
                ) : (
                  organizationPortfolio.map((organization) => (
                    <tr
                      key={organization.organizationKey}
                      className="border-b border-slate-800 align-top"
                    >
                      <td className="px-3 py-4">
                        <p className="font-semibold">{organization.organizationName}</p>
                        <p className="text-slate-400">{organization.organizationKey}</p>
                      </td>
                      <td className="px-3 py-4">
                        <p>{organization.memberCount} total users</p>
                        <p className="text-slate-400">
                          {organization.activeMembers} active
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <p>{organization.contractCount} contracts</p>
                        <p className="text-slate-400">
                          {formatCurrency(organization.revenue)}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <p
                          className={
                            organization.locked ? "text-red-300" : "text-emerald-300"
                          }
                        >
                          {organization.locked ? "Locked" : "Active"}
                        </p>
                        <p className="text-slate-400">
                          {organization.locked
                            ? organization.lockReason || "Locked by administrator"
                            : "No organization lock"}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        {isSuperAdmin(user) ? (
                          <button
                            onClick={() => toggleOrganizationLock(organization)}
                            className={`rounded-lg px-3 py-2 font-semibold transition ${
                              organization.locked
                                ? "border border-emerald-500 text-emerald-200 hover:bg-emerald-500/10"
                                : "border border-red-500 text-red-200 hover:bg-red-500/10"
                            }`}
                          >
                            {organization.locked ? "Restore Org" : "Lock Org"}
                          </button>
                        ) : (
                          <span className="text-slate-500">Super admin only</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-2xl font-semibold">Clients and Linked Employees</h2>
            <p className="mt-2 text-slate-300">
              Client payment history, invoice volume, and the employees linked to each account.
            </p>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Client</th>
                    <th className="px-3 py-3">Invoices</th>
                    <th className="px-3 py-3">Payments</th>
                    <th className="px-3 py-3">Relationships</th>
                  </tr>
                </thead>
                <tbody>
                  {clientPortfolio.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-3 py-6 text-slate-400">
                        No client billing records yet.
                      </td>
                    </tr>
                  ) : (
                    clientPortfolio.map((client) => (
                      <tr key={client.id} className="border-b border-slate-800 align-top">
                        <td className="px-3 py-4">
                          <p className="font-semibold">{client.customer}</p>
                          <p className="text-slate-400">{client.customerPhone}</p>
                          <p className="mt-2 text-xs text-slate-500">
                            Last invoice: {formatDateTime(client.lastInvoiceAt)}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p>{client.invoiceCount} invoices</p>
                          <p className="text-slate-400">
                            Orders linked: {client.orderCount}
                          </p>
                          <p className="mt-2 text-xs text-slate-500">
                            {client.invoiceNumbers.length > 0
                              ? client.invoiceNumbers.join(", ")
                              : "No invoice numbers yet"}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p className="font-semibold">
                            {formatCurrency(client.totalPaid)}
                          </p>
                          <p className="text-slate-400">
                            Last method: {client.lastPaymentMethod}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          {client.linkedEmployees.length > 0 ? (
                            <p>{client.linkedEmployees.join(", ")}</p>
                          ) : (
                            <p className="text-slate-400">No linked employee recorded</p>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-2xl font-semibold">Contracts and Expiration Dates</h2>
            <p className="mt-2 text-slate-300">
              License-backed contract records with price, plan, and expiry visibility.
            </p>

            <div className="mt-6 space-y-4">
              {contractPortfolio.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-5 text-slate-400">
                  No contracts or licenses stored yet.
                </div>
              ) : (
                contractPortfolio.map((contract) => (
                  <div
                    key={contract.id}
                    className="rounded-xl border border-slate-700 bg-slate-950/60 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
                          {contract.plan || "Contract"}
                        </p>
                        <h3 className="mt-2 text-xl font-semibold">
                          {contract.companyName || contract.licenseId || contract.id}
                        </h3>
                        <p className="mt-2 text-slate-300">
                          Invoice: {contract.invoiceNumber || "N/A"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold">
                          {formatCurrency(contract.totalPrice)}
                        </p>
                        <p className="text-sm capitalize text-slate-400">
                          {contract.status || "unknown"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-3 text-sm text-slate-300 md:grid-cols-3">
                      <div>
                        <p className="text-slate-500">Created</p>
                        <p>{formatDate(contract.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Expires</p>
                        <p>{formatDate(contract.expiresAt)}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Duration</p>
                        <p>{contract.duration || "N/A"} months</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-2xl font-semibold">Revenue and Invoice Ledger</h2>
            <p className="mt-2 text-slate-300">
              Payment details, invoices, and employee ownership for the latest transactions.
            </p>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Invoice</th>
                    <th className="px-3 py-3">Client</th>
                    <th className="px-3 py-3">Payment</th>
                    <th className="px-3 py-3">Handled By</th>
                  </tr>
                </thead>
                <tbody>
                  {recentInvoices.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-3 py-6 text-slate-400">
                        No invoices stored yet.
                      </td>
                    </tr>
                  ) : (
                    recentInvoices.map((invoice) => (
                      <tr key={invoice.id} className="border-b border-slate-800 align-top">
                        <td className="px-3 py-4">
                          <p className="font-semibold">
                            {invoice.invoiceNumber || invoice.id}
                          </p>
                          <p className="text-slate-400">
                            {formatDateTime(invoice.createdAt)}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p>{invoice.customer || "Walk-in customer"}</p>
                          <p className="text-slate-400">
                            {invoice.customerPhone || "No phone"}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p className="font-semibold">
                            {formatCurrency(invoice.totalAmount || invoice.total)}
                          </p>
                          <p className="text-slate-400">
                            {invoice.paymentMethod || "N/A"} • {invoice.status || "unknown"}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p>{userMap.get(invoice.createdBy)?.email || "System / Unknown"}</p>
                          <p className="text-slate-400">
                            {invoice.itemCount || invoice.items?.length || 0} items
                          </p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
            <h2 className="text-2xl font-semibold">Employee Access and IP Records</h2>
            <p className="mt-2 text-slate-300">
              Employee profiles, linked client count, login totals, and recorded IP addresses.
            </p>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Employee</th>
                    <th className="px-3 py-3">Access</th>
                    <th className="px-3 py-3">Client Links</th>
                    <th className="px-3 py-3">IP Data</th>
                  </tr>
                </thead>
                <tbody>
                  {employeeDirectory.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-3 py-6 text-slate-400">
                        No employee records yet.
                      </td>
                    </tr>
                  ) : (
                    employeeDirectory.map((entry) => (
                      <tr key={entry.id} className="border-b border-slate-800 align-top">
                        <td className="px-3 py-4">
                          <p className="font-semibold">{entry.email}</p>
                          <p className="text-slate-400">
                            {entry.phone || "No phone"} • {getRoleLabel(entry.role)}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p className="capitalize">
                            {String(entry.accessStatus || ACCESS_STATUS.ACTIVE).replaceAll("_", " ")}
                          </p>
                          <p className="text-slate-400">
                            Logins: {entry.loginCount || 0}
                          </p>
                          <p className="text-slate-500">
                            Last login: {formatDateTime(entry.lastLogin)}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p>{entry.linkedClientCount} linked clients</p>
                          <p className="text-slate-400">
                            Revenue managed: {formatCurrency(entry.managedRevenue)}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p>Last IP: {entry.lastLoginIP || "N/A"}</p>
                          <p className="text-slate-400">
                            Created from: {entry.createdIP || "N/A"}
                          </p>
                          <p className="text-slate-500">
                            Last logout IP: {entry.lastLogoutIP || "N/A"}
                          </p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-700 bg-slate-900/70 p-6">
          <h2 className="text-2xl font-semibold">Recent Login Activity and IP History</h2>
          <p className="mt-2 text-slate-300">
            Latest employee access events with action type, timestamps, IP address, and device data.
          </p>

          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-700 text-slate-400">
                <tr>
                  <th className="px-3 py-3">User</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Timestamp</th>
                  <th className="px-3 py-3">IP Address</th>
                  <th className="px-3 py-3">Device</th>
                </tr>
              </thead>
              <tbody>
                {recentAccessLogs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-3 py-6 text-slate-400">
                      No access activity logged yet.
                    </td>
                  </tr>
                ) : (
                  recentAccessLogs.map((activity) => (
                    <tr key={activity.id} className="border-b border-slate-800 align-top">
                      <td className="px-3 py-4">
                        <p className="font-semibold">{activity.email || "Unknown user"}</p>
                        <p className="text-slate-400">{activity.phone || "No phone"}</p>
                      </td>
                      <td className="px-3 py-4">
                        <p>{activity.action || "N/A"}</p>
                        <p className="text-slate-400">
                          {activity.status || "unknown"}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        {formatDateTime(activity.timestamp)}
                      </td>
                      <td className="px-3 py-4 font-mono">
                        {activity.ipAddress || "N/A"}
                      </td>
                      <td className="px-3 py-4 text-slate-400">
                        {activity.userAgent || "Unknown device"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}