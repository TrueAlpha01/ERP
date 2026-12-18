import { NextResponse } from 'next/server';
import { sendBillViaSmsAndWhatsApp } from '../../../lib/messaging-client';

/**
 * Send invoice SMS to customer with transaction ID, branch, date/time, and tracking ID
 * SMS sending is performed asynchronously (non-blocking) for faster response
 */
export async function POST(request) {
  try {
    const { phoneNumber, customer, branch, trackingId, transactionId, totalAmount, itemCount, createdAt } = await request.json();

    if (!phoneNumber || !customer || !trackingId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Format invoice details for SMS
    const invoiceDate = new Date(createdAt);
    const formattedDate = invoiceDate.toLocaleDateString('en-IN');
    const formattedTime = invoiceDate.toLocaleTimeString('en-IN');

    // Create SMS message
    const smsMessage = `Smart Bazaar Invoice

Customer: ${customer}
Date: ${formattedDate}
Time: ${formattedTime}
Branch: ${branch || 'Main'}

Items: ${itemCount}
Total: ₹${totalAmount.toLocaleString('en-IN')}

Transaction ID: ${transactionId || 'N/A'}
Tracking ID: ${trackingId}

Track your order using the Tracking ID on our portal.

Thank you for your purchase!`;

    // Send SMS asynchronously (non-blocking) - fire and forget
    // This prevents the API from waiting for the SMS provider response
    sendBillViaSmsAndWhatsApp(phoneNumber, smsMessage).catch(error => {
      console.error('Background SMS send failed:', error);
    });

    // Return immediately
    return NextResponse.json({
      success: true,
      message: 'Invoice SMS queued for delivery',
      trackingId
    });

  } catch (error) {
    console.error('Error queuing invoice SMS:', error);
    return NextResponse.json(
      { error: 'Failed to queue invoice SMS', details: error.message },
      { status: 500 }
    );
  }
}
