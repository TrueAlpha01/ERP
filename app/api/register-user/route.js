import { NextResponse } from 'next/server';
import { getClientIP } from '../../../lib/utils/ip-utils.js';
import {
  getCollectionDocuments,
  setDocument,
} from '../../../lib/firestore-store.js';
import {
  ACCESS_STATUS,
  ROLES,
  deriveOrganizationKey,
  deriveOrganizationName,
} from '../../../lib/access-control.js';

/**
 * Register user and sync to system
 * This endpoint ensures all new users are tracked in the activity system
 */
export async function POST(request) {
  try {
    const {
      uid,
      email,
      phone,
      role: requestedRole,
      requestedRole: pendingRequestedRole,
      accessStatus: requestedAccessStatus,
      hierarchyNote = '',
      approvedPermissions = [],
      systemId,
      sessionId,
      loginAddress,
      loginUrl,
      referrer,
      userAgent: clientUserAgent,
      platform,
      screenSize,
      timezone,
      language,
    } = await request.json();

    if (!uid || !email) {
      return NextResponse.json(
        { error: 'Missing required fields: uid, email' },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();
    const clientIP = getClientIP(request);
    const organizationName = deriveOrganizationName({ email });
    const organizationKey = deriveOrganizationKey({ email, organizationName });
    const hasSuperAdmin = (
      await getCollectionDocuments('users', {
        where: {
          field: 'role',
          value: ROLES.SUPER_ADMIN,
        },
        limit: 1,
      })
    ).length > 0;

    const normalizedEmail = String(email || '').toLowerCase();
    const isPrimaryOwner =
      normalizedEmail === 'sanjayputta0304@gmail.com' || !hasSuperAdmin;
    const requestedRoleValue = pendingRequestedRole || requestedRole || null;
    const role = !hasSuperAdmin && !requestedRoleValue ? ROLES.SUPER_ADMIN : ROLES.PENDING;
    const accessStatus =
      requestedAccessStatus ||
      (role === ROLES.PENDING ? ACCESS_STATUS.PENDING_APPROVAL : ACCESS_STATUS.ACTIVE);
    const userAgent = clientUserAgent || request.headers.get('user-agent') || 'Unknown';

    await setDocument(
      `users/${uid}`,
      {
        uid,
        email: normalizedEmail,
        phone: phone || 'Not provided',
        role,
        requestedRole: role === ROLES.PENDING ? requestedRoleValue : null,
        accessStatus,
        hierarchyNote,
        organizationName,
        organizationKey,
        approvedPermissions,
        primarySuperAdmin: isPrimaryOwner,
        protectedAccount: isPrimaryOwner,
        createdAt: timestamp,
        createdDate: new Date().toLocaleDateString('en-IN'),
        createdIP: clientIP,
        createdSystemId: systemId || 'Unknown',
        createdSessionId: sessionId || 'Unknown',
        createdAddress: loginAddress || 'Unknown',
        createdUrl: loginUrl || 'Unknown',
        createdReferrer: referrer || '',
        createdUserAgent: userAgent,
        createdPlatform: platform || 'Unknown',
        createdScreenSize: screenSize || 'Unknown',
        createdTimezone: timezone || 'Unknown',
        createdLanguage: language || 'Unknown',
        lastLogin: null,
        lastLoginIP: null,
        lastLogout: null,
        lastLogoutIP: null,
        loginCount: 0,
        status: 'active',
        accountLocked: false,
        lockReason: '',
      },
      { merge: true }
    );

    const regLogId = `${uid}_registration_${Date.now()}`;
    await setDocument(`activity_logs/${regLogId}`, {
      uid,
      email: email.toLowerCase(),
      phone: phone || 'Not provided',
      action: 'REGISTRATION',
      timestamp,
      date: new Date().toLocaleDateString('en-IN'),
      time: new Date().toLocaleTimeString('en-IN'),
      ipAddress: clientIP,
      systemId: systemId || 'Unknown',
      sessionId: sessionId || 'Unknown',
      loginAddress: loginAddress || 'Unknown',
      loginUrl: loginUrl || 'Unknown',
      referrer: referrer || '',
      userAgent: userAgent,
      platform: platform || 'Unknown',
      screenSize: screenSize || 'Unknown',
      timezone: timezone || 'Unknown',
      language: language || 'Unknown',
      status: 'success',
      role,
      requestedRole: role === ROLES.PENDING ? requestedRoleValue : null,
      accessStatus,
    });

    return NextResponse.json({
      success: true,
      message: 'User registered and synced successfully',
      user: {
        uid,
        email: email.toLowerCase(),
        phone,
        role,
        requestedRole: role === ROLES.PENDING ? requestedRoleValue : null,
        accessStatus,
        organizationName,
        organizationKey,
        registeredAt: timestamp,
        registrationIP: clientIP,
      },
    });
  } catch (error) {
    console.error('Error registering user:', error);
    return NextResponse.json(
      { error: 'Failed to register user', details: error.message },
      { status: 500 }
    );
  }
}
