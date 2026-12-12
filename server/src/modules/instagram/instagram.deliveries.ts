import { Prisma } from '@prisma/client';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { type WebhookPayload, processWebhookPayload } from './instagram.pipeline.js';

/**
 * Durable Instagram webhook deliveries.
 *
 * Meta treats a 200 as delivered and never sends that event again, but processing happens after
 * the 200 in an in-process queue. Before this, a restart or deploy in that window lost the DM or
 * comment for good. Now the verified payload is written to `IgWebhookDelivery` before the 200 is
 * sent (if the write fails the webhook answers 500 and Meta retries), and is marked processed
 * only when every event in it was handled. Anything left unprocessed is picked up again on
 * start-up and by a periodic sweep. Handlers are idempotent (unique message `mid` / comment id),
 * so a replay never duplicates a message.
 */

/** A delivery that has failed this many times is left for a human to look at. */
export const MAX_DELIVERY_ATTEMPTS = 5;
/** Unprocessed deliveries younger than this may still be in flight in a running process. */
const RETRY_AFTER_MS = 2 * 60_000;
const SWEEP_EVERY_MS = 5 * 60_000;
/** Processed deliveries are kept this long (for troubleshooting), then purged. */
const KEEP_PROCESSED_MS = 7 * 24 * 60 * 60_000;
const BATCH = 50;

export async function recordDelivery(payload: WebhookPayload): Promise<{ id: string }> {
  return prisma.igWebhookDelivery.create({
    data: { payload: payload as unknown as Prisma.InputJsonValue },
    select: { id: true },
  });
}

/** Processes a stored delivery and records the outcome. Never throws. */
export async function processDelivery(id: string, payload: WebhookPayload): Promise<void> {
  try {
    const failed = await processWebhookPayload(payload);
    await prisma.igWebhookDelivery.update({
      where: { id },
      data:
        failed === 0
          ? { processedAt: new Date(), attempts: { increment: 1 }, lastError: null }
          : { attempts: { increment: 1 }, lastError: `${failed} event(s) failed` },
    });
  } catch (err) {
    logger.error({ err, deliveryId: id }, 'Instagram webhook delivery processing failed');
  }
}

/**
 * Re-processes deliveries that were stored but never finished (process restarted, or an event
 * failed). `olderThanMs` skips very recent ones another live process may still be working on.
 */
export async function replayPendingDeliveries(olderThanMs = RETRY_AFTER_MS): Promise<number> {
  const pending = await prisma.igWebhookDelivery.findMany({
    where: {
      processedAt: null,
      attempts: { lt: MAX_DELIVERY_ATTEMPTS },
      receivedAt: { lte: new Date(Date.now() - olderThanMs) },
    },
    orderBy: { receivedAt: 'asc' },
    take: BATCH,
    select: { id: true, payload: true },
  });
  for (const delivery of pending) {
    await processDelivery(delivery.id, delivery.payload as unknown as WebhookPayload);
  }
  if (pending.length)
    logger.info({ count: pending.length }, 'Replayed Instagram webhook deliveries');
  return pending.length;
}

export async function purgeProcessedDeliveries(): Promise<number> {
  const r = await prisma.igWebhookDelivery.deleteMany({
    where: { processedAt: { lt: new Date(Date.now() - KEEP_PROCESSED_MS) } },
  });
  return r.count;
}

/** Start-up replay plus a periodic sweep. Returns a stop function. */
export function startWebhookDeliveryJobs(): () => void {
  const sweep = () => {
    replayPendingDeliveries()
      .then(() => purgeProcessedDeliveries())
      .catch((err: unknown) => logger.error({ err }, 'Instagram webhook delivery sweep failed'));
  };
  // On start-up nothing else in this process is working on stored deliveries, so replay all.
  replayPendingDeliveries(0).catch((err: unknown) =>
    logger.error({ err }, 'Instagram webhook delivery replay failed'),
  );
  const timer = setInterval(sweep, SWEEP_EVERY_MS);
  timer.unref();
  return () => clearInterval(timer);
}
