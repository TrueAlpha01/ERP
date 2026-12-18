/**
 * Analytics Dashboard API Endpoint
 * GET /api/analytics/dashboard
 * Returns all dashboard metrics and data
 */

import { getAnalyticsDashboardData, generateDailyStats } from '@/lib/analytics-engine';

export async function GET() {
  try {
    // Ensure today's stats are generated
    const today = new Date().toISOString().split('T')[0];
    await generateDailyStats(today);

    // Get dashboard data
    const dashboardData = await getAnalyticsDashboardData();

    return Response.json({
      success: true,
      data: dashboardData,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Dashboard API error:', error);
    return Response.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    );
  }
}
