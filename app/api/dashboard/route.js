import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function getAdminAuth() {
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "erp-for-small-business-9fa51";

  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

function toDate(value) {
  if (value && typeof value.toDate === "function") {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

export async function GET(request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return NextResponse.json(
      { error: "Authentication is required." },
      { status: 401 }
    );
  }

  let decodedToken;
  try {
    decodedToken = await getAdminAuth().verifyIdToken(token);
  } catch (error) {
    if (error.code?.startsWith("auth/")) {
      return NextResponse.json(
        { error: "Authentication token is invalid or expired." },
        { status: 401 }
      );
    }

    console.error("Failed to verify dashboard authentication:", error);
    return NextResponse.json({ error: "Unable to verify authentication." }, { status: 500 });
  }

  try {
    const app = getApps().length ? getApp() : initializeApp({
      projectId:
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "erp-for-small-business-9fa51",
    });
    const database = getFirestore(app);
    const userSnapshot = await database.collection("users").doc(decodedToken.uid).get();
    const profile = userSnapshot.exists ? userSnapshot.data() : null;
    const role = String(profile?.role || decodedToken.role || "").toLowerCase();

    if (
      profile?.status === "inactive" ||
      profile?.status === "suspended" ||
      profile?.active === false ||
      profile?.isActive === false
    ) {
      return NextResponse.json({ error: "Your account is not active." }, { status: 403 });
    }

    if (!["superadmin", "admin"].includes(role)) {
      return NextResponse.json(
        { error: "You do not have permission to view dashboard metrics." },
        { status: 403 }
      );
    }

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [activeByStatus, activeByFlag, activeByLegacyFlag, approvals, timestampInvoices, stringInvoices] =
      await Promise.all([
        database.collection("users").where("status", "==", "active").get(),
        database.collection("users").where("isActive", "==", true).get(),
        database.collection("users").where("active", "==", true).get(),
        database.collection("approval_requests").where("status", "==", "pending").get(),
        database
          .collection("invoices")
          .where("createdAt", ">=", Timestamp.fromDate(monthStart))
          .get(),
        database
          .collection("invoices")
          .where("createdAt", ">=", monthStart.toISOString())
          .get(),
    ]);

    const activeUserDocuments = new Map([
      ...activeByStatus.docs,
      ...activeByFlag.docs,
      ...activeByLegacyFlag.docs,
    ].map((document) => [document.id, document]));
    const activeUsers = [...activeUserDocuments.values()].filter((document) => {
      const user = document.data();
      if (typeof user.status === "string") return user.status === "active";
      if (typeof user.active === "boolean") return user.active;
      return user.isActive === true;
    }).length;
    const invoiceDocuments = new Map([
      ...timestampInvoices.docs,
      ...stringInvoices.docs,
    ].map((document) => [document.id, document]));
    let monthlyRevenue = 0;

    for (const invoiceDocument of invoiceDocuments.values()) {
      const invoice = invoiceDocument.data();
      const createdAt = toDate(invoice.createdAt);
      if (!createdAt || createdAt < monthStart) continue;

      const status = String(invoice.status || "").toLowerCase();
      if (["cancelled", "canceled", "draft", "void"].includes(status)) continue;

      const amount = Number(invoice.totalAmount ?? invoice.total ?? 0);
      if (Number.isFinite(amount) && amount > 0) {
        monthlyRevenue += amount;
      }
    }

    return NextResponse.json({
      metrics: {
        activeUsers,
        pendingApprovals: approvals.size,
        monthlyRevenue,
        systemStatus: "Operational",
      },
    });
  } catch (error) {
    console.error("Failed to load dashboard metrics from Firestore:", error);
    return NextResponse.json(
      { error: "Unable to load dashboard data. Check the server database configuration." },
      { status: 500 }
    );
  }
}
