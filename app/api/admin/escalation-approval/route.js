import { NextResponse } from 'next/server';
import {
  PRIMARY_SUPER_ADMIN_EMAIL,
} from '../../../../lib/access-control.js';
import {
  getDocument,
  updateDocument,
  createDocument,
} from '../../../../lib/firestore-store.js';

/**
 * Approve or reject escalation requests for admin-level role changes
 * Only the primary super admin can approve escalations
 */
export async function POST(request) {
  try {
    const {
      escalationId,
      approverEmail,
      approverUid,
      action,
      rejectionReason,
    } = await request.json();

    if (!escalationId || !approverEmail || !action) {
      return NextResponse.json(
        {
          error: 'Missing required fields: escalationId, approverEmail, action',
        },
        { status: 400 }
      );
    }

    const normalizedApproverEmail = String(approverEmail || '').toLowerCase();

    if (normalizedApproverEmail !== PRIMARY_SUPER_ADMIN_EMAIL) {
      return NextResponse.json(
        {
          error: 'Unauthorized: Only the primary super admin can approve escalations',
          code: 'INSUFFICIENT_PRIVILEGE',
        },
        { status: 403 }
      );
    }

    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json(
        {
          error: 'Invalid action. Must be "approve" or "reject"',
        },
        { status: 400 }
      );
    }

    const escalationLog = await getDocument(`escalation_logs/${escalationId}`);
    if (!escalationLog) {
      return NextResponse.json(
        { error: 'Escalation request not found' },
        { status: 404 }
      );
    }

    if (escalationLog.status !== 'pending_approval') {
      return NextResponse.json(
        {
          error: 'Escalation request has already been processed',
          status: escalationLog.status,
        },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();

    if (action === 'approve') {
      const targetUser = await getDocument(`users/${escalationLog.targetUserId}`);
      if (!targetUser) {
        return NextResponse.json(
          { error: 'Target user not found' },
          { status: 404 }
        );
      }

      await updateDocument(`users/${escalationLog.targetUserId}`, {
        role: escalationLog.newRole,
        updatedAt: timestamp,
        lastRoleUpdatedBy: normalizedApproverEmail,
      });

      await updateDocument(`escalation_logs/${escalationId}`, {
        status: 'approved',
        approvedAt: timestamp,
        approvedBy: normalizedApproverEmail,
        updatedAt: timestamp,
      });

      await createDocument('activity_logs', {
        action: 'ESCALATION_APPROVED',
        email: normalizedApproverEmail,
        phone: 'N/A',
        uid: approverUid,
        status: 'success',
        timestamp,
        date: new Date().toLocaleDateString('en-IN'),
        time: new Date().toLocaleTimeString('en-IN'),
        ipAddress: 'System',
        userAgent: 'API',
        escalationId,
        targetUser: escalationLog.targetEmail,
        approvedRole: escalationLog.newRole,
        requestedBy: escalationLog.actorEmail,
      });

      return NextResponse.json({
        success: true,
        message: `Escalation approved. User ${escalationLog.targetEmail} role updated to ${escalationLog.newRole}`,
      });
    } else {
      await updateDocument(`escalation_logs/${escalationId}`, {
        status: 'rejected',
        rejectedAt: timestamp,
        rejectedBy: normalizedApproverEmail,
        rejectionReason: rejectionReason || '',
        updatedAt: timestamp,
      });

      await createDocument('activity_logs', {
        action: 'ESCALATION_REJECTED',
        email: normalizedApproverEmail,
        phone: 'N/A',
        uid: approverUid,
        status: 'success',
        timestamp,
        date: new Date().toLocaleDateString('en-IN'),
        time: new Date().toLocaleTimeString('en-IN'),
        ipAddress: 'System',
        userAgent: 'API',
        escalationId,
        targetUser: escalationLog.targetEmail,
        requestedBy: escalationLog.actorEmail,
        rejectionReason: rejectionReason || '',
      });

      return NextResponse.json({
        success: true,
        message: 'Escalation rejected',
      });
    }
  } catch (error) {
    console.error('Error processing escalation:', error);
    return NextResponse.json(
      { error: 'Failed to process escalation', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Get pending escalation requests for the primary super admin
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const approverEmail = searchParams.get('approverEmail');

    if (!approverEmail) {
      return NextResponse.json(
        { error: 'Missing approverEmail parameter' },
        { status: 400 }
      );
    }

    const normalizedEmail = String(approverEmail || '').toLowerCase();

    if (normalizedEmail !== PRIMARY_SUPER_ADMIN_EMAIL) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          code: 'INSUFFICIENT_PRIVILEGE',
        },
        { status: 403 }
      );
    }

    const { getCollectionDocuments } = await import(
      '../../../../lib/firestore-store.js'
    );

    const escalations = await getCollectionDocuments('escalation_logs', {
      where: {
        field: 'status',
        value: 'pending_approval',
      },
      orderBy: 'createdAt',
      orderDirection: 'desc',
    });

    return NextResponse.json({
      success: true,
      escalations,
      count: escalations.length,
    });
  } catch (error) {
    console.error('Error fetching escalations:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch escalation requests',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
