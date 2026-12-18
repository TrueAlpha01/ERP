import { NextResponse } from "next/server";
import {
  createAPIKey,
  verifyAPIKey,
  rotateAPIKey,
  revokeAPIKey,
  suspendAPIKey,
  addIPRestriction,
  updateKeyPermissions,
  getUserAPIKeys,
  getAPIKeyAnalytics,
  detectAPIKeyAbuse,
} from "@/lib/api-key-management";
import { verifyAuth } from "@/lib/auth";

/**
 * POST /api/security/api-keys
 * Manage API keys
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

    // CREATE: Generate new API key
    if (action === "create") {
      const {
        name,
        permissions = [],
        expiresInDays = 365,
        maxRequests = 10000,
        rateLimit = 1000,
      } = data;

      if (!name) {
        return NextResponse.json(
          { error: "Key name required" },
          { status: 400 }
        );
      }

      const result = await createAPIKey({
        userId,
        organizationId: user.organizationId,
        name,
        permissions,
        expiresInDays,
        maxRequests,
        rateLimit,
      });

      return NextResponse.json(result);
    }

    // VERIFY: Verify API key validity
    if (action === "verify") {
      const { apiKey } = data;

      if (!apiKey) {
        return NextResponse.json(
          { error: "API key required" },
          { status: 400 }
        );
      }

      const result = await verifyAPIKey(apiKey);
      return NextResponse.json(result);
    }

    // ROTATE: Create new key, retire old one
    if (action === "rotate") {
      const { keyId } = data;

      if (!keyId) {
        return NextResponse.json(
          { error: "Key ID required" },
          { status: 400 }
        );
      }

      const result = await rotateAPIKey(keyId, user.organizationId, userId);
      return NextResponse.json(result);
    }

    // REVOKE: Permanently disable an API key
    if (action === "revoke") {
      const { keyId, reason } = data;

      if (!keyId) {
        return NextResponse.json(
          { error: "Key ID required" },
          { status: 400 }
        );
      }

      const result = await revokeAPIKey(
        keyId,
        user.organizationId,
        userId,
        reason || "manual revocation"
      );

      return NextResponse.json(result);
    }

    // SUSPEND: Temporarily block an API key
    if (action === "suspend") {
      const { keyId, reason } = data;

      if (!keyId) {
        return NextResponse.json(
          { error: "Key ID required" },
          { status: 400 }
        );
      }

      const result = await suspendAPIKey(keyId, user.organizationId, reason);
      return NextResponse.json(result);
    }

    // ADD-IP: Restrict key to specific IP
    if (action === "add-ip") {
      const { keyId, ip } = data;

      if (!keyId || !ip) {
        return NextResponse.json(
          { error: "Key ID and IP required" },
          { status: 400 }
        );
      }

      const result = await addIPRestriction(
        keyId,
        user.organizationId,
        ip,
        userId
      );

      return NextResponse.json(result);
    }

    // UPDATE-PERMISSIONS: Change key permissions
    if (action === "update-permissions") {
      const { keyId, permissions } = data;

      if (!keyId || !permissions) {
        return NextResponse.json(
          { error: "Key ID and permissions required" },
          { status: 400 }
        );
      }

      const result = await updateKeyPermissions(
        keyId,
        user.organizationId,
        permissions,
        userId
      );

      return NextResponse.json(result);
    }

    // DETECT-ABUSE: Analyze key for abuse patterns
    if (action === "detect-abuse") {
      const { keyId } = data;

      if (!keyId) {
        return NextResponse.json(
          { error: "Key ID required" },
          { status: 400 }
        );
      }

      const result = await detectAPIKeyAbuse(keyId, user.organizationId);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("API Key management error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/security/api-keys
 * Retrieve API key information
 */
export async function GET(request) {
  try {
    const userId = request.headers.get("x-user-id");
    const keyIdParam = request.nextUrl.searchParams.get("keyId");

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

    // GET analytics for specific key
    if (keyIdParam) {
      const analytics = await getAPIKeyAnalytics(keyIdParam, user.organizationId);

      if (!analytics) {
        return NextResponse.json(
          { error: "Key not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        analytics,
      });
    }

    // GET all keys for user
    const keys = await getUserAPIKeys(userId, user.organizationId);

    return NextResponse.json({
      success: true,
      keys,
      count: keys.length,
    });
  } catch (error) {
    console.error("Error fetching API keys:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
