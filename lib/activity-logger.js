/**
 * Activity Logging System
 * Comprehensive tracking of user actions and system events
 */

import { getCollectionDocuments, createDocument } from './firestore-store.js';

/**
 * Activity types
 */
export const ActivityTypes = {
  LOGIN: 'login',
  LOGOUT: 'logout',
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  EXPORT: 'export',
  IMPORT: 'import',
  ACCESS_GRANTED: 'access_granted',
  ACCESS_DENIED: 'access_denied',
  PERMISSION_CHANGE: 'permission_change',
  SECURITY_ALERT: 'security_alert',
  ERROR: 'error',
};

/**
 * Log user activity
 */
export async function logActivity(activityData) {
  try {
    const {
      userId,
      email,
      action,
      resource,
      details = {},
      ipAddress = 'unknown',
      userAgent = 'unknown',
      success = true,
      errorMessage = null,
    } = activityData;

    const logEntry = {
      userId,
      email: email?.toLowerCase() || 'system',
      action,
      resource,
      details,
      ipAddress,
      userAgent,
      success,
      errorMessage,
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    // Store in Firestore
    await createDocument('activity_logs', logEntry);

    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[${action}] ${email} - ${resource}:`, details);
    }

    return logEntry;
  } catch (error) {
    console.error('Error logging activity:', error);
    return null;
  }
}

/**
 * Retrieve activity logs with filters
 */
export async function getActivityLogs(filters = {}) {
  try {
    const {
      userId = null,
      action = null,
      startDate = null,
      endDate = null,
      limit = 100,
    } = filters;

    let logs = await getCollectionDocuments('activity_logs', {
      orderBy: 'timestamp',
      orderDirection: 'desc',
      limit,
    });

    // Apply filters
    if (userId) {
      logs = logs.filter(log => log.userId === userId);
    }

    if (action) {
      logs = logs.filter(log => log.action === action);
    }

    if (startDate && endDate) {
      const start = new Date(startDate).getTime();
      const end = new Date(endDate).getTime();
      logs = logs.filter(log => {
        const logTime = new Date(log.timestamp).getTime();
        return logTime >= start && logTime <= end;
      });
    }

    return logs;
  } catch (error) {
    console.error('Error retrieving activity logs:', error);
    return [];
  }
}

/**
 * Get activity summary for dashboard
 */
export async function getActivitySummary(timeWindowMinutes = 60) {
  try {
    const allLogs = await getCollectionDocuments('activity_logs', {
      orderBy: 'timestamp',
      orderDirection: 'desc',
      limit: 1000,
    });

    const cutoffTime = Date.now() - timeWindowMinutes * 60 * 1000;
    const recentLogs = allLogs.filter(
      log => new Date(log.timestamp).getTime() > cutoffTime
    );

    const summary = {
      totalActions: recentLogs.length,
      successfulActions: recentLogs.filter(log => log.success).length,
      failedActions: recentLogs.filter(log => !log.success).length,
      uniqueUsers: [...new Set(recentLogs.map(log => log.userId))].length,
      actionsByType: {},
      topUsers: {},
      securityAlerts: recentLogs.filter(
        log => log.action === ActivityTypes.SECURITY_ALERT
      ),
    };

    // Count actions by type
    recentLogs.forEach(log => {
      summary.actionsByType[log.action] =
        (summary.actionsByType[log.action] || 0) + 1;
      summary.topUsers[log.email] = (summary.topUsers[log.email] || 0) + 1;
    });

    // Sort top users
    summary.topUsers = Object.entries(summary.topUsers)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .reduce((obj, [key, val]) => ({ ...obj, [key]: val }), {});

    return summary;
  } catch (error) {
    console.error('Error generating activity summary:', error);
    return null;
  }
}

/**
 * Audit user access attempts
 */
export async function auditAccessAttempt(accessData) {
  try {
    const {
      userId,
      email,
      resource,
      permission,
      granted = false,
      ipAddress = 'unknown',
    } = accessData;

    const action = granted
      ? ActivityTypes.ACCESS_GRANTED
      : ActivityTypes.ACCESS_DENIED;

    return await logActivity({
      userId,
      email,
      action,
      resource,
      details: {
        permission,
        attemptedAccess: resource,
      },
      ipAddress,
      success: granted,
    });
  } catch (error) {
    console.error('Error auditing access attempt:', error);
    return null;
  }
}

/**
 * Log security event
 */
export async function logSecurityEvent(eventData) {
  try {
    const {
      userId,
      email,
      eventType,
      severity = 'medium',
      details = {},
      ipAddress = 'unknown',
    } = eventData;

    return await logActivity({
      userId,
      email,
      action: ActivityTypes.SECURITY_ALERT,
      resource: `security:${eventType}`,
      details: {
        eventType,
        severity,
        ...details,
      },
      ipAddress,
      success: false,
      errorMessage: `Security event: ${eventType}`,
    });
  } catch (error) {
    console.error('Error logging security event:', error);
    return null;
  }
}

/**
 * Clear old logs (retention policy)
 */
export async function cleanupOldLogs(retentionDays = 90) {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const allLogs = await getCollectionDocuments('activity_logs', {
      limit: 10000,
    });

    const oldLogs = allLogs.filter(
      log => new Date(log.timestamp) < cutoffDate
    );

    console.log(`Cleaning up ${oldLogs.length} old activity logs`);
    return { removed: oldLogs.length };
  } catch (error) {
    console.error('Error cleaning up logs:', error);
    return { removed: 0 };
  }
}
