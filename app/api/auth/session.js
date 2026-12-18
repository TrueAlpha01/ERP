import { NextResponse } from "next/server";
import {
  createSession,
  verifySession,
  refreshSession,
  recordSessionActivity,
  terminateSession,
  terminateAllSessions,
  getUserActiveSessions,
  getSessionDetails,
  checkSuspiciousActivity,
  getTimeoutConfig,
  updateTimeoutConfig,
  getSessionAnalytics,
} from "@/lib/session-timeout";
import { verifyAuth } from "@/lib/auth";

/**
 * POST /api/auth/session
 * Manage session lifecycle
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

    const ipAddress =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    // CREATE: Create new session
    if (action === "create") {
      const result = await createSession({
        userId,
        userRole: user.role,
        email: user.email,
        ipAddress,
        userAgent,
        organizationId: user.organizationId,
      });

      return NextResponse.json(result);
    }

    // VERIFY: Check session validity
    if (action === "verify") {
      const { sessionId } = data;

      if (!sessionId) {
        return NextResponse.json(
          { error: "Session ID required" },
          { status: 400 }
        );
      }

      const result = await verifySession(sessionId, userId);
      return NextResponse.json(result);
    }

    // REFRESH: Extend idle timeout
    if (action === "refresh") {
      const { sessionId } = data;

      if (!sessionId) {
        return NextResponse.json(
          { error: "Session ID required" },
          { status: 400 }
        );
      }

      const result = await refreshSession(sessionId, userId);
      return NextResponse.json(result);
    }

    // RECORD-ACTIVITY: Log session activity
    if (action === "record-activity") {
      const { sessionId, activityAction, details, severity } = data;

      if (!sessionId || !activityAction) {
        return NextResponse.json(
          { error: "Session ID and action required" },
          { status: 400 }
        );
      }

      const result = await recordSessionActivity({
        sessionId,
        userId,
        action: activityAction,
        details,
        severity: severity || "low",
      });

      return NextResponse.json(result);
    }

    // TERMINATE: End specific session
    if (action === "terminate") {
      const { sessionId, reason } = data;

      if (!sessionId) {
        return NextResponse.json(
          { error: "Session ID required" },
          { status: 400 }
        );
      }

      const result = await terminateSession(sessionId, userId, reason || "manual");
      return NextResponse.json(result);
    }

    // TERMINATE-ALL: Logout from all devices
    if (action === "terminate-all") {
      const { excludeSessionId } = data;

      const result = await terminateAllSessions(userId, excludeSessionId);
      return NextResponse.json(result);
    }

    // CHECK-SUSPICIOUS: Analyze session for suspicious activity
    if (action === "check-suspicious") {
      const { sessionId } = data;

      if (!sessionId) {
        return NextResponse.json(
          { error: "Session ID required" },
          { status: 400 }
        );
      }

      const result = await checkSuspiciousActivity(sessionId, userId);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Session error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/auth/session
 * Retrieve session information
 */
export async function GET(request) {
  try {
    const userId = request.headers.get("x-user-id");
    const sessionId = request.headers.get("x-session-id");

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

    // GET specific session details
    if (sessionId) {
      const details = await getSessionDetails(sessionId, userId);

      if (!details) {
        return NextResponse.json(
          { error: "Session not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        session: details,
      });
    }

    // GET all active sessions
    const activeSessions = await getUserActiveSessions(userId);
    const analytics = await getSessionAnalytics(userId);
    const timeoutConfig = getTimeoutConfig(user.role);

    return NextResponse.json({
      success: true,
      activeSessions,
      analytics,
      timeoutConfig,
      userRole: user.role,
      isAdmin:
        ["ADMIN", "SUPER_ADMIN", "FINANCE_ADMIN"].includes(user.role) || false,
    });
  } catch (error) {
    console.error("Error fetching session:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/auth/session
 * Update session configurations (admin only)
 */
export async function PUT(request) {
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

    // Only admins can update configs
    if (!["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    // UPDATE-TIMEOUT-CONFIG: Update timeout settings by role
    if (action === "update-timeout-config") {
      const { targetRole, idleMinutes, absoluteMinutes } = data;

      if (!targetRole || !idleMinutes || !absoluteMinutes) {
        return NextResponse.json(
          { error: "All timeout fields required" },
          { status: 400 }
        );
      }

      const result = await updateTimeoutConfig(
        user.organizationId,
        targetRole,
        idleMinutes,
        absoluteMinutes
      );

      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Session update error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
