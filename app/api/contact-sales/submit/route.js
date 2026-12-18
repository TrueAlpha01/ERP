/**
 * Admin API - Contact Sales Submission Handler
 * Enterprise Blueprint Section 12: "CONTACT SALES SYSTEM"
 */

import { NextResponse } from "next/server";
import { createDocument } from "../../../../lib/firestore-store";
import { getClientIP } from "../../../../lib/request-utils";

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, company, phone, users, locations, requirements, message } = body;

    // Validate required fields
    if (!name || !email || !company || !requirements) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const ipAddress = getClientIP(request);

    // Create lead record
    const lead = {
      name,
      email: email.toLowerCase(),
      company,
      phone: phone || null,
      estimatedUsers: users ? parseInt(users) : null,
      estimatedLocations: locations ? parseInt(locations) : null,
      requirements,
      message: message || null,
      status: "new",
      assignedTo: null,
      ipAddress,
      userAgent: request.headers.get("user-agent"),
      submittedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      notes: [],
    };

    const leadId = await createDocument("contact_sales_leads", lead);

    // Create notification for sales team
    await createDocument("system_notifications", {
      type: "NEW_SALES_LEAD",
      leadId,
      leadName: name,
      leadEmail: email,
      company,
      createdAt: new Date().toISOString(),
      read: false,
    });

    // Send confirmation email (implement actual email service)
    console.log(`New sales lead created: ${leadId} from ${name} (${email})`);

    return NextResponse.json(
      {
        success: true,
        leadId,
        message: "Thank you for your inquiry. Our sales team will contact you soon.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error submitting contact form:", error);
    return NextResponse.json(
      { error: "Failed to submit form" },
      { status: 500 }
    );
  }
}
