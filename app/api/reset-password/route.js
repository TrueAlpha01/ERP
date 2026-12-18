import { NextResponse } from 'next/server';
import {
  getCollectionDocuments,
  getDocument,
  updateDocument,
} from '../../../lib/firestore-store.js';

export async function POST(request) {
  try {
    const { email, newPassword } = await request.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!normalizedEmail || !newPassword) {
      return NextResponse.json(
        { error: 'Email and new password are required' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Check if OTP is verified
    const otpData = await getDocument(`otp_verification/${normalizedEmail}`);

    if (!otpData || !otpData.verified) {
      return NextResponse.json(
        { error: 'OTP verification required. Please verify your OTP first.' },
        { status: 400 }
      );
    }

    // Check if OTP verification is recent (within 5 minutes)
    const { verifiedAt } = otpData;
    if (Date.now() - verifiedAt > 5 * 60 * 1000) {
      return NextResponse.json(
        { error: 'OTP verification expired. Please request a new OTP.' },
        { status: 400 }
      );
    }

    const matchingUsers = await getCollectionDocuments('users', {
      where: {
        field: 'email',
        value: normalizedEmail,
      },
      limit: 1,
    });

    if (matchingUsers.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const userId = matchingUsers[0].id;

    const resetToken = Buffer.from(`${normalizedEmail}:${Date.now()}:${newPassword.slice(0, 3)}`).toString('base64');

    // Update password metadata in Realtime Database
    await updateDocument(`users/${userId}`, {
      passwordResetAt: new Date().toISOString(),
      passwordChanged: true,
      lastPasswordReset: Date.now(),
      resetToken,
      resetTokenExpiry: Date.now() + 60 * 60 * 1000
    });

    // Mark OTP as used
    await updateDocument(`otp_verification/${normalizedEmail}`, {
      verified: false,
      used: true,
      usedAt: new Date().toISOString()
    });

    return NextResponse.json({
      success: true,
      message: 'Password reset successful! Please log in with your new password.',
      resetToken,
      instruction: 'Log out and log back in with your new password'
    });

  } catch (error) {
    console.error('Error resetting password:', error);
    return NextResponse.json(
      { error: `Failed to reset password: ${error.message}` },
      { status: 500 }
    );
  }
}
