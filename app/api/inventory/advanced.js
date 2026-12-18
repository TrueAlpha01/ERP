/**
 * API Route: Advanced Inventory Management
 * Handle multi-warehouse, forecasting, and advanced inventory operations
 */

import {
  createWarehouse,
  getWarehouseInventory,
  transferStock,
  forecastInventoryNeeds,
  performABCAnalysis,
  createInventoryAudit,
  recordCycleCount,
  trackExpirations,
  getExpiringItems,
  calculateInventoryValuation,
} from "../../../lib/advanced-inventory.js";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "create_warehouse") {
      const result = await createWarehouse(body);
      return Response.json(result);
    } else if (action === "transfer_stock") {
      const result = await transferStock(body);
      return Response.json({ success: true, transfer: result });
    } else if (action === "create_audit") {
      const result = await createInventoryAudit(body);
      return Response.json(result);
    } else if (action === "record_cycle_count") {
      const result = await recordCycleCount(body);
      return Response.json(result);
    } else if (action === "track_expiration") {
      const result = await trackExpirations(body);
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Inventory management error:", error);
    return Response.json(
      { error: "Inventory operation failed" },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "warehouse_inventory") {
      const warehouseId = searchParams.get("warehouseId");
      const result = await getWarehouseInventory(warehouseId);
      return Response.json(result);
    } else if (action === "forecast") {
      const productId = searchParams.get("productId");
      const historicalDemand = JSON.parse(searchParams.get("historicalDemand") || "[]");
      const leadTimeDays = parseInt(searchParams.get("leadTimeDays") || "7");

      const result = await forecastInventoryNeeds({
        productId,
        historicalDemand,
        leadTimeDays,
      });
      return Response.json(result);
    } else if (action === "abc_analysis") {
      const inventoryData = JSON.parse(searchParams.get("inventoryData") || "[]");
      const result = await performABCAnalysis(inventoryData);
      return Response.json(result);
    } else if (action === "expiring_items") {
      const daysFromNow = parseInt(searchParams.get("daysFromNow") || "30");
      const result = await getExpiringItems(daysFromNow);
      return Response.json(result);
    } else if (action === "valuation") {
      const method = searchParams.get("method") || "fifo";
      const result = await calculateInventoryValuation(method);
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Inventory retrieval error:", error);
    return Response.json(
      { error: "Failed to retrieve inventory data" },
      { status: 500 }
    );
  }
}
