import { useCallback, useEffect, useRef, useState } from "react";
import { checkStockAvailability } from "../lib/product-search.js";

export function useBillingCart(productMap) {
  const [cart, setCart] = useState([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("info");
  const cartRef = useRef([]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const setStatus = useCallback((type, message) => {
    setStatusType(type);
    setStatusMessage(message);
  }, []);

  const addProductToCart = useCallback(
    (product) => {
      if (!product) {
        return {
          success: false,
          message: "Select a product before adding it to the cart.",
        };
      }

      if (Number(product.stock || 0) <= 0) {
        const message = `${product.name} is out of stock.`;
        setStatus("error", message);
        return { success: false, message };
      }

      const existingItem = cartRef.current.find(
        (item) => item.productId === product.id
      );

      if (!existingItem) {
        setCart((currentCart) => [
          ...currentCart,
          {
            productId: product.id,
            name: product.name,
            itemCode: product.itemCode,
            price: Number(product.price || 0),
            quantity: 1,
          },
        ]);
        const message = `${product.name} added to cart.`;
        setStatus("success", message);
        return { success: true, message };
      }

      const nextQuantity = existingItem.quantity + 1;
      const stockCheck = checkStockAvailability(product, nextQuantity);

      if (!stockCheck.available) {
        setStatus("error", stockCheck.message);
        return { success: false, message: stockCheck.message };
      }

      setCart((currentCart) =>
        currentCart.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: nextQuantity }
            : item
        )
      );

      const message = `${product.name} quantity updated to ${nextQuantity}.`;
      setStatus("success", message);
      return { success: true, message };
    },
    [setStatus]
  );

  const removeFromCart = useCallback(
    (productId) => {
      const existingItem = cartRef.current.find(
        (item) => item.productId === productId
      );

      if (!existingItem) {
        return {
          success: false,
          message: "This item is already removed from the cart.",
        };
      }

      setCart((currentCart) =>
        currentCart.filter((item) => item.productId !== productId)
      );

      const message = `${existingItem.name} removed from cart.`;
      setStatus("info", message);
      return { success: true, message };
    },
    [setStatus]
  );

  const updateCartQuantity = useCallback(
    (productId, nextQuantity) => {
      if (nextQuantity <= 0) {
        return removeFromCart(productId);
      }

      const product = productMap.get(productId);
      if (!product) {
        const message = "This product is no longer available.";
        setStatus("error", message);
        return { success: false, message };
      }

      const stockCheck = checkStockAvailability(product, nextQuantity);
      if (!stockCheck.available) {
        setStatus("error", stockCheck.message);
        return { success: false, message: stockCheck.message };
      }

      setCart((currentCart) =>
        currentCart.map((item) =>
          item.productId === productId
            ? { ...item, quantity: nextQuantity }
            : item
        )
      );

      return { success: true };
    },
    [productMap, removeFromCart, setStatus]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    cartRef.current = [];
  }, []);

  const clearStatus = useCallback(() => {
    setStatusMessage("");
    setStatusType("info");
  }, []);

  return {
    cart,
    statusMessage,
    statusType,
    setStatusMessage,
    setStatusType,
    clearStatus,
    addProductToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  };
}
