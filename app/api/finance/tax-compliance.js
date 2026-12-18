/**
 * API Route: Tax Compliance & GST Management
 * Handle tax calculations, compliance reports, and GST reconciliation
 */

import {
  calculateTax,
  calculateGST,
  generateTaxComplianceReport,
  generateGSTReconciliation,
  checkTaxThreshold,
  TAX_JURISDICTIONS,
} from "../../../lib/tax-compliance";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "calculate_tax") {
      const { amount, taxRate, jurisdiction, category } = body;
      const result = calculateTax({
        amount,
        taxRate,
        jurisdiction: jurisdiction ? TAX_JURISDICTIONS[jurisdiction] : TAX_JURISDICTIONS.INDIA,
        category,
      });

      return Response.json(result);
    } else if (action === "calculate_gst") {
      const { amount, category, isInterState, baseGSTRate } = body;
      const result = calculateGST({
        amount,
        category,
        isInterState,
        baseGSTRate,
      });

      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Tax calculation error:", error);
    return Response.json(
      { error: "Tax calculation failed" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "compliance_report") {
      const startDate = searchParams.get("startDate");
      const endDate = searchParams.get("endDate");
      const jurisdiction = searchParams.get("jurisdiction") || "INDIA";

      if (!startDate || !endDate) {
        return Response.json(
          { error: "Period dates required" },
          { status: 400 }
        );
      }

      // Get invoices (in real implementation, fetch from DB)
      const invoices = [];

      const result = await generateTaxComplianceReport({
        startDate,
        endDate,
        invoices,
        jurisdiction: TAX_JURISDICTIONS[jurisdiction],
      });

      return Response.json(result);
    } else if (action === "gst_reconciliation") {
      const startDate = searchParams.get("startDate");
      const endDate = searchParams.get("endDate");

      // Get invoices from DB
      const invoices = [];
      const creditNotes = [];

      const result = generateGSTReconciliation({
        invoices,
        creditNotes,
        period: { start: startDate, end: endDate },
      });

      return Response.json(result);
    } else if (action === "check_threshold") {
      const turnover = parseFloat(searchParams.get("turnover") || "0");
      const jurisdiction = searchParams.get("jurisdiction") || "INDIA";

      const result = checkTaxThreshold({
        turnover,
        jurisdiction: TAX_JURISDICTIONS[jurisdiction],
      });

      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Tax report error:", error);
    return Response.json(
      { error: "Failed to generate tax report" },
      { status: 500 }
    );
  }
}
