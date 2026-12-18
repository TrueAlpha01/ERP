/**
 * API Route: Super Admin Protection Validation
 * Validates and enforces Super Admin protection rules
 */

import {
  validateRoleModification,
  validateAccountDeletion,
  validateAccountLocking,
  validatePermissionChange,
} from "../../../lib/super-admin-protection.js";
import {
  logRoleModificationAttempt,
  logAccountDeletionAttempt,
  logAccountLockingAttempt,
  logPermissionChangeAttempt,
} from "../../../lib/security-audit-logger.js";
import { getClientIP, getUserAgent } from "../../../lib/request-utils.js";

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      action, // 'role_modification', 'account_deletion', 'account_locking', 'permission_change'
      actor,
      target,
      newRole,
      permission,
    } = body;

    const ipAddress = getClientIP(request);
    const userAgent = getUserAgent(request);

    let validation;

    switch (action) {
      case "role_modification":
        validation = validateRoleModification(actor, target, newRole);
        await logRoleModificationAttempt({
          actor,
          target,
          newRole,
          allowed: validation.allowed,
          reason: validation.reason,
          ipAddress,
          userAgent,
        });
        break;

      case "account_deletion":
        validation = validateAccountDeletion(actor, target);
        await logAccountDeletionAttempt({
          actor,
          target,
          allowed: validation.allowed,
          reason: validation.reason,
          ipAddress,
          userAgent,
        });
        break;

      case "account_locking":
        validation = validateAccountLocking(actor, target);
        await logAccountLockingAttempt({
          actor,
          target,
          allowed: validation.allowed,
          reason: validation.reason,
          ipAddress,
          userAgent,
        });
        break;

      case "permission_change":
        validation = validatePermissionChange(actor, target, permission);
        await logPermissionChangeAttempt({
          actor,
          target,
          permission,
          allowed: validation.allowed,
          reason: validation.reason,
          ipAddress,
          userAgent,
        });
        break;

      default:
        return Response.json(
          { error: "Unknown action" },
          { status: 400 }
        );
    }

    return Response.json({
      allowed: validation.allowed,
      reason: validation.reason,
      severity: validation.severity,
      blockingRule: validation.blockingRule,
    });
  } catch (error) {
    console.error("Protection validation error:", error);
    return Response.json(
      { error: "Protection validation failed" },
      { status: 500 }
    );
  }
}
