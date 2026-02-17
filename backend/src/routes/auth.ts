import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

/**
 * Extract tenant ID from session
 */
function getTenantFromSession(request: FastifyRequest): { tenantId: string } | null {
  const tenantId = request.session.tenantId;
  if (!tenantId) return null;
  return { tenantId };
}

/**
 * Extract admin ID from session
 */
function getAdminFromSession(request: FastifyRequest): { adminId: string } | null {
  const adminId = request.session.adminId;
  if (!adminId) return null;
  return { adminId };
}

export function register(app: App, fastify: FastifyInstance) {
  /**
   * POST /api/auth/tenant/login - Tenant login with code and password
   */
  fastify.post('/api/auth/tenant/login', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const origin = request.headers.origin || request.headers.referer || 'unknown';
    app.logger.info({ path: request.url, origin }, 'Tenant login attempt');

    try {
      const { referenceCode, password } = request.body as {
        referenceCode: string;
        password: string;
      };

      if (!referenceCode || !password) {
        app.logger.warn({ referenceCode }, 'Tenant login: missing credentials');
        reply.status(400).send({ error: 'Reference code and password required' });
        return;
      }

      // Find tenant by reference code
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.referenceCode, referenceCode),
      });

      if (!tenant) {
        app.logger.warn({ referenceCode }, 'Tenant login failed: invalid reference code');
        reply.status(401).send({ error: 'Invalid reference code or password' });
        return;
      }

      // Verify password
      const passwordValid = await verifyPassword(password, tenant.passwordHash);
      if (!passwordValid) {
        app.logger.warn({ tenantId: tenant.id, referenceCode }, 'Tenant login failed: invalid password');
        reply.status(401).send({ error: 'Invalid reference code or password' });
        return;
      }

      // Check if tenant is active
      if (!tenant.isActive || tenant.status !== 'active') {
        app.logger.warn({ tenantId: tenant.id }, 'Tenant login failed: inactive account');
        reply.status(403).send({ error: 'Account is inactive' });
        return;
      }

      // Set session - this will automatically create and send the session cookie
      request.session.tenantId = tenant.id;
      await request.session.save();

      app.logger.info(
        { tenantId: tenant.id, referenceCode },
        'Tenant login successful - session created'
      );

      // Return response - Fastify will automatically include Set-Cookie header
      reply.code(200);
      return {
        success: true,
        tenant: {
          id: tenant.id,
          referenceCode: tenant.referenceCode,
          name: tenant.name,
          email: tenant.email,
          phoneNumber: tenant.phoneNumber,
          isActive: tenant.isActive,
        },
      };
    } catch (error) {
      app.logger.error(
        { err: error, body: request.body },
        'Tenant login error'
      );
      throw error;
    }
  });

  /**
   * GET /api/auth/tenant/me - Get current tenant data
   */
  fastify.get('/api/auth/tenant/me', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Get current tenant request');

    try {
      const sessionData = getTenantFromSession(request);
      if (!sessionData) {
        reply.status(401).send({ error: 'Not authenticated' });
        return;
      }

      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, sessionData.tenantId),
      });

      if (!tenant) {
        reply.status(401).send({ error: 'Tenant not found' });
        return;
      }

      app.logger.debug({ tenantId: tenant.id }, 'Current tenant retrieved');

      return {
        id: tenant.id,
        referenceCode: tenant.referenceCode,
        name: tenant.name,
        email: tenant.email,
        phoneNumber: tenant.phoneNumber,
        status: tenant.status,
        isActive: tenant.isActive,
      };
    } catch (error) {
      app.logger.error({ err: error }, 'Failed to get current tenant');
      throw error;
    }
  });

  /**
   * POST /api/auth/tenant/logout - Tenant logout
   */
  fastify.post('/api/auth/tenant/logout', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Tenant logout');

    try {
      const sessionData = getTenantFromSession(request);
      if (sessionData) {
        app.logger.info({ tenantId: sessionData.tenantId }, 'Tenant logged out');
      }

      await request.session.destroy();
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error }, 'Tenant logout error');
      throw error;
    }
  });

  /**
   * POST /api/auth/admin/login - Admin login with code and password
   */
  fastify.post('/api/auth/admin/login', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const origin = request.headers.origin || request.headers.referer || 'unknown';
    app.logger.info({ path: request.url, origin }, 'Admin login attempt');

    try {
      const { code, password } = request.body as {
        code: string;
        password: string;
      };

      if (!code || !password) {
        app.logger.warn({ code }, 'Admin login: missing credentials');
        reply.status(400).send({ error: 'Code and password required' });
        return;
      }

      // Find admin by code
      const admin = await app.db.query.admins.findFirst({
        where: eq(schema.admins.code, code),
      });

      if (!admin) {
        app.logger.warn({ code }, 'Admin login failed: invalid code');
        reply.status(401).send({ error: 'Invalid code or password' });
        return;
      }

      // Verify password
      const passwordValid = await verifyPassword(password, admin.passwordHash);
      if (!passwordValid) {
        app.logger.warn({ adminId: admin.id, code }, 'Admin login failed: invalid password');
        reply.status(401).send({ error: 'Invalid code or password' });
        return;
      }

      // Check if admin is active
      if (!admin.isActive) {
        app.logger.warn({ adminId: admin.id }, 'Admin login failed: inactive account');
        reply.status(403).send({ error: 'Account is inactive' });
        return;
      }

      // Update last login
      await app.db.update(schema.admins)
        .set({ lastLoginAt: new Date() })
        .where(eq(schema.admins.id, admin.id));

      // Set session - this will automatically create and send the session cookie
      request.session.adminId = admin.id;
      await request.session.save();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        admin.id,
        'create', // Use 'create' as placeholder for login action
        'admin_login',
        admin.id,
        { code, role: admin.role },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { adminId: admin.id, code, role: admin.role },
        'Admin login successful - session created'
      );

      // Return response - Fastify will automatically include Set-Cookie header
      reply.code(200);
      return {
        success: true,
        admin: {
          id: admin.id,
          code: admin.code,
          name: admin.name,
          role: admin.role,
          email: admin.email,
        },
      };
    } catch (error) {
      app.logger.error(
        { err: error, code: (request.body as any)?.code },
        'Admin login error'
      );
      throw error;
    }
  });

  /**
   * GET /api/auth/admin/me - Get current admin data
   */
  fastify.get('/api/auth/admin/me', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Get current admin request');

    try {
      const sessionData = getAdminFromSession(request);
      if (!sessionData) {
        reply.status(401).send({ error: 'Not authenticated' });
        return;
      }

      const admin = await app.db.query.admins.findFirst({
        where: eq(schema.admins.id, sessionData.adminId),
      });

      if (!admin) {
        reply.status(401).send({ error: 'Admin not found' });
        return;
      }

      app.logger.debug({ adminId: admin.id }, 'Current admin retrieved');

      return {
        id: admin.id,
        code: admin.code,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      };
    } catch (error) {
      app.logger.error({ err: error }, 'Failed to get current admin');
      throw error;
    }
  });

  /**
   * POST /api/auth/admin/logout - Admin logout
   */
  fastify.post('/api/auth/admin/logout', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Admin logout');

    try {
      const sessionData = getAdminFromSession(request);
      if (sessionData) {
        app.logger.info({ adminId: sessionData.adminId }, 'Admin logged out');
      }

      await request.session.destroy();
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error }, 'Admin logout error');
      throw error;
    }
  });
}
