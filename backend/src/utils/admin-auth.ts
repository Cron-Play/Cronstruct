import type { FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';

/**
 * Admin authentication middleware
 * Verifies user has an active admin session
 */
export async function requireAdminAuth(app: App, request: FastifyRequest, reply: FastifyReply) {
  const adminId = request.session.adminId;

  if (!adminId) {
    app.logger.warn({ path: request.url }, 'Admin authentication failed: no session');
    reply.status(401).send({ error: 'Not authenticated' });
    return null;
  }

  // Fetch admin from database to verify they still exist and are active
  const admin = await app.db.query.admins.findFirst({
    where: eq(schema.admins.id, adminId),
  });

  if (!admin || !admin.isActive) {
    app.logger.warn({ adminId, path: request.url }, 'Admin authentication failed: admin not found or inactive');
    reply.status(401).send({ error: 'Not authenticated' });
    return null;
  }

  app.logger.debug({ adminId: admin.id, code: admin.code, role: admin.role }, 'Admin auth verified');
  return admin;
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
 * Check if admin has super_admin role (bypasses all permission checks)
 */
export function isSuperAdmin(admin: any): boolean {
  return admin?.role === 'super_admin';
}

/**
 * Check if admin has required role(s)
 * Super admin always passes this check
 */
export function hasRole(admin: any, requiredRoles: string | string[]): boolean {
  if (isSuperAdmin(admin)) {
    return true; // Super admin has all roles
  }

  const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  return admin?.role ? roles.includes(admin.role) : false;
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
