import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deriveOrganizationKey } from '@/lib/access-control';

const db = getFirestore(app);

/**
 * License Activation Endpoint
 * Customers call this to activate their purchased license
 * 
 * Usage:
 * POST /api/licenses/activate
 * {
 *   "licenseKey": "ABC123-DEF456-GHI789-JKL012",
 *   "productVersion": "1.0.0",
 *   "domain": "shop.example.com"
 * }
 */
export async function POST(request) {
  try {
    const { licenseKey, productVersion, domain } = await request.json();

    if (!licenseKey) {
      return Response.json({ error: 'License key required' }, { status: 400 });
    }

    // Find license by key
    const licensesRef = collection(db, 'licenses');
    const q = query(licensesRef, where('licenseKey', '==', licenseKey));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return Response.json({ error: 'Invalid license key' }, { status: 404 });
    }

    const licenseDoc = snapshot.docs[0];
    const license = licenseDoc.data();
    const organizationKey = deriveOrganizationKey({
      organizationName: license.companyName,
    });
    const organizationControl = await getDoc(
      doc(db, 'organization_controls', organizationKey)
    );

    // Check if license is active and not expired
    if (license.status !== 'active') {
      return Response.json({ error: 'License is not active' }, { status: 403 });
    }

    if (organizationControl.exists() && organizationControl.data()?.isLocked) {
      return Response.json(
        { error: 'This organization is locked from using the software' },
        { status: 403 }
      );
    }

    const expiresAt = license.expiresAt?.toDate?.() || new Date(license.expiresAt);
    if (expiresAt < new Date()) {
      return Response.json({ error: 'License has expired' }, { status: 403 });
    }

    // Update license activation count
    await updateDoc(licenseDoc.ref, {
      activations: (license.activations || 0) + 1,
      lastActivationAt: Timestamp.now(),
      activatedDomain: domain,
    });

    // Log activation
    const logsRef = collection(db, 'license-logs');
    await addDoc(logsRef, {
      licenseId: licenseDoc.id,
      action: 'activated',
      domain,
      productVersion,
      timestamp: Timestamp.now(),
    });

    // Return license details
    return Response.json({
      success: true,
      license: {
        id: licenseDoc.id,
        licenseKey: license.licenseKey,
        companyName: license.companyName,
        plan: license.plan,
        expiresAt: expiresAt.toISOString(),
        features: getPlanFeatures(license.plan),
      },
      message: 'License activated successfully',
    });
  } catch (error) {
    console.error('License activation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}

/**
 * Validate License Endpoint
 * Used by the app to check if license is valid on each startup
 */
export async function GET(request) {
  try {
    const licenseKey = request.headers.get('x-license-key');
    if (!licenseKey) {
      return Response.json({ error: 'License key required' }, { status: 400 });
    }

    const licensesRef = collection(db, 'licenses');
    const q = query(licensesRef, where('licenseKey', '==', licenseKey));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return Response.json({ error: 'Invalid license key' }, { status: 404 });
    }

    const license = snapshot.docs[0].data();
    const organizationKey = deriveOrganizationKey({
      organizationName: license.companyName,
    });
    const organizationControl = await getDoc(
      doc(db, 'organization_controls', organizationKey)
    );

    // Check expiration
    const expiresAt = license.expiresAt?.toDate?.() || new Date(license.expiresAt);
    const daysRemaining = Math.floor((expiresAt - new Date()) / (1000 * 60 * 60 * 24));

    if (organizationControl.exists() && organizationControl.data()?.isLocked) {
      return Response.json({
        valid: false,
        message: 'This organization is locked from using the software',
      }, { status: 403 });
    }

    if (daysRemaining < 0) {
      return Response.json({
        valid: false,
        message: 'License has expired',
        expiredAt: expiresAt.toISOString(),
      }, { status: 403 });
    }

    return Response.json({
      valid: true,
      license: {
        companyName: license.companyName,
        plan: license.plan,
        expiresAt: expiresAt.toISOString(),
        daysRemaining,
        features: getPlanFeatures(license.plan),
      },
    });
  } catch (error) {
    console.error('License validation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}

// Helper function to return plan features
function getPlanFeatures(plan) {
  const features = {
    startup: {
      locations: 1,
      invoicesPerMonth: 500,
      users: 2,
      sms: true,
      analytics: false,
      api: false,
    },
    professional: {
      locations: 3,
      invoicesPerMonth: 999999,
      users: 10,
      sms: true,
      whatsapp: true,
      analytics: true,
      api: true,
      customBranding: false,
    },
    enterprise: {
      locations: 999999,
      invoicesPerMonth: 999999,
      users: 999999,
      sms: true,
      whatsapp: true,
      analytics: true,
      api: true,
      customBranding: true,
      dedicatedSupport: true,
      sla: true,
    },
  };

  return features[plan] || features.startup;
}
