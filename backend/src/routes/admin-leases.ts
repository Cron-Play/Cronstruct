import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/admin/leases - List all leases
   */
  fastify.get('/api/admin/leases', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, query: request.query }, 'List leases request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const statusFilter = ((request.query as Record<string, unknown>).status as string) || undefined;
      const propertyIdFilter = ((request.query as Record<string, unknown>).propertyId as string) || undefined;

      let conditions = undefined;
      if (statusFilter) {
        conditions = eq(schema.leases.status, statusFilter as 'active' | 'expired' | 'terminated');
      }
      if (propertyIdFilter) {
        conditions = conditions
          ? and(conditions, eq(schema.leases.propertyId, propertyIdFilter))
          : eq(schema.leases.propertyId, propertyIdFilter);
      }

      const leasesQuery = app.db.select().from(schema.leases);
      const leases = await (conditions ? leasesQuery.where(conditions) : leasesQuery)
        .orderBy(desc(schema.leases.createdAt));

      const leasesWithDetails = await Promise.all(
        leases.map(async (lease) => {
          const tenant = await app.db.query.tenants.findFirst({
            where: eq(schema.tenants.id, lease.tenantId),
          });
          const property = await app.db.query.properties.findFirst({
            where: eq(schema.properties.id, lease.propertyId),
          });

          return {
            id: lease.id,
            tenantName: tenant?.name,
            propertyAddress: lease.propertyAddress,
            unitNumber: lease.propertyAddress,
            startDate: lease.startDate,
            endDate: lease.endDate,
            monthlyRent: parseFloat(lease.monthlyRent),
            status: lease.status,
            escalationRate: lease.escalationRate ? parseFloat(lease.escalationRate) : null,
            escalationFrequency: lease.escalationFrequency,
          };
        })
      );

      app.logger.info({ count: leases.length }, 'Leases listed successfully');
      return { leases: leasesWithDetails };
    } catch (error) {
      app.logger.error({ err: error, query: request.query }, 'Failed to list leases');
      throw error;
    }
  });

  /**
   * POST /api/admin/leases - Create new lease
   */
  fastify.post('/api/admin/leases', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create lease request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const {
        tenantId,
        propertyId,
        unitId,
        startDate,
        endDate,
        monthlyRent,
        escalationRate,
        escalationFrequency,
        pdfUrl,
      } = request.body as {
        tenantId: string;
        propertyId: string;
        unitId?: string;
        startDate: string;
        endDate: string;
        monthlyRent: number;
        escalationRate?: number;
        escalationFrequency?: string;
        pdfUrl?: string;
      };

      if (!tenantId || !propertyId || !startDate || !endDate || !monthlyRent) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify tenant and property exist
      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, tenantId),
      });
      const property = await app.db.query.properties.findFirst({
        where: eq(schema.properties.id, propertyId),
      });

      if (!tenant || !property) {
        reply.status(404).send({ error: 'Tenant or property not found' });
        return;
      }

      const [lease] = await app.db.insert(schema.leases).values({
        tenantId,
        propertyId,
        unitId: unitId || null,
        propertyAddress: property.address,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        monthlyRent: monthlyRent.toString(),
        escalationRate: escalationRate ? escalationRate.toString() : null,
        escalationFrequency: (escalationFrequency as 'monthly' | 'quarterly' | 'annually') || null,
        status: 'active',
        pdfUrl: pdfUrl || null,
      }).returning();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'lease',
        lease.id,
        { tenantId, propertyId, monthlyRent },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { leaseId: lease.id, tenantId, propertyId },
        'Lease created successfully'
      );

      return {
        id: lease.id,
        tenantId: lease.tenantId,
        propertyId: lease.propertyId,
        unitId: lease.unitId,
        propertyAddress: lease.propertyAddress,
        startDate: lease.startDate,
        endDate: lease.endDate,
        monthlyRent: parseFloat(lease.monthlyRent),
        escalationRate: lease.escalationRate ? parseFloat(lease.escalationRate) : null,
        escalationFrequency: lease.escalationFrequency,
        status: lease.status,
        pdfUrl: lease.pdfUrl,
        createdAt: lease.createdAt,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create lease');
      throw error;
    }
  });

  /**
   * PUT /api/admin/leases/:id - Update lease
   */
  fastify.put('/api/admin/leases/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, leaseId: id, body: request.body }, 'Update lease request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const {
        startDate,
        endDate,
        monthlyRent,
        escalationRate,
        escalationFrequency,
        status,
        pdfUrl,
      } = request.body as {
        startDate?: string;
        endDate?: string;
        monthlyRent?: number;
        escalationRate?: number;
        escalationFrequency?: string;
        status?: string;
        pdfUrl?: string;
      };

      const updateData: Record<string, any> = {};
      if (startDate !== undefined) updateData.startDate = new Date(startDate);
      if (endDate !== undefined) updateData.endDate = new Date(endDate);
      if (monthlyRent !== undefined) updateData.monthlyRent = monthlyRent.toString();
      if (escalationRate !== undefined) updateData.escalationRate = escalationRate.toString();
      if (escalationFrequency !== undefined) updateData.escalationFrequency = escalationFrequency;
      if (status !== undefined) updateData.status = status;
      if (pdfUrl !== undefined) updateData.pdfUrl = pdfUrl;
      updateData.updatedAt = new Date();

      if (Object.keys(updateData).length === 1) {
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const [updated] = await app.db.update(schema.leases)
        .set(updateData)
        .where(eq(schema.leases.id, id))
        .returning();

      if (!updated) {
        reply.status(404).send({ error: 'Lease not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'lease',
        id,
        updateData,
        ipAddress,
        userAgent
      );

      app.logger.info({ leaseId: id }, 'Lease updated successfully');

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        propertyId: updated.propertyId,
        unitId: updated.unitId,
        propertyAddress: updated.propertyAddress,
        startDate: updated.startDate,
        endDate: updated.endDate,
        monthlyRent: parseFloat(updated.monthlyRent),
        escalationRate: updated.escalationRate ? parseFloat(updated.escalationRate) : null,
        escalationFrequency: updated.escalationFrequency,
        status: updated.status,
        pdfUrl: updated.pdfUrl,
        updatedAt: updated.updatedAt,
      };
    } catch (error) {
      app.logger.error({ err: error, leaseId: id }, 'Failed to update lease');
      throw error;
    }
  });

  /**
   * DELETE /api/admin/leases/:id - Delete lease
   */
  fastify.delete('/api/admin/leases/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, leaseId: id }, 'Delete lease request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const [deleted] = await app.db.delete(schema.leases)
        .where(eq(schema.leases.id, id))
        .returning();

      if (!deleted) {
        reply.status(404).send({ error: 'Lease not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(app, session.user.id, 'delete', 'lease', id, {}, ipAddress, userAgent);

      app.logger.info({ leaseId: id }, 'Lease deleted successfully');
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error, leaseId: id }, 'Failed to delete lease');
      throw error;
    }
  });
}
