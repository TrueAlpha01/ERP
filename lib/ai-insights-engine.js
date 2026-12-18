/**
 * AI Insights Layer
 * Anomaly detection, predictive analytics, and smart assistant
 * Enterprise Blueprint Section 9: "AI INTEGRATION LAYER"
 */

import { Anthropic } from "@anthropic-ai/sdk";
import { getCollectionDocuments } from "./firestore-store.js";

const client = new Anthropic();

/**
 * Anomaly Detection System
 * Detects unusual login patterns and abnormal transactions
 */
export async function detectLoginAnomalies() {
  try {
    const logs = await getCollectionDocuments("activity_logs", {
      orderBy: "timestamp",
      orderDirection: "desc",
      limit: 100,
    });

    // Analyze for anomalies
    const anomalies = [];
    const userLoginMap = {};

    for (const log of logs) {
      if (log.action !== "login") continue;

      if (!userLoginMap[log.userId]) {
        userLoginMap[log.userId] = [];
      }
      userLoginMap[log.userId].push(log);
    }

    // Check for unusual patterns
    for (const [userId, userLogs] of Object.entries(userLoginMap)) {
      if (userLogs.length < 3) continue;

      const times = userLogs.map((l) => new Date(l.timestamp).getHours());
      const locations = userLogs.map((l) => l.ipAddress);

      // Unusual time pattern
      const avgHour = times.reduce((a, b) => a + b) / times.length;
      const timeDeviation = Math.max(...times) - Math.min(...times);

      if (timeDeviation > 12) {
        anomalies.push({
          type: "UNUSUAL_LOGIN_TIME",
          userId,
          severity: "medium",
          message: `User ${userId} logged in at unusual times`,
          details: { times, avgHour, variance: timeDeviation },
        });
      }

      // Multiple IP addresses in short time
      const uniqueIPs = new Set(locations);
      if (uniqueIPs.size > 3 && userLogs.length <= 5) {
        anomalies.push({
          type: "MULTIPLE_IP_LOGINS",
          userId,
          severity: "high",
          message: `User ${userId} logged in from multiple IPs in short time`,
          details: { ips: Array.from(uniqueIPs), count: userLogs.length },
        });
      }
    }

    return anomalies;
  } catch (error) {
    console.error("Error detecting login anomalies:", error);
    return [];
  }
}

/**
 * Detect Abnormal Transaction Patterns
 */
export async function detectAbnormalTransactions() {
  try {
    const payments = await getCollectionDocuments("payments", {
      limit: 200,
      orderBy: "processedAt",
      orderDirection: "desc",
    });

    const anomalies = [];
    const amounts = payments.map((p) => p.amount);

    if (amounts.length < 5) return anomalies;

    // Calculate statistics
    const avg = amounts.reduce((a, b) => a + b) / amounts.length;
    const stdDev = Math.sqrt(
      amounts.reduce((sq, n) => sq + Math.pow(n - avg, 2), 0) /
        amounts.length
    );

    // Find outliers (more than 2 std devs from mean)
    for (const payment of payments) {
      if (Math.abs(payment.amount - avg) > 2 * stdDev) {
        anomalies.push({
          type: "UNUSUAL_TRANSACTION_AMOUNT",
          paymentId: payment.id,
          severity: payment.amount > avg ? "high" : "medium",
          message: `Unusual transaction amount: ₹${payment.amount}`,
          details: {
            amount: payment.amount,
            average: avg,
            stdDev,
            zScore: (payment.amount - avg) / stdDev,
          },
        });
      }
    }

    // Detect rapid transactions
    const recentPayments = payments.slice(0, 20);
    const timeGaps = [];

    for (let i = 1; i < recentPayments.length; i++) {
      const gap =
        (new Date(recentPayments[i - 1].processedAt) -
          new Date(recentPayments[i].processedAt)) /
        (1000 * 60); // minutes
      timeGaps.push(gap);
    }

    const avgGap = timeGaps.reduce((a, b) => a + b) / timeGaps.length;
    const rapidTransactions = timeGaps.filter(
      (gap) => gap < avgGap / 2
    ).length;

    if (rapidTransactions > 3) {
      anomalies.push({
        type: "RAPID_TRANSACTIONS",
        severity: "medium",
        message: "Multiple transactions in short time span",
        details: { rapidCount: rapidTransactions, avgGap },
      });
    }

    return anomalies;
  } catch (error) {
    console.error("Error detecting abnormal transactions:", error);
    return [];
  }
}

/**
 * Predictive Analytics - Revenue Forecasting
 */
export async function forecastRevenue(months = 3) {
  try {
    const payments = await getCollectionDocuments("payments", {
      limit: 100,
      orderBy: "processedAt",
      orderDirection: "desc",
    });

    // Group by month
    const monthlyRevenue = {};

    for (const payment of payments) {
      const date = new Date(payment.processedAt);
      const monthKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;

      monthlyRevenue[monthKey] =
        (monthlyRevenue[monthKey] || 0) + payment.amount;
    }

    // Sort months
    const sortedMonths = Object.keys(monthlyRevenue).sort().reverse();
    const recentRevenue = sortedMonths
      .slice(0, 12)
      .map((m) => monthlyRevenue[m]);

    if (recentRevenue.length < 3) {
      return {
        forecast: null,
        message: "Not enough data for forecast",
        minDataRequired: 3,
      };
    }

    // Simple linear regression
    const avgRevenue =
      recentRevenue.reduce((a, b) => a + b) / recentRevenue.length;
    const trend =
      (recentRevenue[0] - recentRevenue[recentRevenue.length - 1]) /
      recentRevenue.length;

    const forecast = [];
    for (let i = 1; i <= months; i++) {
      const nextMonthRevenue = avgRevenue + trend * i;
      forecast.push({
        month: i,
        projectedRevenue: Math.round(nextMonthRevenue),
      });
    }

    return {
      forecast,
      historicalAvg: Math.round(avgRevenue),
      trend: Math.round(trend),
      confidence: "medium",
    };
  } catch (error) {
    console.error("Error forecasting revenue:", error);
    return { error: error.message };
  }
}

