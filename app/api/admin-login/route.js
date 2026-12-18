import { getDocument, setDocument } from "../../../lib/firestore-store";

export async function POST(request) {
  try {
    const {
      uid,
      email,
      phone,
      ipAddress,
      rememberMe,
      loginType,
      userAgent,
      timestamp,
    } = await request.json();

    if (!uid || !email) {
      return Response.json(
        { message: "User ID and email are required" },
        { status: 400 }
      );
    }

    const now = new Date();
    const loginRecord = {
      uid,
      email,
      phone: phone || "",
      ipAddress: ipAddress || "unknown",
      loginType: loginType || "admin",
      userAgent: userAgent || request.headers.get("user-agent") || "",
      timestamp: timestamp || now.toISOString(),
      rememberMe: rememberMe || false,
    };

    // Get user record to check for suspicious activity
    const userRecord = (await getDocument(`users/${uid}`)) || {};

    // Check if this is a new IP address
    const previousIPs = userRecord.loginIPs || [];
    const isNewIP = !previousIPs.some((ip) => ip.address === ipAddress);

    if (isNewIP) {
      loginRecord.newIPAddress = true;
      previousIPs.push({
        address: ipAddress,
        firstSeenAt: now.toISOString(),
        lastSeenAt: now.toISOString(),
        loginCount: 1,
      });
    } else {
      const ipIndex = previousIPs.findIndex((ip) => ip.address === ipAddress);
      if (ipIndex !== -1) {
        previousIPs[ipIndex].lastSeenAt = now.toISOString();
        previousIPs[ipIndex].loginCount = (previousIPs[ipIndex].loginCount || 0) + 1;
      }
    }

    // Store login record
    const logsCollectionRef = `users/${uid}/login_logs`;
    const logDocId = now.getTime().toString();
    
    await setDocument(`${logsCollectionRef}/${logDocId}`, loginRecord);

    // Update user's last login info
    await setDocument(`users/${uid}`, {
      lastLogin: now.toISOString(),
      lastLoginIP: ipAddress,
      loginIPs: previousIPs,
      failedLoginAttempts: 0, // Reset failed attempts on successful login
    }, { merge: true });

    // If new IP detected, send notification (optional)
    if (isNewIP) {
      // You could send an email or notification here
      console.log(`New login IP detected for ${email}: ${ipAddress}`);
    }

    return Response.json(
      { message: "Login recorded successfully", newIP: isNewIP },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin login tracking error:", error);
    return Response.json(
      { message: "Failed to track login" },
      { status: 500 }
    );
  }
}
