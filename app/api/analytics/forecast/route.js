/**
 * Growth Forecast API Endpoint
 * GET /api/analytics/forecast
 * Generate sales and profit forecasts
 */

import { generateForecast } from '@/lib/analytics-engine';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days')) || 30;

    if (days < 1 || days > 365) {
      return Response.json(
        {
          success: false,
          error: 'Days must be between 1 and 365',
        },
        { status: 400 }
      );
    }

    const forecast = await generateForecast(days);

    return Response.json({
      success: true,
      data: {
        ...forecast,
        forecastDays: days,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Forecast API error:', error);
    return Response.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    );
  }
}
