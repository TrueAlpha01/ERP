import { NextResponse } from 'next/server';
import {
  ROLES,
  PRIMARY_SUPER_ADMIN_EMAIL,
  ROLE_HIERARCHY_LIMITS,
  isProtectedAccount,
} from '../../../../lib/access-control.js';
import {
  getDocument,
  getCollectionDocuments,
  updateDocument,
  createDocument,
} from '../../../../lib/firestore-store.js';

/**
 * Assign or modify user roles with strict hierarchy enforcement
 * Requires primary super admin approval for admin-level role changes
 */
export async function POST(request) {
  try {
    const {
      actorEmail,
      actorUid,
      targetUserId,
      newRole,
      reason,
    } = await request.json();

    if (!actorEmail || !actorUid || !targetUserId || !newRole) {
      return NextResponse.json(
        { error: 'Missing required fields: actorEmail, actorUid, targetUserId, newRole' },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();
    const normalizedActorEmail = String(actorEmail || '').toLowerCase();

    if (normalizedActorEmail !== PRIMARY_SUPER_ADMIN_EMAIL) {
      return NextResponse.json(
        {
          error: 'Unauthorized: Only the primary super admin can assign roles',
          code: 'INSUFFICIENT_PRIVILEGE',
        },
        { status: 403 }
      );
    }

    const targetUser = await getDocument(`users/${targetUserId}`);
    if (!targetUser) {
      return NextResponse.json(
        { error: 'Target user not found' },
        { status: 404 }
      );
    }

    if (isProtectedAccount(targetUser)) {
      return NextResponse.json(
        {
          error: 'Cannot modify role of protected account',
          code: 'PROTECTED_ACCOUNT',
        },
        { status: 403 }
      );
    }

    let requiresApproval = false;
    let escalationAction = null;
    let currentAdminCount = 0;

    if ([ROLES.ADMIN, ROLES.SUPER_ADMIN].includes(newRole)) {
      const adminUsers = await getCollectionDocuments('users', {
        where: {
          field: 'role',
          value: ROLES.ADMIN,
        },
      });
      currentAdminCount = adminUsers.length;

      const isPromotingToAdmin = newRole === ROLES.ADMIN && targetUser.role !== ROLES.ADMIN;
      if (
        isPromotingToAdmin &&
        currentAdminCount >= ROLE_HIERARCHY_LIMITS.MAX_ADMINS
      ) {
        return NextResponse.json(
          {
            error: `Cannot exceed maximum admin limit of ${ROLE_HIERARCHY_LIMITS.MAX_ADMINS}`,
            code: 'ADMIN_LIMIT_EXCEEDED',
            currentAdminCount,
            maxAdmins: ROLE_HIERARCHY_LIMITS.MAX_ADMINS,
          },
          { status: 400 }
        );
      }

      requiresApproval = true;
      escalationAction = newRole === ROLES.ADMIN
        ? 'assign_admin_role'
        : 'assign_super_admin_role';
    }

    if (requiresApproval) {
      const escalationLogId = `escalation_${actorUid}_${targetUserId}_${Date.now()}`;
      await createDocument('escalation_logs', {
        id: escalationLogId,
        action: escalationAction,
        actorEmail: normalizedActorEmail,
        actorUid,
        targetUserId,
        targetEmail: targetUser?.email || 'Unknown',
        newRole,
        oldRole: targetUser?.role || 'None',
        reason: reason || '',
        status: 'pending_approval',
        createdAt: timestamp,
        updatedAt: timestamp,
        approvedAt: null,
        approvedBy: null,
        rejectedAt: null,
        rejectedBy: null,
        rejectionReason: '',
      });

      await createDocument('activity_logs', {
        action: 'ESCALATION_REQUEST',
        email: normalizedActorEmail,
        phone: 'N/A',
        uid: actorUid,
        status: 'pending',
        timestamp,
        date: new Date().toLocaleDateString('en-IN'),
        time: new Date().toLocaleTimeString('en-IN'),
        ipAddress: 'System',
        userAgent: 'API',
        escalationAction,
        targetUser: targetUser?.email,
        newRole,
        reason: reason || '',
      });

      return NextResponse.json({
        success: true,
        message:
          'Role assignment requires primary super admin approval. Escalation request created.',
        escalationId: escalationLogId,
        requiresApproval: true,
      });
    }

    await updateDocument(`users/${targetUserId}`, {
      role: newRole,
      updatedAt: timestamp,
      lastRoleUpdatedBy: normalizedActorEmail,
    });

    await createDocument('activity_logs', {
      action: 'ROLE_ASSIGNED',
      email: normalizedActorEmail,
      phone: 'N/A',
      uid: actorUid,
      status: 'success',
      timestamp,
      date: new Date().toLocaleDateString('en-IN'),
      time: new Date().toLocaleTimeString('en-IN'),
      ipAddress: 'System',
      userAgent: 'API',
      targetUser: targetUser?.email,
      oldRole: targetUser?.role || 'None',
      newRole,
      reason: reason || '',
    });

    return NextResponse.json({
      success: true,
      message: `Role updated to ${newRole} successfully`,
      requiresApproval: false,
    });
  } catch (error) {
    console.error('Error assigning role:', error);
    return NextResponse.json(
      { error: 'Failed to assign role', details: error.message },
      { status: 500 }
    );
  }
}
