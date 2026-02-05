import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc, asc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { randomBytes } from 'crypto';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';
import { hashPassword } from '../utils/password.js';
import { generateSecurePassword } from '../utils/generate-password.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * POST /api/admin/tenants
   * Create a new tenant with a reference code
   */
  fastify.post('/api/admin/tenants', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create tenant request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { email, name, phoneNumber, propertyUnit } = request.body as {
        email: string;
        name: string;
        phoneNumber?: string;
        propertyUnit?: string;
      };

      // Validate required fields
      if (!email || !name) {
        app.logger.warn({ body: request.body }, 'Missing required fields for tenant creation');
        reply.status(400).send({ error: 'Email and name are required' });
        return;
      }

      // Generate unique reference code
      const referenceCode = generateReferenceCode();

      // Generate secure password
      const plainPassword = generateSecurePassword(10);
      const passwordHash = await hashPassword(plainPassword);

      const tenantResult = await app.db.insert(schema.tenants).values({
        email,
        name,
        phoneNumber: phoneNumber || null,
        propertyUnit: propertyUnit || null,
        referenceCode,
        passwordHash,
        isActive: true,
        status: 'active',
      }).returning();
      const tenant = tenantResult[0];

      app.logger.info(
        {
          tenantId: tenant.id,
          email: tenant.email,
          referenceCode: tenant.referenceCode,
        },
        'Tenant created successfully'
      );

      return {
        success: true,
        tenant: {
          id: tenant.id,
          email: tenant.email,
          name: tenant.name,
          referenceCode: tenant.referenceCode,
          phoneNumber: tenant.phoneNumber,
          propertyUnit: tenant.propertyUnit,
          isActive: tenant.isActive,
          createdAt: tenant.createdAt,
        },
        credentials: {
          referenceCode: tenant.referenceCode,
          password: plainPassword,
        },
      };
    } catch (error) {
      app.logger.error(
        { err: error, body: request.body },
        'Failed to create tenant'
      );
      throw error;
    }
  });

  /**
   * GET /api/admin/tenants
   * List all tenants with pagination
   */
  fastify.get('/api/admin/tenants', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, query: request.query }, 'List tenants request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const limit = Math.min(parseInt(((request.query as Record<string, unknown>).limit as string) || '50'), 100);
      const offset = parseInt(((request.query as Record<string, unknown>).offset as string) || '0');

      const tenants = await app.db.select().from(schema.tenants)
        .orderBy(desc(schema.tenants.createdAt))
        .limit(limit)
        .offset(offset);

      app.logger.info(
        { count: tenants.length, limit, offset },
        'Tenants listed successfully'
      );

      return {
        tenants: tenants.map(t => ({
          id: t.id,
          email: t.email,
          name: t.name,
          referenceCode: t.referenceCode,
          phoneNumber: t.phoneNumber,
          propertyUnit: t.propertyUnit,
          isActive: t.isActive,
          createdAt: t.createdAt,
        })),
        count: tenants.length,
        limit,
        offset,
      };
    } catch (error) {
      app.logger.error(
        { err: error, query: request.query },
        'Failed to list tenants'
      );
      throw error;
    }
  });

  /**
   * GET /api/admin/tenants/:id
   * Get tenant details
   */
  fastify.get('/api/admin/tenants/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, tenantId: id }, 'Get tenant detail request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, id),
      });

      if (!tenant) {
        app.logger.warn({ tenantId: id }, 'Tenant not found');
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      app.logger.info({ tenantId: id }, 'Tenant detail retrieved successfully');

      return {
        id: tenant.id,
        email: tenant.email,
        name: tenant.name,
        referenceCode: tenant.referenceCode,
        phoneNumber: tenant.phoneNumber,
        propertyUnit: tenant.propertyUnit,
        isActive: tenant.isActive,
        createdAt: tenant.createdAt,
        updatedAt: tenant.updatedAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: id },
        'Failed to retrieve tenant detail'
      );
      throw error;
    }
  });

  /**
   * PATCH /api/admin/tenants/:id
   * Update tenant information
   */
  fastify.patch('/api/admin/tenants/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info(
      { path: request.url, tenantId: id, body: request.body },
      'Update tenant request'
    );

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { email, name, phoneNumber, propertyUnit, isActive } = request.body as {
        email?: string;
        name?: string;
        phoneNumber?: string;
        propertyUnit?: string;
        isActive?: boolean;
      };

      // Build update object with only provided fields
      const updateData: Record<string, any> = {};
      if (email !== undefined) updateData.email = email;
      if (name !== undefined) updateData.name = name;
      if (phoneNumber !== undefined) updateData.phoneNumber = phoneNumber;
      if (propertyUnit !== undefined) updateData.propertyUnit = propertyUnit;
      if (isActive !== undefined) updateData.isActive = isActive;
      updateData.updatedAt = new Date();

      if (Object.keys(updateData).length === 1) {
        // Only updatedAt, no actual updates
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const updatedResult = await app.db.update(schema.tenants)
        .set(updateData)
        .where(eq(schema.tenants.id, id))
        .returning();
      const updated = updatedResult[0];

      if (!updated) {
        app.logger.warn({ tenantId: id }, 'Tenant not found for update');
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      app.logger.info(
        { tenantId: id, updates: Object.keys(updateData).filter(k => k !== 'updatedAt') },
        'Tenant updated successfully'
      );

      return {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        referenceCode: updated.referenceCode,
        phoneNumber: updated.phoneNumber,
        propertyUnit: updated.propertyUnit,
        isActive: updated.isActive,
        updatedAt: updated.updatedAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: id, body: request.body },
        'Failed to update tenant'
      );
      throw error;
    }
  });

  /**
   * POST /api/admin/tenants/:id/deactivate
   * Deactivate tenant account
   */
  fastify.post('/api/admin/tenants/:id/deactivate', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, tenantId: id }, 'Deactivate tenant request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const updatedResult = await app.db.update(schema.tenants)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.tenants.id, id))
        .returning();
      const updated = updatedResult[0];

      if (!updated) {
        app.logger.warn({ tenantId: id }, 'Tenant not found for deactivation');
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      app.logger.info({ tenantId: id }, 'Tenant deactivated successfully');

      return { message: 'Tenant deactivated', tenantId: id };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: id },
        'Failed to deactivate tenant'
      );
      throw error;
    }
  });

  // Note: Lease and invoice management endpoints are handled in dedicated routes:
  // - /src/routes/admin-leases.ts for lease operations
  // - /src/routes/admin-invoices.ts for invoice operations

  /**
   * PATCH /api/admin/proof-of-residence/:id
   * Review and approve/reject proof of residence
   */
  fastify.patch('/api/admin/proof-of-residence/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info(
      { path: request.url, proofId: id, body: request.body },
      'Review proof of residence request'
    );

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { status, rejectionReason } = request.body as {
        status: 'approved' | 'rejected';
        rejectionReason?: string;
      };

      if (!status || !['approved', 'rejected'].includes(status)) {
        app.logger.warn({ proofId: id, status }, 'Invalid status for proof review');
        reply.status(400).send({ error: 'Status must be "approved" or "rejected"' });
        return;
      }

      if (status === 'rejected' && !rejectionReason) {
        app.logger.warn({ proofId: id }, 'Rejection reason required when rejecting');
        reply.status(400).send({ error: 'Rejection reason is required when rejecting' });
        return;
      }

      const updatedResult = await app.db.update(schema.proofOfResidence)
        .set({
          status,
          rejectionReason: status === 'rejected' ? rejectionReason : null,
          reviewedAt: new Date(),
        })
        .where(eq(schema.proofOfResidence.id, id))
        .returning();
      const updated = updatedResult[0];

      if (!updated) {
        app.logger.warn({ proofId: id }, 'Proof of residence not found');
        reply.status(404).send({ error: 'Proof of residence not found' });
        return;
      }

      app.logger.info(
        {
          proofId: id,
          tenantId: updated.tenantId,
          status: updated.status,
        },
        'Proof of residence reviewed successfully'
      );

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        status: updated.status,
        rejectionReason: updated.rejectionReason,
        reviewedAt: updated.reviewedAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, proofId: id, body: request.body },
        'Failed to review proof of residence'
      );
      throw error;
    }
  });

  /**
   * GET /api/admin/proof-of-residence
   * List pending proof of residence documents
   */
  fastify.get('/api/admin/proof-of-residence', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info(
      { path: request.url, query: request.query },
      'List proof of residence documents request'
    );

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const statusFilter = ((request.query as Record<string, unknown>).status as string) || 'pending';
      const limit = Math.min(parseInt(((request.query as Record<string, unknown>).limit as string) || '50'), 100);
      const offset = parseInt(((request.query as Record<string, unknown>).offset as string) || '0');

      let conditions: any = undefined;

      if (statusFilter && ['pending', 'approved', 'rejected'].includes(statusFilter)) {
        conditions = eq(schema.proofOfResidence.status, statusFilter as 'pending' | 'approved' | 'rejected');
      }

      const documentsQuery = app.db.select().from(schema.proofOfResidence);
      const documents = await (conditions
        ? documentsQuery.where(conditions)
        : documentsQuery
      ).orderBy(asc(schema.proofOfResidence.uploadedAt))
        .limit(limit)
        .offset(offset);

      app.logger.info(
        { count: documents.length, status: statusFilter, limit, offset },
        'Proof of residence documents listed successfully'
      );

      return {
        documents,
        count: documents.length,
        status: statusFilter,
        limit,
        offset,
      };
    } catch (error) {
      app.logger.error(
        { err: error, query: request.query },
        'Failed to list proof of residence documents'
      );
      throw error;
    }
  });
}

/**
 * Generate a unique reference code for tenants
 * Format: CRON-XXXXX-XXXXX (e.g., CRON-A1B2C-D3E4F)
 */
function generateReferenceCode(): string {
  const prefix = 'CRON';
  const segment1 = randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  const segment2 = randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `${prefix}-${segment1}-${segment2}`;
}
