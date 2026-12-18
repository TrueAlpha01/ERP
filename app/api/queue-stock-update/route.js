import { stockUpdateQueue } from '../../../lib/job-queue.js';
import { usageTracker } from '../../../lib/usage-tracker.js';
import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { items } = await request.json();

    if (!items || !Array.isArray(items)) {
      return NextResponse.json({ error: 'Missing or invalid items array' }, { status: 400 });
    }

    // Add job to queue
    const job = await stockUpdateQueue.add({ items });

    // Track usage for each stock update
    for (const item of items) {
      await usageTracker.trackStockUpdate(item.productId, 0, item.newStock); // Note: oldStock not tracked here
    }

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'Stock update job queued successfully'
    });

  } catch (error) {
    console.error('Failed to queue stock update job:', error);
    return NextResponse.json({
      error: 'Failed to queue stock update job',
      details: error.message
    }, { status: 500 });
  }
}