/**
 * API Route: AI Agents
 * Handle autonomous AI agent execution and analysis
 */

import {
  runSupplyChainAgent,
  runDemandForecastingAgent,
  runCustomerAnalyticsAgent,
  runProfitOptimizationAgent,
  runRiskAssessmentAgent,
} from "../../../lib/ai-agents-expansion.js";
import { storeUsageMetric } from "../../../lib/usage-tracker.js";

export async function POST(request) {
  try {
    const body = await request.json();
    const { agentType, data, userId } = body;

    let result;
    const startTime = Date.now();

    switch (agentType) {
      case "supply_chain":
        result = await runSupplyChainAgent(data);
        break;

      case "demand_forecasting":
        result = await runDemandForecastingAgent(data);
        break;

      case "customer_analytics":
        result = await runCustomerAnalyticsAgent(data);
        break;

      case "profit_optimization":
        result = await runProfitOptimizationAgent(data);
        break;

      case "risk_assessment":
        result = await runRiskAssessmentAgent(data);
        break;

      default:
        return Response.json(
          { error: "Unknown agent type" },
          { status: 400 }
        );
    }

    // Track usage
    const executionTime = Date.now() - startTime;
    await storeUsageMetric({
      userId,
      action: `ai_agent_${agentType}`,
      inputSize: JSON.stringify(data).length,
      executionTime,
      timestamp: new Date().toISOString(),
    });

    return Response.json({
      agentType,
      result,
      executionTime,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("AI agent error:", error);
    return Response.json(
      { error: "AI agent execution failed", details: error.message },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentType = searchParams.get("type");

    return Response.json({
      message: "AI agents endpoint",
      availableAgents: [
        "supply_chain",
        "demand_forecasting",
        "customer_analytics",
        "profit_optimization",
        "risk_assessment",
      ],
      requestedAgent: agentType,
    });
  } catch (error) {
    console.error("AI agent info error:", error);
    return Response.json(
      { error: "Failed to retrieve agent info" },
      { status: 500 }
    );
  }
}
