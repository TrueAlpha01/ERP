"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./useAuth.js";
import { useFirestoreCollection } from "./useFirestoreCollection.js";
import { useSessionTimeout } from "./useSessionTimeout.js";
import { useBillingCart } from "./useBillingCart.js";
import { useBillingForm } from "./useBillingForm.js";
import { useBillingInvoice } from "./useBillingInvoice.js";
import { householdItems } from "../data/household-items";
import { findProductExact, getProductSuggestions } from "../lib/product-search";
import { canAccessBillingPayments } from "../lib/access-control";
import { BILLING_CONFIG } from "../app/billing/config";
import { createDocument } from "../lib/firestore-store";

export function useBillingDashboard() {
  const { user, role, loading: authLoading } = useAuth();
  const router = useRouter();
  useSessionTimeout(BILLING_CONFIG.SESSION_TIMEOUT);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const {
    data: products,
    loading: productsLoading,
    error: productsError,
    refetch: refetchProducts,
  } = useFirestoreCollection("products", {
    orderBy: "name",
  });

  const {
    data: invoices,
    loading: invoicesLoading,
    error: invoicesError,
    refetch: refetchInvoices,
  } = useFirestoreCollection("invoices", {
    orderBy: "createdAt",
    orderDirection: "desc",
    limit: BILLING_CONFIG.MAX_RECENT_INVOICES,
  });

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );

  const {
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
  } = useBillingCart(productMap);

  const { customerForm, updateForm, resetForm } = useBillingForm();

  const { isSaving, createInvoice: createInvoiceAsync } = useBillingInvoice(
    productMap,
    user?.uid,
    async () => {
      clearCart();
      resetForm();
      setSearchQuery("");
      await Promise.all([refetchProducts(), refetchInvoices()]);
    }
  );

  const canUseBilling = canAccessBillingPayments(user);

  useEffect(() => {
    if (!authLoading && user && role && role !== "guest" && !canUseBilling) {
      router.replace("/");
    }
  }, [authLoading, canUseBilling, role, router, user]);

  const categories = useMemo(() => {
    return ["All", ...new Set(products.map((product) => product.category).filter(Boolean))];
  }, [products]);

  const visibleProducts = useMemo(() => {
    const categoryFiltered =
      selectedCategory === "All"
        ? products
        : products.filter((product) => product.category === selectedCategory);

    if (!searchQuery.trim()) {
      return categoryFiltered.slice(0, BILLING_CONFIG.MAX_VISIBLE_PRODUCTS);
    }

    const exactProduct = findProductExact(categoryFiltered, searchQuery);
    const suggestions = getProductSuggestions(categoryFiltered, searchQuery);

    if (!exactProduct) {
      return suggestions;
    }

    return [
      exactProduct,
      ...suggestions.filter((product) => product.id !== exactProduct.id),
    ].slice(0, BILLING_CONFIG.MAX_SEARCH_RESULTS);
  }, [products, searchQuery, selectedCategory]);

  const recentInvoices = useMemo(() => {
    return [...invoices].sort((left, right) =>
      String(right.createdAt || "").localeCompare(String(left.createdAt || ""))
    );
  }, [invoices]);

  const todayKey = new Date().toISOString().slice(0, 10);

  const todayInvoices = useMemo(() => {
    return recentInvoices.filter(
      (invoice) => String(invoice.createdAt || "").slice(0, 10) === todayKey
    );
  }, [recentInvoices, todayKey]);

  const lowStockProducts = useMemo(() => {
    return products.filter(
      (product) => Number(product.stock || 0) < BILLING_CONFIG.LOW_STOCK_THRESHOLD
    );
  }, [products]);

  const cartTotal = useMemo(() => {
    return cart.reduce((total, item) => total + item.quantity * item.price, 0);
  }, [cart]);

  const cartItemCount = useMemo(() => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  }, [cart]);

  const todayRevenue = useMemo(() => {
    return todayInvoices.reduce(
      (total, invoice) => total + Number(invoice.totalAmount || invoice.total || 0),
      0
    );
  }, [todayInvoices]);

  const handleSearchSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const trimmedQuery = searchQuery.trim();

      if (!trimmedQuery) {
        setStatusType(BILLING_CONFIG.STATUS_TYPES.ERROR);
        setStatusMessage("Enter a product name, code, or barcode to search.");
        return;
      }

      const match = findProductExact(products, searchQuery);

      if (!match) {
        setStatusType(BILLING_CONFIG.STATUS_TYPES.ERROR);
        setStatusMessage(`No product found for "${trimmedQuery}".`);
        return;
      }

      const result = addProductToCart(match);
      if (result?.success) {
        setSearchQuery("");
      }
    },
    [addProductToCart, products, searchQuery, setStatusMessage, setStatusType]
  );

  const handleSearchChange = useCallback(
    (value) => {
      setSearchQuery(value);
      if (statusMessage && statusType !== BILLING_CONFIG.STATUS_TYPES.SUCCESS) {
        clearStatus();
      }
    },
    [clearStatus, statusMessage, statusType]
  );

  const clearSearch = useCallback(() => {
    setSearchQuery("");
    clearStatus();
  }, [clearStatus]);

  const seedSampleCatalog = useCallback(async () => {
    try {
      clearStatus();
      const timestamp = new Date().toISOString();

      await Promise.all(
        householdItems.map((item) =>
          createDocument("products", {
            ...item,
            threshold: item.threshold || BILLING_CONFIG.LOW_STOCK_THRESHOLD,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
        )
      );

      await refetchProducts();
      setStatusType(BILLING_CONFIG.STATUS_TYPES.SUCCESS);
      setStatusMessage(
        `Loaded ${householdItems.length} sample products. Billing is ready to use.`
      );
    } catch (error) {
      setStatusType(BILLING_CONFIG.STATUS_TYPES.ERROR);
      setStatusMessage(`Failed to load sample catalog: ${error.message}`);
    }
  }, [clearStatus, refetchProducts, setStatusMessage, setStatusType]);

  const handleCreateInvoice = useCallback(async () => {
    const result = await createInvoiceAsync(
      customerForm,
      cart,
      cartTotal,
      cartItemCount
    );

    if (!result.success) {
      setStatusType(BILLING_CONFIG.STATUS_TYPES.ERROR);
      setStatusMessage(result.message);
      return;
    }

    setStatusType(BILLING_CONFIG.STATUS_TYPES.SUCCESS);
    setStatusMessage(
      result.trackingId
        ? `${result.message} Tracking ID: ${result.trackingId}`
        : result.message
    );
  }, [
    cart,
    cartItemCount,
    cartTotal,
    createInvoiceAsync,
    customerForm,
    setStatusMessage,
    setStatusType,
  ]);

  const showAuthNotice = authLoading || !user;
  const hasSearchQuery = Boolean(searchQuery.trim());
  const collectionErrors = [productsError, invoicesError].filter(Boolean);
  const statusMessages = [...collectionErrors, ...(statusMessage ? [statusMessage] : [])];
  const statusTone =
    collectionErrors.length > 0 || statusType === BILLING_CONFIG.STATUS_TYPES.ERROR
      ? BILLING_CONFIG.STATUS_TYPES.ERROR
      : BILLING_CONFIG.STATUS_TYPES.SUCCESS;
  const showProductsLoadingState = productsLoading && products.length === 0;
  const showEmptyCatalog =
    !productsLoading && !productsError && products.length === 0;
  const showProductResultsEmptyState =
    !showProductsLoadingState &&
    !productsError &&
    visibleProducts.length === 0 &&
    !showEmptyCatalog;
  const canSearchProducts =
    products.length > 0 &&
    !productsLoading &&
    !showAuthNotice &&
    !productsError;

  return {
    authLoading,
    products,
    recentInvoices,
    todayInvoices,
    todayRevenue,
    lowStockProducts,
    cart,
    cartTotal,
    cartItemCount,
    customerForm,
    searchQuery,
    selectedCategory,
    categories,
    visibleProducts,
    statusMessages,
    statusTone,
    productsLoading,
    productsError,
    invoicesLoading,
    invoicesError,
    isSaving,
    showAuthNotice,
    hasSearchQuery,
    showProductsLoadingState,
    showEmptyCatalog,
    showProductResultsEmptyState,
    canSearchProducts,
    sampleCatalogCount: householdItems.length,
    refetchProducts,
    refetchInvoices,
    setSelectedCategory,
    handleSearchChange,
    clearSearch,
    handleSearchSubmit,
    seedSampleCatalog,
    updateForm,
    addProductToCart,
    updateCartQuantity,
    removeFromCart,
    handleCreateInvoice,
  };
}
