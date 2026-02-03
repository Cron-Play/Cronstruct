import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc, asc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { randomBytes } from 'crypto';

/**
 * Middleware to require admin authentication via Better Auth
 */
async function requireAdminAuth(app: App, request: FastifyRequest, reply: FastifyReply) {
  const requireAuth = app.requireAuth();
  const session = await requireAuth(request, reply);

  if (!session) {
    app.logger.warn({ path: request.url }, 'Admin authentication failed');
    return null;
  }

  // TODO: Extend this with proper role-based access control
  // For now, any authenticated user via Better Auth is considered admin
  // In production, you should:
  // 1. Add a roles table linked to Better Auth users
  // 2. Check if user has 'admin' role
  // 3. Return null and 403 if not admin

  app.logger.debug({ userId: session.user.id, email: session.user.email }, 'Admin auth verified');
  return session;
}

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

      const [tenant] = await app.db.insert(schema.tenants).values({
        email,
        name,
        phoneNumber: phoneNumber || null,
        propertyUnit: propertyUnit || null,
        referenceCode,
        isActive: true,
      }).returning();

      app.logger.info(
        {
          tenantId: tenant.id,
          email: tenant.email,
          referenceCode: tenant.referenceCode,
        },
        'Tenant created successfully'
      );

      return {
        id: tenant.id,
        email: tenant.email,
        name: tenant.name,
        referenceCode: tenant.referenceCode,
        phoneNumber: tenant.phoneNumber,
        propertyUnit: tenant.propertyUnit,
        isActive: tenant.isActive,
        createdAt: tenant.createdAt,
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

      const [updated] = await app.db.update(schema.tenants)
        .set(updateData)
        .where(eq(schema.tenants.id, id))
        .returning();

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
      const [updated] = await app.db.update(schema.tenants)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.tenants.id, id))
        .returning();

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

  /**
   * POST /api/admin/leases
   * Create a lease for a tenant
   */
  fastify.post('/api/admin/leases', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create lease request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { tenantId, propertyAddress, startDate, endDate, monthlyRent, status, pdfUrl } = request.body as {
        tenantId: string;
        propertyAddress: string;
        startDate: string;
        endDate: string;
        monthlyRent: number;
        status?: string;
        pdfUrl?: string;
      };

      // Validate required fields
      if (!tenantId || !propertyAddress || !startDate || !endDate || !monthlyRent) {
        app.logger.warn({ body: request.body }, 'Missing required fields for lease creation');
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify tenant exists
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, tenantId),
      });

      if (!tenant) {
        app.logger.warn({ tenantId }, 'Tenant not found for lease creation');
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      const [lease] = await app.db.insert(schema.leases).values({
        tenantId,
        propertyAddress,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        monthlyRent: monthlyRent.toString(),
        status: (status as 'active' | 'expired' | 'terminated') || 'active',
        pdfUrl: pdfUrl || null,
      }).returning();

      app.logger.info(
        {
          leaseId: lease.id,
          tenantId: lease.tenantId,
          status: lease.status,
        },
        'Lease created successfully'
      );

      return {
        id: lease.id,
        tenantId: lease.tenantId,
        propertyAddress: lease.propertyAddress,
        startDate: lease.startDate,
        endDate: lease.endDate,
        monthlyRent: parseFloat(lease.monthlyRent),
        status: lease.status,
        pdfUrl: lease.pdfUrl,
        createdAt: lease.createdAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, body: request.body },
        'Failed to create lease'
      );
      throw error;
    }
  });

  /**
   * POST /api/admin/invoices
   * Create an invoice for a tenant
   */
  fastify.post('/api/admin/invoices', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create invoice request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { tenantId, invoiceNumber, amount, dueDate, description, status, pdfUrl } = request.body as {
        tenantId: string;
        invoiceNumber: string;
        amount: number;
        dueDate: string;
        description?: string;
        status?: string;
        pdfUrl?: string;
      };

      // Validate required fields
      if (!tenantId || !invoiceNumber || !amount || !dueDate) {
        app.logger.warn({ body: request.body }, 'Missing required fields for invoice creation');
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify tenant exists
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, tenantId),
      });

      if (!tenant) {
        app.logger.warn({ tenantId }, 'Tenant not found for invoice creation');
        reply.status(404).send({ error: 'Tenant not found' });
        return;
      }

      const [invoice] = await app.db.insert(schema.invoices).values({
        tenantId,
        invoiceNumber,
        amount: amount.toString(),
        dueDate: new Date(dueDate),
        description: description || null,
        status: (status as 'paid' | 'outstanding' | 'overdue') || 'outstanding',
        pdfUrl: pdfUrl || null,
      }).returning();

      app.logger.info(
        {
          invoiceId: invoice.id,
          tenantId: invoice.tenantId,
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
        },
        'Invoice created successfully'
      );

      return {
        id: invoice.id,
        tenantId: invoice.tenantId,
        invoiceNumber: invoice.invoiceNumber,
        amount: parseFloat(invoice.amount),
        dueDate: invoice.dueDate,
        status: invoice.status,
        description: invoice.description,
        pdfUrl: invoice.pdfUrl,
        createdAt: invoice.createdAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, body: request.body },
        'Failed to create invoice'
      );
      throw error;
    }
  });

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

      const [updated] = await app.db.update(schema.proofOfResidence)
        .set({
          status,
          rejectionReason: status === 'rejected' ? rejectionReason : null,
          reviewedAt: new Date(),
        })
        .where(eq(schema.proofOfResidence.id, id))
        .returning();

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
