/**
 * Advanced Inventory System
 * Forecasting, multi-warehouse support, and intelligent reordering
 * Enterprise Blueprint Section 4: "Access Control System" + Inventory extensions
 */

import {
  createDocument,
  getCollectionDocuments,
  updateDocument,
  queryDocuments,
} from "./firestore-store";

/**
 * Warehouses/Locations
 */
export const WAREHOUSE_TYPES = {
  PRIMARY: "primary", // Main warehouse
  SECONDARY: "secondary", // Secondary storage
  RETAIL: "retail", // Retail location
  REGIONAL: "regional", // Regional distribution center
};

/**
 * Inventory status
 */
export const INVENTORY_STATUS = {
  IN_STOCK: "in_stock",
  LOW_STOCK: "low_stock",
  OUT_OF_STOCK: "out_of_stock",
  OVERSTOCK: "overstock",
  OBSOLETE: "obsolete",
};

/**
 * Create warehouse
 */
export async function createWarehouse({
  name,
  type,
  location,
  address,
  capacity,
  manager,
  metadata = {},
}) {
  try {
    const warehouse = {
      name,
      type,
      location,
      address,
      capacity,
      manager,
      metadata,
      createdAt: new Date().toISOString(),
      isActive: true,
    };

    const docId = await createDocument("warehouses", warehouse);
    return { id: docId, ...warehouse };
  } catch (error) {
    console.error("Failed to create warehouse:", error);
    throw error;
  }
}

/**
 * Get warehouse inventory distribution
 */
export async function getWarehouseInventory(warehouseId) {
  try {
    const inventory = await queryDocuments("inventory", [
      { field: "warehouseId", operator: "==", value: warehouseId },
    ]);

    return inventory;
  } catch (error) {
    console.error("Failed to get warehouse inventory:", error);
    return [];
  }
}

/**
 * Stock transfer between warehouses
 */
export async function transferStock({
  fromWarehouseId,
  toWarehouseId,
  productId,
  quantity,
  reason,
  transferredBy,
}) {
  try {
    // Deduct from source warehouse
    const fromInventory = await queryDocuments("inventory", [
      { field: "warehouseId", operator: "==", value: fromWarehouseId },
      { field: "productId", operator: "==", value: productId },
    ]);

    if (fromInventory.length === 0) {
      throw new Error("Product not found in source warehouse");
    }

    const fromRecord = fromInventory[0];
    if (fromRecord.quantity < quantity) {
      throw new Error("Insufficient stock in source warehouse");
    }

    // Update source
    const updatedFromQuantity = fromRecord.quantity - quantity;
    await updateDocument("inventory", fromRecord.id, {
      quantity: updatedFromQuantity,
      lastUpdated: new Date().toISOString(),
    });

    // Add to destination warehouse
    const toInventory = await queryDocuments("inventory", [
      { field: "warehouseId", operator: "==", value: toWarehouseId },
      { field: "productId", operator: "==", value: productId },
    ]);

    if (toInventory.length > 0) {
      await updateDocument("inventory", toInventory[0].id, {
        quantity: toInventory[0].quantity + quantity,
        lastUpdated: new Date().toISOString(),
      });
    } else {
      // Create new inventory record in destination
      await createDocument("inventory", {
        warehouseId: toWarehouseId,
        productId,
        quantity,
        createdAt: new Date().toISOString(),
      });
    }

    // Log transfer
    const transfer = {
      fromWarehouseId,
      toWarehouseId,
      productId,
      quantity,
      reason,
      transferredBy,
      timestamp: new Date().toISOString(),
    };

    await createDocument("stock_transfers", transfer);
    return transfer;
  } catch (error) {
    console.error("Failed to transfer stock:", error);
    throw error;
  }
}

/**
 * Inventory Forecasting
 */
export async function forecastInventoryNeeds({
  productId,
  historicalDemand,
  leadTimeDays,
  safetyStockPercentage = 0.15,
}) {
  try {
    // Calculate average daily demand
    const totalDemand = historicalDemand.reduce((sum, day) => sum + day.quantity, 0);
    const avgDailyDemand = totalDemand / historicalDemand.length;

    // Calculate reorder point
    const reorderPoint = avgDailyDemand * leadTimeDays + avgDailyDemand * leadTimeDays * safetyStockPercentage;

    // Calculate EOQ (Economic Order Quantity) - simplified
    // EOQ = sqrt(2*D*S/H) where D=annual demand, S=order cost, H=holding cost
    const annualDemand = avgDailyDemand * 365;
    const orderCost = 50; // Assumed cost per order
    const holdingCost = 2; // Assumed cost per unit per year
    const eoq = Math.sqrt((2 * annualDemand * orderCost) / holdingCost);

    // Identify trend
    const lastWeek = historicalDemand.slice(-7);
    const weekBefore = historicalDemand.slice(-14, -7);
    const lastWeekAvg = lastWeek.reduce((sum, day) => sum + day.quantity, 0) / 7;
    const weekBeforeAvg = weekBefore.reduce((sum, day) => sum + day.quantity, 0) / 7;
    const trendPercentage = ((lastWeekAvg - weekBeforeAvg) / weekBeforeAvg) * 100;

    return {
      productId,
      avgDailyDemand: Math.round(avgDailyDemand * 100) / 100,
      reorderPoint: Math.ceil(reorderPoint),
      economicOrderQuantity: Math.ceil(eoq),
      safetyStock: Math.ceil(avgDailyDemand * leadTimeDays * safetyStockPercentage),
      trend: trendPercentage > 5 ? "increasing" : trendPercentage < -5 ? "decreasing" : "stable",
      trendPercentage: Math.round(trendPercentage * 100) / 100,
      recommendedAction:
        trendPercentage > 10 ? "increase_inventory" : trendPercentage < -10 ? "reduce_inventory" : "maintain",
    };
  } catch (error) {
    console.error("Failed to forecast inventory needs:", error);
    throw error;
  }
}

