/**
 * Admin API - Approval Workflow Controller
 * Handles approval request listings, approvals, and rejections
 * Enterprise Blueprint Section 5: "APPROVAL WORKFLOW ENGINE"
 */

import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-admin-auth.js";
import { getServerApprovalData } from "@/lib/server-approval-workflow.js";

export async function GET(request) {
  try {
    await requireSuperAdmin(request);

    const { approvals, stats } = await getServerApprovalData();

    return NextResponse.json({
      approvals,
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error fetching approvals:", error);
    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: status < 500 ? error.message : "Failed to fetch approvals." },
      { status }
    );
  }
}
