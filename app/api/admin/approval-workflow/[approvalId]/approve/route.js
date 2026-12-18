import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/server-admin-auth.js";
import { approveServerRequest } from "@/lib/server-approval-workflow.js";

export async function POST(request, context) {
  try {
    const actor = await requireSuperAdmin(request);
    const { approvalId } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A valid JSON body is required." }, { status: 400 });
    }
    const result = await approveServerRequest(approvalId, actor, body.notes ?? "");

    return NextResponse.json({ success: true, approval: result });
  } catch (error) {
    console.error("Error approving request:", error);
    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: status < 500 ? error.message : "Failed to approve request." },
      { status }
    );
  }
}
