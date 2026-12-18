"use client";

import { useState, useEffect, useCallback } from "react";
import { initializeCollections } from "../../../lib/database-setup";
import { householdItems } from "../../../data/household-items";
import { useSessionTimeout } from "../../../hooks/useSessionTimeout";
import { useAuth } from "../../../hooks/useAuth";
import Link from "next/link";
import { canAccessAdminConsole, PRIVILEGED_PERMISSIONS, hasPermission, isSuperAdmin } from "../../../lib/access-control";
import {
  applyPathUpdates,
  createDocument,
  createDocumentReference,
  getCollectionDocuments,
} from "../../../lib/firestore-store";
import { createWorker } from 'tesseract.js';

export default function AdminSetup() {
  useSessionTimeout(10); // 10 minutes auto-logout on inactivity
  const { user, role, loading: authLoading } = useAuth();
  const canManageSystem =
    isSuperAdmin(user) ||
    hasPermission(user, PRIVILEGED_PERMISSIONS.MANAGE_SYSTEM_UPDATES);

  const backHref =
    role === "vendor"
      ? "/vendor/dashboard"
      : role === "staff" || role === "warehouse" || role === "manager"
      ? "/employee"
      : canAccessAdminConsole(user)
      ? "/admin/dashboard"
      : "/billing";

  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");

  // Consolidated provider state
  const [providerInfo, setProviderInfo] = useState(null);
  const [testPhone, setTestPhone] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState("");

  // Consolidated vendor state
  const [vendors, setVendors] = useState([]);
  const [vendorForm, setVendorForm] = useState({ name: "", contact: "", products: "" });

  // Consolidated order state
  const [orders, setOrders] = useState([]);
  const [orderCoords, setOrderCoords] = useState({ lat: "", lng: "" });
  
  // Vendor order SMS state
  const [vendorOrderForm, setVendorOrderForm] = useState({ 
    vendor: "", 
    products: "", 
    quantity: "", 
    phone: "",
    branch: ""
  });
  const [sendingOrderSMS, setSendingOrderSMS] = useState(false);

  // Text recognition state
  const [worker, setWorker] = useState(null);
  const [recognizedText, setRecognizedText] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [recognizing, setRecognizing] = useState(false);

  const fetchProviderStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/provider-status');
      const data = await res.json();
      setProviderInfo(data);
    } catch (error) {
      setProviderInfo({ error: error.message || 'Unable to fetch provider status' });
    }
  }, []);

  const fetchVendorsAndOrders = useCallback(async () => {
    if (!canManageSystem) {
      setVendors([]);
      setOrders([]);
      return;
    }

    try {
      const [vendorsData, ordersData] = await Promise.all([
        getCollectionDocuments('vendors', { orderBy: 'createdAt', orderDirection: 'desc' }),
        getCollectionDocuments('orders', { orderBy: 'createdAt', orderDirection: 'desc' }),
      ]);
      setVendors(vendorsData);
      setOrders(ordersData);
    } catch (error) {
      setMessage(`Error loading vendors/orders: ${error.message}`);
      setStatus('error');
    }
  }, [canManageSystem]);

  useEffect(() => {
    fetchProviderStatus();
    // Initialize all required Firestore collections on page load
    initializeCollections().catch(err => console.error("Collection initialization error:", err));
  }, [fetchProviderStatus]);

  useEffect(() => {
    fetchVendorsAndOrders();
  }, [fetchVendorsAndOrders]);

  // Initialize text recognizer (lazy loading with fallback)
  useEffect(() => {
    const initWorker = async () => {
      try {
        // Give browser time to fully render before initializing worker
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const w = await createWorker({
          workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@7/dist/worker.min.js',
          langPath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@7/tesseract-core.wasm.js',
        });
        
        await w.loadLanguage('eng');
        await w.initialize('eng');
        setWorker(w);
      } catch (error) {
        console.warn("Tesseract OCR worker initialization failed (optional feature):", error?.message);
        // Don't break the app if worker fails to initialize
      }
    };
    initWorker();
  }, []);

  // Cleanup worker
  useEffect(() => {
    return () => {
      if (worker) {
        try {
          worker.terminate();
        } catch (e) {
          console.warn("Error terminating worker:", e);
        }
      }
    };
  }, [worker]);

  const initializeDatabase = async () => {
    try {
      setIsLoading(true);
      setStatus("loading");
      setMessage("Checking existing products...");

      const existingProducts = await getCollectionDocuments("products", { limit: 1 });
      const existingProductCount = existingProducts.length;

      if (existingProductCount > 0) {
        setStatus("warning");
        setMessage(`Database already has ${existingProductCount} products. Click "Clear & Reinitialize" to replace them with all ${householdItems.length} household items.`);
        setIsLoading(false);
        return;
      }

      setMessage("Adding household items to database...");

      const timestamp = new Date().toISOString();
      await Promise.all(
        householdItems.map((item) =>
          createDocument("products", {
            ...item,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
        )
      );
      setStatus("success");
      setMessage(`Successfully added ${householdItems.length} household items to database.`);
    } catch (error) {
      setStatus("error");
      setMessage(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const clearAndReinitialize = async () => {
    try {
      setIsLoading(true);
      setStatus("loading");
      setMessage("Clearing existing products...");

      const existingProducts = await getCollectionDocuments("products");
      const updates = {};

      existingProducts.forEach((product) => {
        updates[`products/${product.id}`] = null;
      });

      setMessage("Adding all household items to database...");

      const timestamp = new Date().toISOString();
      householdItems.forEach((item) => {
        const reference = createDocumentReference("products");
        updates[reference.path] = {
          ...item,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
      });

      await applyPathUpdates(updates);
      setStatus("success");
      setMessage(`Cleared old products and successfully added ${householdItems.length} household items to database.`);
    } catch (error) {
      setStatus("error");
      setMessage(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const sendTestSMS = async () => {
    try {
      if (!testPhone) {
        setTestResult('Enter a customer phone number including country code.');
        return;
      }

      setTestLoading(true);
      setTestResult('Sending test SMS...');

      const response = await fetch('/api/sendBillTest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          phoneNumber: testPhone,
          message: 'SmartBiz test SMS: your billing SMS integration is working!'
        })
      });

      const data = await response.json();

      if (data.success) {
        setTestResult(`Test SMS sent via ${data.result.method}`);
      } else {
        setTestResult(`Test SMS failed: ${data.error || 'unknown error'}`);
      }
    } catch (error) {
      setTestResult(`Test SMS failed: ${error.message}`);
    } finally {
      setTestLoading(false);
    }
  };

  const handleAddVendor = async () => {
    if (!vendorForm.name.trim() || !vendorForm.contact.trim() || !vendorForm.products.trim()) {
      setMessage('Vendor name, contact, and products are required');
      setStatus('error');
      return;
    }

    try {
      setIsLoading(true);
      const newVendor = {
        name: vendorForm.name.trim(),
        contact: vendorForm.contact.trim(),
        products: vendorForm.products.split(',').map((p) => p.trim()).filter(Boolean),
        createdAt: new Date().toISOString()
      };

      await createDocument('vendors', newVendor);
      const vendorsData = await getCollectionDocuments('vendors', {
        orderBy: 'createdAt',
        orderDirection: 'desc',
      });
      setVendors(vendorsData);

      setVendorForm({ name: '', contact: '', products: '' });
      setMessage('Vendor added successfully');
      setStatus('success');
    } catch (error) {
      setMessage(`Error adding vendor: ${error.message}`);
      setStatus('error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendVendorOrderSMS = async () => {
    if (!vendorOrderForm.vendor.trim() || !vendorOrderForm.products.trim() || !vendorOrderForm.phone.trim()) {
      setMessage('Vendor name, products, and phone are required');
      setStatus('error');
      return;
    }

    try {
      setSendingOrderSMS(true);
      const orderId = `ORD-${Date.now()}`;
      
      const response = await fetch('/api/send-vendor-order-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: vendorOrderForm.phone,
          managerName: 'Manager',
          vendor: vendorOrderForm.vendor,
          products: vendorOrderForm.products.split(',').map(p => p.trim()),
          quantity: vendorOrderForm.quantity || 'Per requirement',
          branch: vendorOrderForm.branch || 'Main',
          orderId: orderId,
          createdAt: new Date().toISOString()
        })
      });

      const data = await response.json();
      if (response.ok) {
        setMessage(`Vendor order SMS sent successfully! Order ID: ${orderId}`);
        setStatus('success');
        setVendorOrderForm({ vendor: '', products: '', quantity: '', phone: '', branch: '' });
      } else {
        setMessage(`Failed to send SMS: ${data.error}`);
        setStatus('error');
      }
    } catch (error) {
      setMessage(`Error sending vendor order: ${error.message}`);
      setStatus('error');
    } finally {
      setSendingOrderSMS(false);
    }
  };

  const updateOrderStatus = useCallback(async (orderId, statusUpdate) => {
    try {
      const updateData = {
        status: statusUpdate,
        updatedAt: new Date().toISOString()
      };

      if (orderCoords.lat && orderCoords.lng) {
        updateData.location = {
          lat: parseFloat(orderCoords.lat),
          lng: parseFloat(orderCoords.lng)
        };
      }

      await applyPathUpdates({
        [`orders/${orderId}/status`]: updateData.status,
        [`orders/${orderId}/updatedAt`]: updateData.updatedAt,
        ...(updateData.location
          ? {
              [`orders/${orderId}/location`]: updateData.location,
            }
          : {}),
      });

      const ordersData = await getCollectionDocuments('orders', {
        orderBy: 'createdAt',
        orderDirection: 'desc',
      });
      setOrders(ordersData);
    } catch (error) {
      setMessage(`Error updating order: ${error.message}`);
      setStatus('error');
    }
  }, [orderCoords]);

  const handleImageUpload = (e) => {
    setImageFile(e.target.files[0]);
  };

  const recognizeText = async () => {
    if (!worker || !imageFile) return;

    setRecognizing(true);
    try {
      const { data: { text } } = await worker.recognize(imageFile);
      setRecognizedText(text);
    } catch (error) {
      console.error("Error recognizing text:", error);
      setRecognizedText("Error recognizing text");
    } finally {
      setRecognizing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6">
      <Link href={backHref} className="text-blue-400 hover:text-blue-300 mb-4 inline-block">
        ← Back to Your Dashboard
      </Link>

      {/* Help & Documentation Banner */}
      <div className="mb-6 bg-gradient-to-r from-blue-600 to-purple-600 p-4 rounded-lg">
        <h3 className="font-bold text-lg mb-2">📚 Need Help?</h3>
        <p className="text-sm mb-3">Check out our comprehensive guides:</p>
        <div className="flex flex-wrap gap-2">
          <a href="/FIRST_TIME_USER_GUIDE.md" target="_blank" rel="noopener noreferrer" className="bg-white text-blue-600 px-3 py-1 rounded text-sm font-semibold hover:bg-blue-50">
            📖 First Time Setup
          </a>
          <a href="/TUTORIAL_GUIDES.md" target="_blank" rel="noopener noreferrer" className="bg-white text-blue-600 px-3 py-1 rounded text-sm font-semibold hover:bg-blue-50">
            🎓 Tutorials
          </a>
          <a href="/QUICK_REFERENCE.md" target="_blank" rel="noopener noreferrer" className="bg-white text-blue-600 px-3 py-1 rounded text-sm font-semibold hover:bg-blue-50">
            ⚡ Quick Reference
          </a>
        </div>
      </div>

      <div className="max-w-2xl mx-auto">
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-8">
          <h1 className="text-4xl font-bold mb-4">Admin Setup</h1>
          <p className="text-slate-300 mb-8">Initialize the database with household items for Smart Bazaar</p>

          <div className="space-y-4">
            {authLoading ? (
              <div className="p-4 rounded bg-yellow-500/20 text-yellow-200">Checking user role...</div>
            ) : !canManageSystem && (
              <div className="p-4 rounded bg-red-500/20 text-red-200">
                Access restricted: system updates require super-admin approval.
                <div className="mt-2">
                  <Link href="/access-control" className="underline">
                    Open approval workflow
                  </Link>
                </div>
              </div>
            )}

            <button
              onClick={initializeDatabase}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 disabled:from-slate-600 disabled:to-slate-600 text-white font-bold py-4 rounded-lg transition-all disabled:cursor-not-allowed text-lg"
            >
              {isLoading ? "Processing..." : "Initialize Database"}
            </button>

            <button
              onClick={clearAndReinitialize}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-700 hover:to-orange-600 disabled:from-slate-600 disabled:to-slate-600 text-white font-bold py-4 rounded-lg transition-all disabled:cursor-not-allowed text-lg"
            >
              {isLoading ? "Processing..." : "Clear & Reinitialize"}
            </button>

            {message && (
              <div
                className={`p-6 rounded-lg border ${
                  status === "success"
                    ? "bg-green-500/20 border-green-500 text-green-200"
                    : status === "error"
                    ? "bg-red-500/20 border-red-500 text-red-200"
                    : status === "warning"
                    ? "bg-yellow-500/20 border-yellow-500 text-yellow-200"
                    : "bg-blue-500/20 border-blue-500 text-blue-200"
                }`}
              >
                {message}
              </div>
            )}

            <div className="bg-slate-700/50 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Messaging Provider Status</h2>
              {!providerInfo && <p className="text-slate-300">Loading provider status…</p>}
              {providerInfo && providerInfo.error && (
                <p className="text-red-300">Error: {providerInfo.error}</p>
              )}

              {providerInfo && !providerInfo.error && (
                <ul className="text-sm space-y-1 text-slate-200">
                  <li>Preferred: <strong>{providerInfo.preferredProvider}</strong></li>
                  <li>Active provider (first configured): <strong>{providerInfo.activeProvider}</strong></li>
                  <li>Configured providers: <strong>{providerInfo.configuredProviders.join(', ') || 'none'}</strong></li>
                </ul>
              )}
            </div>

            <div className="bg-slate-700/50 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Send a Test SMS</h2>
              <p className="text-sm text-slate-300 mb-3">Enter a phone number with country code (e.g. +919876543210) and click send.</p>
              <input
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-3"
              />
              <button
                onClick={sendTestSMS}
                disabled={testLoading}
                className="w-full bg-green-600 hover:bg-green-500 disabled:bg-slate-600 text-white font-bold py-3 rounded-lg"
              >
                {testLoading ? 'Sending...' : 'Send Test SMS'}
              </button>
              {testResult && (
                <p className="mt-3 text-sm text-slate-100">{testResult}</p>
              )}
            </div>

            {canManageSystem && (
              <div className="bg-slate-700/50 p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Vendor Management</h2>
                <input
                  value={vendorForm.name}
                  onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                  placeholder="Vendor Name"
                  className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                />
                <input
                  value={vendorForm.contact}
                  onChange={(e) => setVendorForm({ ...vendorForm, contact: e.target.value })}
                  placeholder="Vendor Contact"
                  className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                />
                <input
                  value={vendorForm.products}
                  onChange={(e) => setVendorForm({ ...vendorForm, products: e.target.value })}
                  placeholder="Products (comma separated)"
                  className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                />
                <button
                  onClick={handleAddVendor}
                  disabled={isLoading}
                  className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded-lg"
                >
                  Add Vendor
                </button>

                <div className="mt-4 text-sm text-slate-200">
                  {vendors.length === 0 ? (
                    <p>No vendors found.</p>
                  ) : (
                    vendors.map((v) => (
                      <div key={v.id} className="border p-2 rounded mb-2 bg-slate-800">
                        <p><strong>{v.name}</strong></p>
                        <p>Contact: {v.contact}</p>
                        <p>Products: {v.products?.join(', ') || 'n/a'}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {canManageSystem && (
              <div className="bg-slate-700/50 p-6 rounded-lg mb-6">
                <h2 className="text-xl font-bold mb-4">📲 Send Vendor Order (SMS)</h2>
                <div className="space-y-2 mb-4">
                  <input
                    value={vendorOrderForm.vendor}
                    onChange={(e) => setVendorOrderForm({ ...vendorOrderForm, vendor: e.target.value })}
                    placeholder="Vendor Name"
                    className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                  />
                  <input
                    value={vendorOrderForm.phone}
                    onChange={(e) => setVendorOrderForm({ ...vendorOrderForm, phone: e.target.value })}
                    placeholder="Vendor Phone"
                    className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                  />
                  <input
                    value={vendorOrderForm.products}
                    onChange={(e) => setVendorOrderForm({ ...vendorOrderForm, products: e.target.value })}
                    placeholder="Products (comma separated)"
                    className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                  />
                  <input
                    value={vendorOrderForm.quantity}
                    onChange={(e) => setVendorOrderForm({ ...vendorOrderForm, quantity: e.target.value })}
                    placeholder="Quantity (optional)"
                    className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                  />
                  <input
                    value={vendorOrderForm.branch}
                    onChange={(e) => setVendorOrderForm({ ...vendorOrderForm, branch: e.target.value })}
                    placeholder="Branch Location (e.g., Main, Downtown)"
                    className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-2"
                  />
                  <button
                    onClick={handleSendVendorOrderSMS}
                    disabled={sendingOrderSMS}
                    className="w-full bg-green-700 hover:bg-green-600 text-white font-bold py-3 rounded-lg disabled:opacity-50"
                  >
                    {sendingOrderSMS ? 'Sending...' : 'Send Vendor Order SMS'}
                  </button>
                </div>
              </div>
            )}

            {canManageSystem && (
              <div className="bg-slate-700/50 p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Order Tracker</h2>
                {orders.length === 0 ? (
                  <p>No orders yet.</p>
                ) : (
                  orders.map((order) => (
                    <div key={order.id} className="border p-3 rounded mb-2 bg-slate-800">
                      <p><strong>Tracking id:</strong> {order.trackingId}</p>
                      <p><strong>Status:</strong> {order.status || 'pending'}</p>
                      <p><strong>Customer:</strong> {order.customer}</p>
                      <p><strong>Location:</strong> {order.location ? `${order.location.lat}, ${order.location.lng}` : 'N/A'}</p>
                      <div className="mb-2 flex gap-2">
                        <input
                          value={orderCoords.lat}
                          onChange={(e) => setOrderCoords({ ...orderCoords, lat: e.target.value })}
                          placeholder="Latitude"
                          className="w-1/2 p-2 rounded border border-slate-600 bg-slate-900 text-white"
                        />
                        <input
                          value={orderCoords.lng}
                          onChange={(e) => setOrderCoords({ ...orderCoords, lng: e.target.value })}
                          placeholder="Longitude"
                          className="w-1/2 p-2 rounded border border-slate-600 bg-slate-900 text-white"
                        />
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button className="px-3 py-1 bg-blue-600 rounded" onClick={() => updateOrderStatus(order.id, 'dispatched')}>Dispatched</button>
                        <button className="px-3 py-1 bg-green-600 rounded" onClick={() => updateOrderStatus(order.id, 'en route')}>En Route</button>
                        <button className="px-3 py-1 bg-gray-500 rounded" onClick={() => updateOrderStatus(order.id, 'delivered')}>Delivered</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="bg-slate-700/50 p-6 rounded-lg mt-8">
              <h2 className="text-xl font-bold mb-4">What will be added:</h2>
              <ul className="space-y-2 text-sm">
                <li>{householdItems.length} household products</li>
                <li>Products with item codes (e.g., LAY001, AMU002)</li>
                <li>Barcode support for packaged items</li>
                <li>Categories: Snacks, Beverages, Dairy, Tea &amp; Coffee, Spices, etc.</li>
                <li>Stock counts and pricing</li>
              </ul>
            </div>

            <div className="bg-slate-700/50 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Sample Products:</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {householdItems.slice(0, 6).map((item, idx) => (
                  <div key={idx} className="bg-slate-800 p-3 rounded">
                    <div className="font-semibold">{item.image} {item.name}</div>
                    <div className="text-slate-400">₹{item.price} • {item.itemCode}</div>
                  </div>
                ))}
              </div>
              <div className="text-slate-400 text-center mt-3">+{householdItems.length - 6} more products...</div>
            </div>

            <div className="bg-blue-500/20 border border-blue-500 p-6 rounded-lg">
              <h2 className="text-lg font-bold mb-2">Features After Setup:</h2>
              <ul className="text-sm space-y-2 text-blue-100">
                <li>Scan barcodes or enter item codes in billing</li>
                <li>Filter products by category</li>
                <li>Add multiple items to single invoice</li>
                <li>Auto-update stock on every sale</li>
              </ul>
            </div>

            <div className="bg-orange-500/20 border border-orange-500 p-6 rounded-lg">
              <h2 className="text-lg font-bold mb-2">Clear & Reinitialize Button:</h2>
              <p className="text-sm text-orange-100">
                If the database already has products you want to replace, click <strong>&quot;Clear &amp; Reinitialize&quot;</strong> to:
              </p>
              <ul className="text-sm space-y-2 text-orange-100 mt-3">
                <li>Delete all existing products</li>
                <li>Add all {householdItems.length} household items</li>
                <li>Start fresh with complete product database</li>
              </ul>
            </div>

            <div className="bg-slate-700/50 p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">📷 Text Recognition (OCR)</h2>
              <p className="text-sm text-slate-300 mb-4">Upload an image to extract text using ML Kit.</p>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="w-full p-3 rounded border border-slate-600 bg-slate-800 text-white mb-4"
              />
              <button
                onClick={recognizeText}
                disabled={!imageFile || recognizing || !worker}
                className="w-full bg-purple-700 hover:bg-purple-600 disabled:bg-slate-600 text-white font-bold py-3 rounded-lg disabled:cursor-not-allowed"
              >
                {recognizing ? "Recognizing..." : "Recognize Text"}
              </button>
              {recognizedText && (
                <div className="mt-4 p-4 bg-slate-800 rounded border">
                  <h3 className="font-bold mb-2">Recognized Text:</h3>
                  <p className="text-sm whitespace-pre-wrap">{recognizedText}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}