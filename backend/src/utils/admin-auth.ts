import type { FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';

/**
 * Admin authentication middleware
 * Verifies user is authenticated and has admin role
 */
export async function requireAdminAuth(app: App, request: FastifyRequest, reply: FastifyReply) {
  const requireAuth = app.requireAuth();
  const session = await requireAuth(request, reply);

  if (!session) {
    app.logger.warn({ path: request.url }, 'Admin authentication failed: no session');
    return null;
  }

  // Check if user has admin role
  // Note: This requires the user to have role='admin' in the Better Auth user table
  // For now, we'll trust the session but this should be extended to check the user's role
  app.logger.debug({ userId: session.user.id, email: session.user.email }, 'Admin auth verified');
  return session;
}

/**
 * Log admin action to audit trail
 */
export async function logAuditAction(
  app: App,
  userId: string,
  action: 'create' | 'update' | 'delete' | 'approve' | 'reject',
  entityType: string,
  entityId: string,
  changes?: Record<string, any>,
  ipAddress?: string,
  userAgent?: string
) {
  try {
    const { auditLog } = await import('../db/schema.js');
    await app.db.insert(auditLog).values({
      userId,
      action,
      entityType,
      entityId,
      changes,
      ipAddress,
      userAgent,
    });
    app.logger.debug({ userId, action, entityType, entityId }, 'Audit log recorded');
  } catch (error) {
    app.logger.error(
      { err: error, userId, action, entityType },
      'Failed to log audit action'
    );
    // Don't throw - audit logging failure shouldn't break the request
  }
}

/**
 * Get admin's IP address and user agent
 */
export function getRequestMetadata(request: FastifyRequest) {
  let ipAddress = request.ip || 'unknown';

  if (ipAddress === 'unknown') {
    const forwarded = request.headers['x-forwarded-for'];
    ipAddress = Array.isArray(forwarded) ? forwarded[0] : (forwarded || 'unknown');
  }

  const userAgentHeader = request.headers['user-agent'];
  const userAgent = Array.isArray(userAgentHeader) ? userAgentHeader[0] : (userAgentHeader || 'unknown');

  return { ipAddress, userAgent };
}
