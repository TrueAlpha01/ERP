import { smsQueue } from '../../../lib/job-queue.js';
import { usageTracker } from '../../../lib/usage-tracker.js';
import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { type, data } = await request.json();

    if (!type || !data) {
      return NextResponse.json({ error: 'Missing type or data' }, { status: 400 });
    }

    // Add job to queue
    const job = await smsQueue.add({ type, data });

    // Track usage
    await usageTracker.trackMessaging('multi-channel', type);

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'SMS job queued successfully'
    });

  } catch (error) {
    console.error('Failed to queue SMS job:', error);
    return NextResponse.json({
      error: 'Failed to queue SMS job',
      details: error.message
    }, { status: 500 });
  }
}