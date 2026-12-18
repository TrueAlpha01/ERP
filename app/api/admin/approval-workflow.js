/**
 * API Route: Approval Workflow Management
 * Handle approval request creation and processing
 */

import {
  createApprovalRequest,
  submitApproval,
  getPendingApprovals,
  getApprovalHistory,
} from "../../../lib/approval-workflow-engine.js";
import { getClientIP, getUserAgent } from "../../../lib/request-utils.js";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, actor, requestedBy, target, metadata, priority } = body;

    if (action === "create_request") {
      // Create new approval request
      const result = await createApprovalRequest({
        requestedBy,
        action: target?.action || "generic",
        target,
        metadata,
        priority,
        ipAddress: getClientIP(request),
        userAgent: getUserAgent(request),
      });

      return Response.json(result);
    } else if (action === "submit_approval") {
      // Submit approval or rejection
      const { requestId, decision, reason } = body;

      const result = await submitApproval({
        requestId,
        approverEmail: actor?.email,
        approverRole: actor?.role,
        decision,
        reason,
        ipAddress: getClientIP(request),
        userAgent: getUserAgent(request),
      });

      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Approval workflow error:", error);
    return Response.json(
      { error: "Approval workflow failed" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");
    const userEmail = searchParams.get("email");
    const userRole = searchParams.get("role");
    const requestId = searchParams.get("requestId");

    if (action === "pending") {
      // Get pending approvals for user
      const result = await getPendingApprovals(userEmail, userRole);
      return Response.json(result);
    } else if (action === "history") {
      // Get approval history
      const result = await getApprovalHistory(requestId);
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Approval retrieval error:", error);
    return Response.json(
      { error: "Failed to retrieve approvals" },
      { status: 500 }
    );
  }
}