/**
 * ABC Analysis (Pareto analysis of inventory)
 */
export async function performABCAnalysis(inventoryData) {
  try {
    // Calculate value for each item (quantity * value, or sales * margin)
    const itemsWithValue = inventoryData.map((item) => ({
      ...item,
      value: item.quantity * item.unitCost || item.sales || 0,
    }));

    // Sort by value descending
    itemsWithValue.sort((a, b) => b.value - a.value);

    // Calculate cumulative percentage
    const totalValue = itemsWithValue.reduce((sum, item) => sum + item.value, 0);
    let cumulativeValue = 0;

    const classified = itemsWithValue.map((item) => {
      cumulativeValue += item.value;
      const percentage = (cumulativeValue / totalValue) * 100;

      let classification;
      if (percentage <= 80) {
        classification = "A"; // 20% of items = 80% of value
      } else if (percentage <= 95) {
        classification = "B"; // 30% of items = 15% of value
      } else {
        classification = "C"; // 50% of items = 5% of value
      }

      return {
        ...item,
        valuePercentage: (item.value / totalValue) * 100,
        cumulativePercentage: percentage,
        classification,
      };
    });

    // Group by classification
    const byClass = { A: [], B: [], C: [] };
    classified.forEach((item) => {
      byClass[item.classification].push(item);
    });

    return {
      totalItems: classified.length,
      totalValue,
      byClassification: byClass,
      recommendations: {
        A: "High priority - frequent monitoring, maintain higher safety stock",
        B: "Medium priority - periodic reviews, standard controls",
        C: "Low priority - occasional review, minimal controls",
      },
    };
  } catch (error) {
    console.error("Failed to perform ABC analysis:", error);
    throw error;
  }
}

/**
 * Inventory audit/count
 */
export async function createInventoryAudit({
  warehouseId,
  auditType = "full", // full or partial
  countedBy,
  discrepancies = [],
  notes = "",
}) {
  try {
    const audit = {
      warehouseId,
      auditType,
      countedBy,
      auditDate: new Date().toISOString(),
      discrepancies,
      notes,
      status: "in_progress",
      totalDiscrepancies: discrepancies.length,
      totalValue: discrepancies.reduce((sum, d) => sum + (d.variance * d.unitCost || 0), 0),
    };

    const docId = await createDocument("inventory_audits", audit);
    return { id: docId, ...audit };
  } catch (error) {
    console.error("Failed to create inventory audit:", error);
    throw error;
  }
}

/**
 * Record inventory cycle count
 */
export async function recordCycleCount({
  productId,
  warehouseId,
  count,
  countedBy,
  variance = 0,
}) {
  try {
    const record = {
      productId,
      warehouseId,
      count,
      countedBy,
      variance,
      timestamp: new Date().toISOString(),
      isAccurate: Math.abs(variance) <= 1, // Allow 1 unit variance
    };

    const docId = await createDocument("cycle_counts", record);
    return { id: docId, ...record };
  } catch (error) {
    console.error("Failed to record cycle count:", error);
    throw error;
  }
}

/**
 * Expiration tracking
 */
export async function trackExpirations({
  warehouseId,
  productId,
  expirationDate,
  quantity,
  batchNumber,
}) {
  try {
    const expiration = {
      warehouseId,
      productId,
      expirationDate: new Date(expirationDate).toISOString(),
      quantity,
      batchNumber,
      createdAt: new Date().toISOString(),
      daysUntilExpiry: Math.ceil(
        (new Date(expirationDate) - new Date()) / (1000 * 60 * 60 * 24)
      ),
      status: "active",
    };

    const docId = await createDocument("expiration_tracking", expiration);
    return { id: docId, ...expiration };
  } catch (error) {
    console.error("Failed to track expiration:", error);
    throw error;
  }
}

/**
 * Get items expiring soon
 */
export async function getExpiringItems(daysFromNow = 30) {
  try {
    const expiringItems = await queryDocuments("expiration_tracking", [
      { field: "status", operator: "==", value: "active" },
    ]);

    const now = new Date();
    const alertDate = new Date(now.getTime() + daysFromNow * 24 * 60 * 60 * 1000);

    return expiringItems
      .filter((item) => {
        const expDate = new Date(item.expirationDate);
        return expDate <= alertDate && expDate > now;
      })
      .sort((a, b) => new Date(a.expirationDate) - new Date(b.expirationDate));
  } catch (error) {
    console.error("Failed to get expiring items:", error);
    return [];
  }
}

/**
 * Inventory valuation methods
 */
export const VALUATION_METHODS = {
  FIFO: "fifo", // First In First Out
  LIFO: "lifo", // Last In First Out
  WEIGHTED_AVERAGE: "weighted_average",
};

/**
 * Calculate inventory valuation
 */
export async function calculateInventoryValuation(method = VALUATION_METHODS.FIFO) {
  try {
    const inventory = await getCollectionDocuments("inventory");

    let totalValue = 0;

    inventory.forEach((item) => {
      const itemValue = item.quantity * item.unitCost;
      totalValue += itemValue;
    });

    return {
      method,
      totalValue,
      itemCount: inventory.length,
      byWarehouse: groupBy(inventory, "warehouseId"),
      valuation_date: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to calculate inventory valuation:", error);
    return null;
  }
}

/**
 * Helper: Group by field
 */
function groupBy(arr, field) {
  return arr.reduce((acc, item) => {
    const key = item[field];
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}
