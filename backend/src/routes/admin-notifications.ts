import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, isNull, and } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/admin/notifications - List sent notifications
   */
  fastify.get('/api/admin/notifications', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, query: request.query }, 'List notifications request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const limit = Math.min(parseInt(((request.query as Record<string, unknown>).limit as string) || '50'), 100);
      const offset = parseInt(((request.query as Record<string, unknown>).offset as string) || '0');

      const notifications = await app.db.select().from(schema.notifications)
        .limit(limit)
        .offset(offset);

      const notificationsWithTenants = await Promise.all(
        notifications.map(async (notif) => {
          let tenantName = null;
          if (notif.tenantId) {
            const tenant = await app.db.query.tenants.findFirst({
              where: eq(schema.tenants.id, notif.tenantId),
            });
            tenantName = tenant?.name || null;
          }

          return {
            id: notif.id,
            tenantName: tenantName || 'Broadcast',
            title: notif.title,
            message: notif.message,
            type: notif.type,
            isRead: notif.isRead,
            sentAt: notif.sentAt,
          };
        })
      );

      app.logger.info({ count: notifications.length }, 'Notifications listed successfully');
      return { notifications: notificationsWithTenants, total: notifications.length };
    } catch (error) {
      app.logger.error({ err: error, query: request.query }, 'Failed to list notifications');
      throw error;
    }
  });

  /**
   * POST /api/admin/notifications/send - Send notification to specific tenant
   */
  fastify.post('/api/admin/notifications/send', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Send notification request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { tenantId, title, message, type } = request.body as {
        tenantId: string;
        title: string;
        message: string;
        type: string;
      };

      if (!tenantId || !title || !message || !type) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      if (!['info', 'warning', 'reminder', 'alert'].includes(type)) {
        reply.status(400).send({ error: 'Invalid notification type' });
        return;
      }

      // Verify tenant exists
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, tenantId),
      });

      if (!tenant) {
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      const [notification] = await app.db.insert(schema.notifications).values({
        tenantId,
        title,
        message,
        type: type as 'info' | 'warning' | 'reminder' | 'alert',
      }).returning();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'notification',
        notification.id,
        { tenantId, title, type },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { notificationId: notification.id, tenantId },
        'Notification sent successfully'
      );

      return {
        success: true,
        notification: {
          id: notification.id,
          tenantId: notification.tenantId,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          sentAt: notification.sentAt,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to send notification');
      throw error;
    }
  });

  /**
   * POST /api/admin/notifications/broadcast - Send broadcast to all active tenants
   */
  fastify.post('/api/admin/notifications/broadcast', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Broadcast notification request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { title, message, type } = request.body as {
        title: string;
        message: string;
        type: string;
      };

      if (!title || !message || !type) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      if (!['info', 'warning', 'reminder', 'alert'].includes(type)) {
        reply.status(400).send({ error: 'Invalid notification type' });
        return;
      }

      // Get all active tenants
      const activeTenants = await app.db.select().from(schema.tenants)
        .where(and(
          eq(schema.tenants.isActive, true),
          eq(schema.tenants.status, 'active')
        ));

      // Create notification for each tenant
      const notifications = await Promise.all(
        activeTenants.map(tenant =>
          app.db.insert(schema.notifications).values({
            tenantId: tenant.id,
            title,
            message,
            type: type as 'info' | 'warning' | 'reminder' | 'alert',
          }).returning().then(result => result[0])
        )
      );

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'notifications_broadcast',
        `broadcast-${Date.now()}`,
        { count: notifications.length, title, type },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { sent: notifications.length },
        'Broadcast notifications sent successfully'
      );

      return {
        success: true,
        sent: notifications.length,
        message: `Notification sent to ${notifications.length} active tenants`,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to broadcast notification');
      throw error;
    }
  });

  /**
   * POST /api/admin/notifications/reminder - Send automated reminders
   */
  fastify.post('/api/admin/notifications/reminder', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Send reminders request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { reminderType, tenantIds } = request.body as {
        reminderType: 'rent_due' | 'arrears' | 'lease_expiring';
        tenantIds?: string[];
      };

      if (!reminderType) {
        reply.status(400).send({ error: 'Missing reminder type' });
        return;
      }

      let targetTenants = [];
      let title = '';
      let message = '';

      if (reminderType === 'rent_due') {
        title = 'Rent Payment Due';
        message = 'Your rent payment is due soon. Please ensure timely payment to avoid late fees.';
      } else if (reminderType === 'arrears') {
        title = 'Outstanding Balance';
        message = 'You have outstanding rent arrears. Please settle your account immediately.';
      } else if (reminderType === 'lease_expiring') {
        title = 'Lease Expiration Notice';
        message = 'Your lease is expiring soon. Please contact management for renewal.';
      }

      // If specific tenant IDs provided, use those; otherwise target all active tenants
      if (tenantIds && tenantIds.length > 0) {
        targetTenants = await app.db.select().from(schema.tenants)
          .where(and(
            eq(schema.tenants.isActive, true),
            eq(schema.tenants.status, 'active')
          ));
      } else {
        targetTenants = await app.db.select().from(schema.tenants)
          .where(and(
            eq(schema.tenants.isActive, true),
            eq(schema.tenants.status, 'active')
          ));
      }

      const notifications = await Promise.all(
        targetTenants.map(tenant =>
          app.db.insert(schema.notifications).values({
            tenantId: tenant.id,
            title,
            message,
            type: 'reminder',
          }).returning().then(result => result[0])
        )
      );

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'reminders',
        `reminder-${reminderType}-${Date.now()}`,
        { type: reminderType, count: notifications.length },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { type: reminderType, sent: notifications.length },
        'Reminders sent successfully'
      );

      return {
        success: true,
        sent: notifications.length,
        type: reminderType,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to send reminders');
      throw error;
    }
  });
}
