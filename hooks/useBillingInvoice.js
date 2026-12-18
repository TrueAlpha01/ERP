import { useCallback, useState } from "react";
import { checkStockAvailability } from "../lib/product-search.js";
import {
  applyPathUpdates,
  createDocumentReference,
} from "../lib/firestore-store.js";

export function useBillingInvoice(productMap, userId, onSuccess) {
  const [isSaving, setIsSaving] = useState(false);

  const createInvoice = useCallback(
    async (customerForm, cart, cartTotal, cartItemCount) => {
      if (!customerForm.customer.trim()) {
        return {
          success: false,
          message: "Customer name is required before creating an invoice.",
        };
      }

      if (!cart.length) {
        return {
          success: false,
          message: "Add at least one product to the cart.",
        };
      }

      if (
        customerForm.deliveryRequired &&
        !customerForm.customerPhone.trim()
      ) {
        return {
          success: false,
          message:
            "Customer phone is required when delivery tracking is enabled.",
        };
      }

      try {
        setIsSaving(true);

        const timestamp = new Date().toISOString();
        const invoiceRef = createDocumentReference("invoices");
        const invoiceId = invoiceRef.id;
        const invoiceNumber = `INV-${Date.now()}`;
        const trackingId = customerForm.deliveryRequired
          ? `TRACK-${Date.now().toString(36).toUpperCase()}`
          : null;
        const stockUpdates = {};

        const lineItems = cart.map((item) => {
          const product = productMap.get(item.productId);

          if (!product) {
            throw new Error(`${item.name} is no longer available.`);
          }

          const stockCheck = checkStockAvailability(product, item.quantity);
          if (!stockCheck.available) {
            throw new Error(stockCheck.message);
          }

          const nextStock = Number(product.stock || 0) - item.quantity;
          stockUpdates[`products/${item.productId}/stock`] = nextStock;
          stockUpdates[`products/${item.productId}/updatedAt`] = timestamp;

          return {
            productId: item.productId,
            name: item.name,
            itemCode: item.itemCode,
            price: item.price,
            quantity: item.quantity,
            total: item.price * item.quantity,
          };
        });

        stockUpdates[`invoices/${invoiceId}`] = {
          id: invoiceId,
          invoiceNumber,
          customer: customerForm.customer.trim(),
          customerPhone: customerForm.customerPhone.trim(),
          notes: customerForm.notes.trim(),
          total: cartTotal,
          totalAmount: cartTotal,
          itemCount: cartItemCount,
          items: lineItems,
          status: "paid",
          paymentMethod: "cash",
          trackingId,
          createdBy: userId || null,
          createdAt: timestamp,
        };

        if (trackingId) {
          const orderId = createDocumentReference("orders").id;
          stockUpdates[`orders/${orderId}`] = {
            id: orderId,
            invoiceId,
            trackingId,
            customer: customerForm.customer.trim(),
            customerPhone: customerForm.customerPhone.trim(),
            status: "pending",
            createdAt: timestamp,
            updatedAt: timestamp,
            location: null,
          };
        }

        await applyPathUpdates(stockUpdates);

        let messageBody = {
          phoneNumber: customerForm.customerPhone.trim(),
          customer: customerForm.customer.trim(),
          billData: {
            invoiceNumber,
            total: cartTotal,
            items: lineItems,
            createdAt: timestamp,
          },
        };

        // Send bill asynchronously
        if (customerForm.customerPhone.trim()) {
          try {
            await fetch("/api/sendBill", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(messageBody),
            });
          } catch (error) {
            console.warn("Bill delivery failed:", error);
          }
        }

        onSuccess?.();

        return {
          success: true,
          message: "Invoice created successfully.",
          trackingId,
          invoiceNumber,
        };
      } catch (error) {
        return {
          success: false,
          message: error.message || "Failed to create invoice.",
        };
      } finally {
        setIsSaving(false);
      }
    },
    [productMap, userId, onSuccess]
  );

  return {
    isSaving,
    createInvoice,
  };
}
