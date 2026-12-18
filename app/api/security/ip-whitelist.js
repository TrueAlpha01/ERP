import { NextResponse } from "next/server";
import {
  createIPWhitelistEntry,
  addIPRange,
  getUserIPWhitelist,
  verifyUserIPWhitelist,
  removeIPFromWhitelist,
  autoLearnIP,
  verifyPendingIP,
  detectVPNProxy,
  getIPWhitelistAnalytics,
  enforceStrictIPPolicy,
} from "@/lib/ip-whitelisting";
import { verifyAuth } from "@/lib/auth";

/**
 * POST /api/security/ip-whitelist
 * Manage IP whitelisting
 */
export async function POST(request) {
  try {
    const { action, ...data } = await request.json();
    const userId = request.headers.get("x-user-id");

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 }
      );
    }

    const ip =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      "unknown";

    // ADD-IP: Add single IP to whitelist
    if (action === "add-ip") {
      const { ipAddress, description } = data;

      if (!ipAddress) {
        return NextResponse.json(
          { error: "IP address required" },
          { status: 400 }
        );
      }

      const result = await createIPWhitelistEntry({
        userId,
        ip: ipAddress,
        type: "single",
        description: description || "IP whitelist entry",
      });

      return NextResponse.json(result);
    }

    // ADD-RANGE: Add IP range (CIDR)
    if (action === "add-range") {
      const { cidr, description } = data;

      if (!cidr) {
        return NextResponse.json({ error: "CIDR required" }, { status: 400 });
      }

      const result = await addIPRange({
        userId,
        cidr,
        description: description || "IP range whitelist",
      });

      return NextResponse.json(result);
    }

    // VERIFY: Check if current IP is whitelisted
    if (action === "verify") {
      const result = await verifyUserIPWhitelist(userId, ip);
      return NextResponse.json(result);
    }

    // VERIFY-STRICT: Enforce strict IP policy (for admins)
    if (action === "verify-strict") {
      const result = await enforceStrictIPPolicy({
        userId,
        userRole: user.role,
        ip,
        organizationId: user.organizationId,
      });

      return NextResponse.json(result);
    }

    // REMOVE: Remove IP from whitelist
    if (action === "remove") {
      const { entryId } = data;

      if (!entryId) {
        return NextResponse.json(
          { error: "Entry ID required" },
          { status: 400 }
        );
      }

      const result = await removeIPFromWhitelist(userId, entryId);
      return NextResponse.json(result);
    }

    // AUTO-LEARN: Add current IP with pending verification
    if (action === "auto-learn") {
      const description = data.description || "Auto-learned IP";
      const result = await autoLearnIP({
        userId,
        ip,
        description,
      });

      return NextResponse.json(result);
    }

    // VERIFY-PENDING: Verify pending IP entry
    if (action === "verify-pending") {
      const { entryId, verificationToken } = data;

      if (!entryId || !verificationToken) {
        return NextResponse.json(
          { error: "Entry ID and verification token required" },
          { status: 400 }
        );
      }

      const result = await verifyPendingIP(userId, entryId, verificationToken);
      return NextResponse.json(result);
    }

    // DETECT-VPN: Check if current IP appears to be VPN/Proxy
    if (action === "detect-vpn") {
      const result = detectVPNProxy(ip);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("IP Whitelist error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/security/ip-whitelist
 * Retrieve IP whitelist information
 */
export async function GET(request) {
  try {
    const userId = request.headers.get("x-user-id");

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 }
      );
    }

    // Get user's IP whitelist
    const whitelist = await getUserIPWhitelist(userId);
    const analytics = await getIPWhitelistAnalytics(userId);

    return NextResponse.json({
      success: true,
      whitelist,
      analytics,
      status: whitelist.length > 0 ? "configured" : "not_configured",
    });
  } catch (error) {
    console.error("Error fetching IP whitelist:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
