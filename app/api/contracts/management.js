/**
 * API Route: Contract Management
 * Handle contract CRUD operations and tracking
 */

import {
  createContract,
  updateContract,
  getContractDetails,
  searchContracts,
  createContractRenewal,
  terminateContract,
  getExpiringContracts,
  generateContractSummaryReport,
} from "../../../lib/contract-management";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "create") {
      const result = await createContract(body);
      return Response.json(result);
    } else if (action === "update") {
      const { contractId, updates, updatedBy } = body;
      const result = await updateContract(contractId, updates, updatedBy);
      return Response.json(result);
    } else if (action === "renew") {
      const { originalContractId, newEndDate, newTerms, renewedBy } = body;
      const result = await createContractRenewal({
        originalContractId,
        newEndDate,
        newTerms,
        renewedBy,
      });
      return Response.json(result);
    } else if (action === "terminate") {
      const { contractId, reason, terminatedBy } = body;
      const result = await terminateContract(contractId, reason, terminatedBy);
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Contract management error:", error);
    return Response.json(
      { error: "Contract operation failed" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "details") {
      const contractId = searchParams.get("contractId");
      const result = await getContractDetails(contractId);
      return Response.json(result);
    } else if (action === "search") {
      const vendorId = searchParams.get("vendorId");
      const clientId = searchParams.get("clientId");
      const contractType = searchParams.get("contractType");
      const status = searchParams.get("status");

      const result = await searchContracts({
        vendorId,
        clientId,
        contractType,
        status,
      });
      return Response.json(result);
    } else if (action === "expiring") {
      const daysFromNow = parseInt(searchParams.get("daysFromNow") || "30");
      const result = await getExpiringContracts(daysFromNow);
      return Response.json(result);
    } else if (action === "summary") {
      const result = await generateContractSummaryReport();
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Contract retrieval error:", error);
    return Response.json(
      { error: "Failed to retrieve contracts" },
      { status: 500 }
    );
  }
}
