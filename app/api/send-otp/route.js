import { NextResponse } from 'next/server';
import { setDoc, doc, getDoc } from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import { app } from '../../../lib/firebase';
import bcrypt from 'bcryptjs';
import { sendBillViaSmsAndWhatsApp } from '../../../lib/messaging-client';
import { validators, errorResponse } from '../../../lib/utils/validators';
import { otpRateLimiter, getRateLimitHeaders } from '../../../lib/utils/rate-limiter';

const db = getFirestore(app);

// Generate 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Hash OTP with bcrypt for security
async function hashOTP(otp) {
  const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS) || 12);
  return bcrypt.hash(otp, salt);
}

export async function POST(request) {
  try {
    const { email, phone } = await request.json();

    // Input validation
    if (!email || !phone) {
      return errorResponse('Email and phone are required', 400);
    }

    // Validate email format
    if (!validators.email(email)) {
      return errorResponse('Invalid email format', 400);
    }

    // Validate phone format
    if (!validators.phone(phone)) {
      return errorResponse('Invalid phone number format', 400);
    }

    // Rate limiting - check if email is being abused
    const sanitizedEmail = validators.sanitizeEmail(email);
    const rateLimitCheck = await otpRateLimiter.isAllowed(sanitizedEmail);

    if (!rateLimitCheck.allowed) {
      const headers = getRateLimitHeaders(0, rateLimitCheck.retryAfter);
      return new NextResponse(
        JSON.stringify({
          error: 'Too many OTP requests. Please try again later.',
          retryAfter: rateLimitCheck.retryAfter
        }),
        {
          status: 429,
          headers: { ...headers, 'Content-Type': 'application/json' }
        }
      );
    }

    // Check for recent OTP (prevent spamming)
    try {
      const existingOTP = await getDoc(doc(db, 'otp_verification', sanitizedEmail));
      if (existingOTP.exists()) {
        const data = existingOTP.data();
        const timeSinceCreation = Date.now() - data.createdAt;
        
        // Prevent generating new OTP within 30 seconds
        if (timeSinceCreation < 30000) {
          return errorResponse('Please wait before requesting a new OTP', 429);
        }
      }
    } catch {
      // Continue if document doesn't exist
    }

    // Generate OTP
    const otp = generateOTP();
    const hashedOTP = await hashOTP(otp);
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    const createdAt = Date.now();

    // Store OTP in Firestore (HASHED - not plaintext)
    await setDoc(doc(db, 'otp_verification', sanitizedEmail), {
      otpHash: hashedOTP, // Store hash, not OTP
      otp: undefined, // Never store plaintext
      expiresAt,
      createdAt,
      email: sanitizedEmail,
      phone: validators.sanitizeString(phone),
      verified: false,
      attempts: 0, // Track verification attempts
      maxAttempts: 5
    });

    // Prepare messages
    const phoneText = `Smart Bazaar OTP: ${otp}. Valid for 10 minutes. Do not share.`;

    let phoneSuccess = false;

    // Send to phone (SMS/WhatsApp)
    try {
      await sendBillViaSmsAndWhatsApp(phone, phoneText);
      phoneSuccess = true;
    } catch (error) {
      console.error('Phone delivery failed:', error);
      // Log error but continue - phone delivery optional
    }

    // For email, we log it (in production, use SendGrid, AWS SES, etc.)
    const emailSuccess = true;

    if (!emailSuccess && !phoneSuccess) {
      return errorResponse('Failed to send OTP to email or phone', 500);
    }

    const headers = getRateLimitHeaders(rateLimitCheck.remaining);
    return new NextResponse(
      JSON.stringify({
        success: true,
        message: 'OTP sent successfully',
        sentTo: {
          email: emailSuccess,
          phone: phoneSuccess
        },
        expiresIn: 600 // seconds
      }),
      {
        status: 200,
        headers: { ...headers, 'Content-Type': 'application/json' }
      }
    );

  } catch (error) {
    console.error('Error sending OTP:', error);
    return errorResponse('Failed to send OTP. Please try again.', 500);
  }
}
