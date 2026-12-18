# Smart Bazaar POS / Smart ERP - Complete Project Documentation

## 1. Project Overview

**Smart Bazaar POS** is a modern retail point-of-sale system built on **Next.js**, **React**, and **Firebase**. It supports:

- barcode scanning and product lookup
- multi-item invoices
- real-time inventory management
- invoice creation and tracking
- user authentication and role control
- sample household product catalog seed
- messaging integration for bill delivery

This repository stores application code, documentation guides, and support utilities for a complete ERP-style retail solution.

## 2. Architecture & Approach

### 2.1 Application Layers

- **Frontend**: Next.js 16 with React 19, running in app router mode.
- **Authentication**: Firebase Authentication via client-side `firebase/auth`.
- **Database**: Firebase Firestore for products, invoices, orders, users, and organization controls.
- **API / Messaging**: Next.js API routes integrated with Twilio and custom messaging endpoints.
- **Utilities**: Custom hook libraries for billing, auth, Firestore access, session timeout, and product search.

### 2.2 Approach

- Keep UI pages lightweight and server/client friendly.
- Use shared hooks for domain logic (`hooks/useBillingDashboard.js`, `hooks/useBillingInvoice.js`).
- Centralize Firestore access in reusable helpers (`lib/firestore-store.js`).
- Keep config and environment details in reusable modules like `lib/firebaseConfig.js`.
- Provide sample catalog loading for first-time users.

## 3. Main Libraries and Tools

### 3.1 Core Dependencies

- `next` — application framework
- `react` / `react-dom` — UI library
- `firebase` — Firebase client SDK for auth/firestore/analytics
- `firebase-admin` — admin SDK for server-side Firebase operations
- `firebase-functions` — if cloud functions are deployed
- `bcryptjs` — password hashing and security helpers
- `dotenv` — environment variable loading
- `recharts` — charting and dashboards
- `tesseract.js` — optical character recognition (OCR)
- `twilio` — SMS/WhatsApp messaging integration
- `otplib` — one-time password and 2FA generation
- `genkit` — AI or generation support (project-specific usage)
- `isomorphic-dompurify` — sanitization in both browser and server

### 3.2 Developer Tools

- `typescript` — type checking and modern JS development
- `eslint` / `eslint-config-next` — linting and code quality
- `tailwindcss` / `@tailwindcss/postcss` — styling framework
- `npm` — package management and scripts

## 4. Setup and Running the Application

### 4.1 Install dependencies

```bash
npm install
```

### 4.2 Configure Firebase

Create `.env.local` or the appropriate environment file with your Firebase values:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

### 4.3 Start development server

```bash
npm run dev
```

### 4.4 First access

Visit `http://localhost:3000` and let the app redirect to the website or login page. Use Admin setup or sample catalog functions in the app.

## 5. Key Files and What They Do

### 5.1 `lib/firebaseConfig.js`

Registers Firebase project settings for the client app.

```js
const firebaseConfig = {
  apiKey: "AIzaSyBp61I6ooV3TJSArVJBv7nfhW80MvVu7Kk",
  authDomain: "smart-erp-25e5f.firebaseapp.com",
  projectId: "smart-erp-25e5f",
  storageBucket: "smart-erp-25e5f.firebasestorage.app",
  messagingSenderId: "400435070679",
  appId: "1:400435070679:web:2ffa73077b40d869f31292",
  measurementId: "G-D84GL0YRNE"
};
export { firebaseConfig };
```

### 5.2 `app/page.js`

Initializes Firebase and provides helper functions to access Firestore and Analytics.

```js
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig.js";

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
let firestoreInstance = null;

function getFirestoreDb() {
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(app);
  }
  return firestoreInstance;
}
```

### 5.3 `lib/firestore-store.js`

Provides centralized Firestore read/write helpers.

```js
export async function createDocument(path, data) {
  const docRef = await addDoc(getCollectionReference(path), data);
  return docRef.id;
}

export async function applyPathUpdates(updates) {
  const db = getDb();
  const batch = writeBatch(db);

  for (const [rawPath, value] of Object.entries(updates)) {
    const segments = splitPath(rawPath);
    if (segments.length % 2 === 0) {
      const targetRef = doc(db, ...segments);
      if (value === null) {
        batch.delete(targetRef);
      } else {
        batch.set(targetRef, value);
      }
      continue;
    }
    const docPath = segments.slice(0, 2).join("/");
    const fieldPath = segments.slice(2).join(".");
    const currentUpdate = fieldUpdatesByDoc.get(docPath) || {};
    currentUpdate[fieldPath] = value === null ? deleteField() : value;
    fieldUpdatesByDoc.set(docPath, currentUpdate);
  }

  for (const [docPath, fieldUpdates] of fieldUpdatesByDoc.entries()) {
    batch.set(getDocReference(docPath), fieldUpdates, { merge: true });
  }

  await batch.commit();
}
```

