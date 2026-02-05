import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';
import { hashPassword } from '../utils/password.js';

/**
 * Verify admin has super_admin role
 */
async function requireSuperAdmin(app: App, request: FastifyRequest, reply: FastifyReply) {
  const adminId = request.session.adminId;
  if (!adminId) {
    reply.status(401).send({ error: 'Not authenticated' });
    return null;
  }

  const admin = await app.db.query.admins.findFirst({
    where: eq(schema.admins.id, adminId),
  });

  if (!admin || admin.role !== 'super_admin') {
    app.logger.warn({ adminId, path: request.url }, 'Super admin access denied');
    reply.status(403).send({ error: 'Super admin access required' });
    return null;
  }

  return admin;
}

export function register(app: App, fastify: FastifyInstance) {
  /**
   * POST /api/admin/users - Create new admin (Super Admin only)
   */
  fastify.post('/api/admin/users', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create admin request');

    const superAdmin = await requireSuperAdmin(app, request, reply);
    if (!superAdmin) return;

    try {
      const { code, password, role, email, name } = request.body as {
        code: string;
        password: string;
        role: string;
        email?: string;
        name: string;
      };

      if (!code || !password || !role || !name) {
        reply.status(400).send({ error: 'Code, password, role, and name are required' });
        return;
      }

      if (!['super_admin', 'finance', 'property', 'read_only'].includes(role)) {
        reply.status(400).send({ error: 'Invalid role' });
        return;
      }

      // Check if code already exists
      const existing = await app.db.query.admins.findFirst({
        where: eq(schema.admins.code, code),
      });

      if (existing) {
        app.logger.warn({ code }, 'Admin code already exists');
        reply.status(409).send({ error: 'Admin code already exists' });
        return;
      }

      // Hash password
      const passwordHash = await hashPassword(password);

      const adminResult = await app.db.insert(schema.admins).values({
        code,
        passwordHash,
        role: role as 'super_admin' | 'finance' | 'property' | 'read_only',
        email: email || null,
        name,
      }).returning();
      const admin = adminResult[0];

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        superAdmin.id,
        'create',
        'admin',
        admin.id,
        { code, role, email, name },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { adminId: admin.id, code, role },
        'Admin created successfully'
      );

      return {
        success: true,
        admin: {
          id: admin.id,
          code: admin.code,
          name: admin.name,
          role: admin.role,
          email: admin.email,
          isActive: admin.isActive,
          createdAt: admin.createdAt,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create admin');
      throw error;
    }
  });

  /**
   * GET /api/admin/users - List all admins (Super Admin only)
   */
  fastify.get('/api/admin/users', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'List admins request');

    const superAdmin = await requireSuperAdmin(app, request, reply);
    if (!superAdmin) return;

    try {
      const admins = await app.db.select().from(schema.admins)
        .orderBy((fields) => desc(fields.createdAt));

      app.logger.info({ count: admins.length }, 'Admins listed successfully');

      return {
        admins: admins.map(admin => ({
          id: admin.id,
          code: admin.code,
          name: admin.name,
          role: admin.role,
          email: admin.email,
          isActive: admin.isActive,
          lastLoginAt: admin.lastLoginAt,
          createdAt: admin.createdAt,
        })),
      };
    } catch (error) {
      app.logger.error({ err: error }, 'Failed to list admins');
      throw error;
    }
  });

  /**
   * PUT /api/admin/users/:id - Update admin (Super Admin only)
   */
  fastify.put('/api/admin/users/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, adminId: id, body: request.body }, 'Update admin request');

    const superAdmin = await requireSuperAdmin(app, request, reply);
    if (!superAdmin) return;

    try {
      const { role, email, name, isActive, password } = request.body as {
        role?: string;
        email?: string;
        name?: string;
        isActive?: boolean;
        password?: string;
      };

      const updateData: Record<string, any> = {};
      if (role !== undefined) {
        if (!['super_admin', 'finance', 'property', 'read_only'].includes(role)) {
          reply.status(400).send({ error: 'Invalid role' });
          return;
        }
        updateData.role = role;
      }
      if (email !== undefined) updateData.email = email || null;
      if (name !== undefined) updateData.name = name;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (password !== undefined) {
        updateData.passwordHash = await hashPassword(password);
      }
      updateData.updatedAt = new Date();

      if (Object.keys(updateData).length === 1) {
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const updatedResult = await app.db.update(schema.admins)
        .set(updateData)
        .where(eq(schema.admins.id, id))
        .returning();
      const updated = updatedResult[0];

      if (!updated) {
        reply.status(404).send({ error: 'Admin not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        superAdmin.id,
        'update',
        'admin',
        id,
        { ...updateData, passwordUpdated: password ? true : false },
        ipAddress,
        userAgent
      );

      app.logger.info({ adminId: id }, 'Admin updated successfully');

      return {
        success: true,
        admin: {
          id: updated.id,
          code: updated.code,
          name: updated.name,
          role: updated.role,
          email: updated.email,
          isActive: updated.isActive,
          updatedAt: updated.updatedAt,
        },
      };
    } catch (error) {
      app.logger.error({ err: error, adminId: id }, 'Failed to update admin');
      throw error;
    }
  });

  /**
   * DELETE /api/admin/users/:id - Deactivate admin (Super Admin only)
   */
  fastify.delete('/api/admin/users/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, adminId: id }, 'Delete admin request');

    const superAdmin = await requireSuperAdmin(app, request, reply);
    if (!superAdmin) return;

    try {
      // Prevent deleting the last super admin
      const superAdmins = await app.db.select().from(schema.admins)
        .where(and(
          eq(schema.admins.role, 'super_admin'),
          eq(schema.admins.isActive, true)
        ));

      if (superAdmins.length === 1 && superAdmins[0].id === id) {
        app.logger.warn({ adminId: id }, 'Cannot delete the last super admin');
        reply.status(409).send({ error: 'Cannot delete the last super admin' });
        return;
      }

      const deletedResult = await app.db.update(schema.admins)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.admins.id, id))
        .returning();
      const updated = deletedResult[0];

      if (!updated) {
        reply.status(404).send({ error: 'Admin not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        superAdmin.id,
        'delete',
        'admin',
        id,
        { deactivated: true },
        ipAddress,
        userAgent
      );

      app.logger.info({ adminId: id }, 'Admin deactivated successfully');

      return { success: true, message: 'Admin deactivated' };
    } catch (error) {
      app.logger.error({ err: error, adminId: id }, 'Failed to delete admin');
      throw error;
    }
  });
}
