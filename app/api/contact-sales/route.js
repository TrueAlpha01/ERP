import { NextResponse } from "next/server";
import { createDocument } from "../../../lib/firestore-store";
import { validateFormData, validators, logSecurityEvent } from "../../../lib/validation";

const contactFormSchema = {
  name: validators.name,
  companyName: validators.businessName,
  email: validators.email,
  phone: validators.phone,
  businessRequirements: (value) => validators.text(value, { required: true, minLength: 10, maxLength: 2000 }),
  locationsUsers: validators.text,
  customIntegrations: validators.text,
  message: validators.text
};

export async function POST(request) {
  try {
    const body = await request.json();

    // Validate form data
    const validation = validateFormData(body, contactFormSchema);

    if (!validation.isValid) {
      // Log validation failure
      await logSecurityEvent(
        'validation_failure',
        'low',
        'Contact form validation failed',
        { errors: validation.errors, ip: request.headers.get('x-forwarded-for') || request.ip }
      );

      return NextResponse.json(
        { error: 'Validation failed', details: validation.errors },
        { status: 400 }
      );
    }

    const validatedData = validation.data;

    // Create inquiry document in Firestore
    const inquiryData = {
      name: validatedData.name,
      companyName: validatedData.companyName,
      email: validatedData.email,
      phone: validatedData.phone,
      businessRequirements: validatedData.businessRequirements,
      locationsUsers: validatedData.locationsUsers,
      customIntegrations: validatedData.customIntegrations,
      message: validatedData.message,
      status: "new",
      createdAt: new Date().toISOString(),
      source: "enterprise_contact_form",
    };

    await createDocument("enterprise_inquiries", inquiryData);

    // Here you could also send an email notification to sales team
    // For now, we'll just store in Firestore

    return NextResponse.json(
      { success: true, message: "Inquiry submitted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error submitting enterprise inquiry:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}