### 5.4 `hooks/useBillingInvoice.js`

Creates invoices, updates stock, writes Firestore records, and sends bill messages.

```js
const invoiceRef = createDocumentReference("invoices");
const invoiceId = invoiceRef.id;
const invoiceNumber = `INV-${Date.now()}`;
const trackingId = customerForm.deliveryRequired
  ? `TRACK-${Date.now().toString(36).toUpperCase()}`
  : null;

const stockUpdates = {};
const lineItems = cart.map((item) => {
  const product = productMap.get(item.productId);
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
  total: cartTotal,
  itemCount: cartItemCount,
  items: lineItems,
  status: "paid",
  paymentMethod: "cash",
  trackingId,
  createdAt: timestamp,
};

await applyPathUpdates(stockUpdates);
```

## 6. Billing Flow Example

### 6.1 Customer adds items

- Search by product name, code, or barcode.
- Use category buttons to filter product lists.
- Add items into cart.

### 6.2 Create invoice output

When the invoice is created successfully, the app returns:

```json
{
  "success": true,
  "message": "Invoice created successfully.",
  "trackingId": "TRACK-...",
  "invoiceNumber": "INV-..."
}
```

### 6.3 Firestore records created

- `products/{productId}` updated stock values
- `invoices/{invoiceId}` created with `items`, `totalAmount`, and `customer`
- `orders/{orderId}` created when delivery tracking is enabled

## 7. Important Code Paths

### 7.1 `hooks/useBillingDashboard.js`

This hook combines:

- auth state from `useAuth`
- Firestore collections via `useFirestoreCollection`
- cart business logic via `useBillingCart`
- invoice creation via `useBillingInvoice`
- product search using `findProductExact` and `getProductSuggestions`

It also supports:

- sample catalog seeding from `householdItems`
- low stock alerts
- current-day revenue and invoice summaries
- user role access checks

### 7.2 `hooks/useAuth.js`

- detects Firebase auth status
- loads user metadata from Firestore
- enforces role and access control
- redirects blocked or pending users

### 7.3 `lib/product-search.js`

- matches product codes and barcodes
- calculates search suggestions
- validates stock availability before sale

## 8. Sample Outputs and Expected UI Behavior

### 8.1 Dashboard stats

- Products count
- Low stock count
- Today's invoices
- Revenue today

Example output in the billing page:

```text
Products: 34
Low Stock: 3
Invoices Today: 6
Revenue Today: ₹4,320.00
```

### 8.2 Successful invoice creation

Message displayed on UI:

```text
Invoice created successfully. Tracking ID: TRACK-7FJ4Q5
```

### 8.3 Sample catalog seed

When the product catalog is empty, the app can load sample household products. The status message reads:

```text
Loaded 32 sample products. Billing is ready to use.
```

## 9. Existing Documentation Files

This repository already includes a broad documentation library. Key files:
- `README.md`
- `DOCUMENTATION_HUB.md`
- `PROJECT_DOCUMENTATION.md`
- `FIRST_TIME_USER_GUIDE.md`
- `QUICK_START.md`
- `TUTORIAL_GUIDES.md`
- `SYSTEM_OPTIMIZATION_COMPLETE.md`
- `FIREBASE_SYNC_COMPLETE.md`
- `ANALYTICS_PLATFORM.md`

Use these files as task-specific guides and this master document as the complete project summary.

## 10. Testing & Validation

### 10.1 Common commands

- `npm run dev` — development server
- `npm run build` — production build
- `npm start` — run built app
- `npm run lint` — lint project

### 10.2 What to check after setup

- User login works
- Billing page loads products
- Sample catalog can be seeded
- Invoice creation updates Firestore stock
- Delivery tracking records `orders` when enabled

## 11. How to Extend This Documentation

1. Add module-specific sections under this file.
2. Link important pages from `DOCUMENTATION_HUB.md`.
3. Explain any API routes or server-side functions when they are added.
4. Add a `CHANGELOG.md` entry for feature updates.

---

## 12. Notes

This summary document is intended to provide a complete, high-level view of the repository and its implementation. It is best used together with the existing collection of project documentation files.