/**
 * Churn Prediction - Identify at-risk clients
 */
export async function predictChurnRisk() {
  try {
    const clients = await getCollectionDocuments("clients");
    const invoices = await getCollectionDocuments("invoices");
    const payments = await getCollectionDocuments("payments");

    const riskAssessments = [];
    const now = new Date();

    for (const client of clients) {
      const clientInvoices = invoices.filter(
        (inv) => inv.clientId === client.id
      );
      const clientPayments = payments.filter((p) =>
        clientInvoices.some((inv) => inv.id === p.invoiceId)
      );

      let riskScore = 0;
      const signals = [];

      // Signal 1: No recent activity
      if (clientInvoices.length > 0) {
        const lastInvoiceDate = new Date(
          Math.max(
            ...clientInvoices.map((inv) =>
              new Date(inv.createdAt).getTime()
            )
          )
        );
        const daysSinceLastInvoice = Math.floor(
          (now - lastInvoiceDate) / (1000 * 60 * 60 * 24)
        );

        if (daysSinceLastInvoice > 90) {
          riskScore += 30;
          signals.push("No activity in 90+ days");
        } else if (daysSinceLastInvoice > 30) {
          riskScore += 15;
          signals.push("Low activity (30-90 days)");
        }
      }

      // Signal 2: Overdue invoices
      const overdueInvoices = clientInvoices.filter(
        (inv) =>
          inv.status === "overdue" &&
          (inv.payments || []).reduce((sum, p) => sum + p.amount, 0) <
            inv.totalAmount
      );

      if (overdueInvoices.length > 0) {
        riskScore += 25 * overdueInvoices.length;
        signals.push(`${overdueInvoices.length} overdue invoices`);
      }

      // Signal 3: Payment history
      if (clientPayments.length < 3) {
        riskScore += 20;
        signals.push("Limited payment history");
      }

      // Signal 4: Plan downgrade
      if (client.planHistory) {
        const now = new Date();
        const recentDowngrade = client.planHistory.some(
          (h) =>
            h.downgrade &&
            new Date(h.timestamp).getTime() > now.getTime() - 30 * 24 * 60 * 60 * 1000
        );
        if (recentDowngrade) {
          riskScore += 25;
          signals.push("Recent plan downgrade");
        }
      }

      if (riskScore > 0) {
        riskAssessments.push({
          clientId: client.id,
          clientName: client.name,
          riskScore: Math.min(riskScore, 100),
          riskLevel:
            riskScore > 70 ? "critical" : riskScore > 40 ? "high" : "medium",
          signals,
        });
      }
    }

    return riskAssessments.sort((a, b) => b.riskScore - a.riskScore);
  } catch (error) {
    console.error("Error predicting churn:", error);
    return [];
  }
}

/**
 * Smart Assistant - Natural Language Queries
 */
export async function querySmartAssistant(query, context = {}) {
  try {
    const systemPrompt = `You are an intelligent business assistant for a multi-tenant ERP system.
You have access to business data and can provide insights on:
- Financial metrics and trends
- User activity and anomalies
- Contract and invoice management
- Client churn risk assessment
- System performance and alerts

Provide clear, actionable insights based on the data provided.
If you don't have enough data, explain what additional information is needed.`;

    const response = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `Context: ${JSON.stringify(context)}\n\nQuery: ${query}`,
        },
      ],
      system: systemPrompt,
    });

    return {
      response:
        response.content[0].type === "text" ? response.content[0].text : "",
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
    };
  } catch (error) {
    console.error("Error querying smart assistant:", error);
    return {
      error: error.message,
      response: "Unable to process query at this time",
    };
  }
}

/**
 * Generate AI Insights Dashboard
 */
export async function generateAIInsights() {
  try {
    const [anomalies, transactions, forecast, churnRisk] = await Promise.all([
      detectLoginAnomalies(),
      detectAbnormalTransactions(),
      forecastRevenue(3),
      predictChurnRisk(),
    ]);

    return {
      timestamp: new Date().toISOString(),
      loginAnomalies: {
        count: anomalies.length,
        items: anomalies.slice(0, 5),
      },
      transactionAnomalies: {
        count: transactions.length,
        items: transactions.slice(0, 5),
      },
      revenueForecasting: forecast,
      churnRisk: {
        critical: churnRisk.filter((c) => c.riskLevel === "critical").length,
        high: churnRisk.filter((c) => c.riskLevel === "high").length,
        atRiskClients: churnRisk.slice(0, 5),
      },
    };
  } catch (error) {
    console.error("Error generating AI insights:", error);
    return { error: error.message };
  }
}
