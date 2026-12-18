import { NextResponse } from "next/server";
import {
  generateTwoFactorSecret,
  generateQRCode,
  verifyTOTP,
  generateBackupCodes,
  generateDeviceFingerprint,
  createTrustedDevice,
  create2FASessionToken,
  is2FAEnforcedForRole,
  generate2FAInstructions,
  get2FAStatus,
} from "@/lib/two-factor-auth";
import { verifyAuth } from "@/lib/auth";
import { store } from "@/lib/store";

/**
 * POST /api/auth/two-factor
 * Handles all 2FA operations: setup, verify, token generation
 */
export async function POST(request) {
  try {
    const { action, ...data } = await request.json();
    const userId = request.headers.get("x-user-id");

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 }
      );
    }

    // SETUP: Generate TOTP secret and QR code
    if (action === "setup") {
      const secret = generateTwoFactorSecret();
      const qrCode = await generateQRCode({
        userEmail: user.email,
        secret,
      });

      // Store temporary setup in memory (not yet confirmed)
      const setupToken = `setup_${Date.now()}`;

      return NextResponse.json({
        success: true,
        setupToken,
        secret,
        qrCode,
        instructions: generate2FAInstructions({
          email: user.email,
          secret,
        }),
      });
    }

    // VERIFY: Confirm TOTP token and enable 2FA
    if (action === "verify") {
      const { token, secret } = data;

      if (!token || !secret) {
        return NextResponse.json(
          { error: "Token and secret required" },
          { status: 400 }
        );
      }

      // Verify the token
      const isValid = verifyTOTP({ token, secret });
      if (!isValid) {
        return NextResponse.json(
          { error: "Invalid TOTP token" },
          { status: 400 }
        );
      }

      // Generate backup codes
      const backupCodes = generateBackupCodes();

      // Store 2FA settings in Firestore
      const twoFactorDoc = {
        userId,
        secret,
        enabled: true,
        enabledAt: new Date().toISOString(),
        backupCodes: backupCodes.map((code) => ({
          code: code.hashed,
          used: false,
          usedAt: null,
        })),
        recoveryEmail: user.email,
        trustedDevices: [],
        backupMethod: "codes",
      };

      await store.set(`twoFactor/${userId}`, twoFactorDoc);

      // Log the 2FA setup
      await store.add("audit_logs", {
        userId,
        action: "2FA_ENABLED",
        timestamp: new Date().toISOString(),
        details: {
          method: "TOTP",
          email: user.email,
        },
        ipAddress: request.headers.get("x-forwarded-for") || "unknown",
      });

      return NextResponse.json({
        success: true,
        message: "2FA enabled successfully",
        backupCodes: backupCodes.map((c) => c.plain), // Show plain codes only once
        warning: "Save your backup codes in a secure location",
      });
    }

    // VERIFY-TOKEN: Verify 2FA during login
    if (action === "verify-token") {
      const { token, skipDeviceTrust } = data;

      if (!token) {
        return NextResponse.json(
          { error: "Token required" },
          { status: 400 }
        );
      }

      const twoFactorDoc = await store.get(`twoFactor/${userId}`);
      if (!twoFactorDoc || !twoFactorDoc.enabled) {
        return NextResponse.json(
          { error: "2FA not enabled" },
          { status: 400 }
        );
      }

      // Try TOTP first
      const totpValid = verifyTOTP({
        token,
        secret: twoFactorDoc.secret,
      });

      let isValid = totpValid;

      // If TOTP fails, try backup code
      if (!isValid && token.length >= 10) {
        const backupCodeIndex = twoFactorDoc.backupCodes.findIndex(
          (bc) => bc.code === token && !bc.used
        );
        if (backupCodeIndex >= 0) {
          // Mark backup code as used
          twoFactorDoc.backupCodes[backupCodeIndex].used = true;
          twoFactorDoc.backupCodes[backupCodeIndex].usedAt = new Date().toISOString();
          await store.set(`twoFactor/${userId}`, twoFactorDoc);
          isValid = true;

          await store.add("audit_logs", {
            userId,
            action: "BACKUP_CODE_USED",
            timestamp: new Date().toISOString(),
            details: { codeIndex: backupCodeIndex },
          });
        }
      }

      if (!isValid) {
        return NextResponse.json(
          { error: "Invalid 2FA token" },
          { status: 400 }
        );
      }

      // Generate 2FA session token
      const sessionToken = create2FASessionToken({
        userId,
        expiresIn: 3600, // 1 hour
      });

      // Handle device trust if requested
      if (!skipDeviceTrust) {
        const deviceFingerprint = generateDeviceFingerprint(request);
        const trustedDevice = createTrustedDevice({
          userId,
          fingerprint: deviceFingerprint.fingerprint,
          userAgent: deviceFingerprint.userAgent,
          name: data.deviceName || "Unknown Device",
          trustFor: 30, // 30 days
        });

        twoFactorDoc.trustedDevices.push(trustedDevice);
        if (twoFactorDoc.trustedDevices.length > 10) {
          twoFactorDoc.trustedDevices = twoFactorDoc.trustedDevices.slice(-10);
        }
        await store.set(`twoFactor/${userId}`, twoFactorDoc);
      }

      return NextResponse.json({
        success: true,
        sessionToken,
        message: "2FA token verified",
      });
    }

    // BACKUP-CODES: Generate new backup codes
    if (action === "regenerate-backup-codes") {
      const twoFactorDoc = await store.get(`twoFactor/${userId}`);
      if (!twoFactorDoc || !twoFactorDoc.enabled) {
        return NextResponse.json(
          { error: "2FA not enabled" },
          { status: 400 }
        );
      }

      const newBackupCodes = generateBackupCodes();
      twoFactorDoc.backupCodes = newBackupCodes.map((code) => ({
        code: code.hashed,
        used: false,
        usedAt: null,
      }));

      await store.set(`twoFactor/${userId}`, twoFactorDoc);

      // Log the regeneration
      await store.add("audit_logs", {
        userId,
        action: "BACKUP_CODES_REGENERATED",
        timestamp: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        backupCodes: newBackupCodes.map((c) => c.plain),
        warning: "Your previous backup codes are now invalid",
      });
    }

    // DISABLE: Disable 2FA
    if (action === "disable") {
      // Verify password first
      const isPasswordValid = await verifyAuth(request, { passwordRequired: true });
      if (!isPasswordValid) {
        return NextResponse.json(
          { error: "Invalid password" },
          { status: 401 }
        );
      }

      const twoFactorDoc = await store.get(`twoFactor/${userId}`);
      if (!twoFactorDoc) {
        return NextResponse.json(
          { error: "2FA not enabled" },
          { status: 400 }
        );
      }

      twoFactorDoc.enabled = false;
      twoFactorDoc.disabledAt = new Date().toISOString();

      await store.set(`twoFactor/${userId}`, twoFactorDoc);

      // Log the disabling
      await store.add("audit_logs", {
        userId,
        action: "2FA_DISABLED",
        timestamp: new Date().toISOString(),
        severity: "high",
      });

      return NextResponse.json({
        success: true,
        message: "2FA disabled successfully",
      });
    }

    return NextResponse.json(
      { error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("2FA error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/auth/two-factor
 * Retrieve 2FA status and settings
 */
export async function GET(request) {
  try {
    const userId = request.headers.get("x-user-id");

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await verifyAuth(request);
    if (!user) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 }
      );
    }

    // Get 2FA status
    const twoFactorDoc = await store.get(`twoFactor/${userId}`);

    if (!twoFactorDoc) {
      return NextResponse.json({
        success: true,
        enabled: false,
        isMandatory: is2FAEnforcedForRole(user.role),
      });
    }

    // Get backup code status
    const unusedBackupCodes = twoFactorDoc.backupCodes.filter((bc) => !bc.used).length;

    // Get device trust info
    const trustedDevicesAvailable = (twoFactorDoc.trustedDevices || []).map(
      (device) => ({
        id: device.id,
        name: device.name,
        lastUsed: device.lastUsedAt,
        createdAt: device.createdAt,
      })
    );

    return NextResponse.json({
      success: true,
      status: get2FAStatus({
        userId,
        twoFactorDoc,
      }),
      enabled: twoFactorDoc.enabled,
      method: "TOTP",
      isMandatory: is2FAEnforcedForRole(user.role),
      backupCodesRemaining: unusedBackupCodes,
      trustedDevices: trustedDevicesAvailable,
      enabledAt: twoFactorDoc.enabledAt,
      recoveryEmail: twoFactorDoc.recoveryEmail,
    });
  } catch (error) {
    console.error("Error fetching 2FA status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
