/**
 * API Route: Financial Ledger & Reporting
 * Handle GL entries, trial balance, income statement, balance sheet
 */

import {
  createGLEntry,
  postInvoiceToGL,
  recordPaymentReceived,
  getTrialBalance,
  generateIncomeStatement,
  generateBalanceSheet,
} from "../../../lib/financial-ledger";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, invoiceId, invoiceData, createdBy } = body;

    if (action === "post_invoice") {
      // Post invoice to GL
      const result = await postInvoiceToGL({
        invoiceId,
        invoiceData,
        createdBy,
      });

      return Response.json({ success: true, entries: result });
    } else if (action === "record_payment") {
      // Record payment received
      const { amount, paymentMethod, referenceNumber } = body;
      const result = await recordPaymentReceived({
        invoiceId,
        amount,
        paymentMethod,
        referenceNumber,
        createdBy,
      });

      return Response.json(result);
    } else if (action === "create_gl_entry") {
      // Create manual GL entry
      const {
        transactionType,
        debitAccountCode,
        creditAccountCode,
        amount,
        description,
      } = body;

      const result = await createGLEntry({
        transactionType,
        invoiceId,
        debitAccountCode,
        creditAccountCode,
        amount,
        description,
        createdBy,
      });

      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Financial ledger error:", error);
    return Response.json(
      { error: "Financial operation failed" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "trial_balance") {
      const asOfDate = searchParams.get("asOfDate");
      const result = await getTrialBalance(asOfDate);
      return Response.json(result);
    } else if (action === "income_statement") {
      const periodStart = searchParams.get("periodStart");
      const periodEnd = searchParams.get("periodEnd");

      if (!periodStart || !periodEnd) {
        return Response.json(
          { error: "Period dates required" },
          { status: 400 }
        );
      }

      const result = await generateIncomeStatement(periodStart, periodEnd);
      return Response.json(result);
    } else if (action === "balance_sheet") {
      const asOfDate = searchParams.get("asOfDate");
      const result = await generateBalanceSheet(asOfDate);
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Financial report error:", error);
    return Response.json(
      { error: "Failed to generate financial report" },
      { status: 500 }
    );
  }
}
