/**
 * AI Insights API Endpoint
 * GET /api/analytics/ai-insights
 * Generates AI-powered insights and recommendations
 */

import { getAnalyticsDashboardData } from '@/lib/analytics-engine';
import {
  generateAnalyticsInsights,
  getProfitOptimizationRecommendations,
  generateExecutiveSummary,
} from '@/lib/ai-insights';
import { generateSecurityRecommendations } from '@/lib/anomaly-detection';
import { getCollectionDocuments } from '@/lib/firestore-store';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeOptimization = searchParams.get('optimization') !== 'false';
    const includeSummary = searchParams.get('summary') !== 'false';
    const includeSecurity = searchParams.get('security') !== 'false';

    // Get analytics data
    const analyticsData = await getAnalyticsDashboardData();

    // Generate insights
    const insights = await generateAnalyticsInsights(analyticsData);

    let response = {
      insights,
      timestamp: new Date().toISOString(),
      dataQuality: 'good',
    };

    // Optional: Include profit optimization
    if (includeOptimization) {
      const optimization = await getProfitOptimizationRecommendations(analyticsData);
      response.profitOptimization = optimization;
    }

    // Optional: Include executive summary
    if (includeSummary) {
      const summary = await generateExecutiveSummary(analyticsData);
      response.executiveSummary = summary;
    }

    // Optional: Include security recommendations
    if (includeSecurity) {
      // Get recent security events
      const securityEvents = await getCollectionDocuments('activity_logs', {
        where: [['type', 'in', ['security_anomaly', 'failed_login', 'suspicious_activity']]],
        orderBy: 'timestamp',
        orderDirection: 'desc',
        limit: 20
      });

      const systemHealth = {
        failedLogins24h: securityEvents.filter(e => e.type === 'failed_login').length,
        blockedIPs: 0, // Should be tracked separately
        activeSessions: 0, // Should be calculated
        encryptionStatus: 'enabled',
        lastAudit: new Date().toISOString()
      };

      const securityRecs = await generateSecurityRecommendations(securityEvents, systemHealth);
      response.securityRecommendations = securityRecs;
    }

    return Response.json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error('AI Insights API error:', error);
    return Response.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    );
  }
}
