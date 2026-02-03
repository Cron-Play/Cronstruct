import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc, gte, lte } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/admin/invoices - List all invoices
   */
  fastify.get('/api/admin/invoices', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, query: request.query }, 'List invoices request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const statusFilter = ((request.query as Record<string, unknown>).status as string) || undefined;
      const tenantIdFilter = ((request.query as Record<string, unknown>).tenantId as string) || undefined;
      const fromDate = ((request.query as Record<string, unknown>).fromDate as string) || undefined;
      const toDate = ((request.query as Record<string, unknown>).toDate as string) || undefined;

      let conditions = undefined;

      if (statusFilter) {
        conditions = eq(schema.invoices.status, statusFilter as 'paid' | 'outstanding' | 'overdue');
      }
      if (tenantIdFilter) {
        conditions = conditions
          ? and(conditions, eq(schema.invoices.tenantId, tenantIdFilter))
          : eq(schema.invoices.tenantId, tenantIdFilter);
      }
      if (fromDate) {
        conditions = conditions
          ? and(conditions, gte(schema.invoices.createdAt, new Date(fromDate)))
          : gte(schema.invoices.createdAt, new Date(fromDate));
      }
      if (toDate) {
        conditions = conditions
          ? and(conditions, lte(schema.invoices.createdAt, new Date(toDate)))
          : lte(schema.invoices.createdAt, new Date(toDate));
      }

      const invoicesQuery = app.db.select().from(schema.invoices);
      const invoices = await (conditions ? invoicesQuery.where(conditions) : invoicesQuery)
        .orderBy(desc(schema.invoices.createdAt));

      const invoicesWithDetails = await Promise.all(
        invoices.map(async (invoice) => {
          const tenant = await app.db.query.tenants.findFirst({
            where: eq(schema.tenants.id, invoice.tenantId),
          });

          return {
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            tenantName: tenant?.name,
            amount: parseFloat(invoice.amount),
            dueDate: invoice.dueDate,
            status: invoice.status,
            type: invoice.type,
            createdAt: invoice.createdAt,
          };
        })
      );

      app.logger.info({ count: invoices.length }, 'Invoices listed successfully');
      return { invoices: invoicesWithDetails };
    } catch (error) {
      app.logger.error({ err: error, query: request.query }, 'Failed to list invoices');
      throw error;
    }
  });

  /**
   * POST /api/admin/invoices - Create new invoice
   */
  fastify.post('/api/admin/invoices', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create invoice request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const {
        tenantId,
        amount,
        dueDate,
        type,
        description,
        items,
      } = request.body as {
        tenantId: string;
        amount: number;
        dueDate: string;
        type?: string;
        description?: string;
        items?: Array<{ description: string; amount: number }>;
      };

      if (!tenantId || !amount || !dueDate) {
        reply.status(400).send({ error: 'Missing required fields' });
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

      // Generate invoice number
      const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      const [invoice] = await app.db.insert(schema.invoices).values({
        tenantId,
        invoiceNumber,
        amount: amount.toString(),
        dueDate: new Date(dueDate),
        type: (type as 'rent' | 'utility' | 'penalty' | 'damage' | 'other') || 'rent',
        description: description || null,
        items: items || null,
        status: 'outstanding',
      }).returning();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'invoice',
        invoice.id,
        { tenantId, amount, type },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { invoiceId: invoice.id, tenantId, invoiceNumber },
        'Invoice created successfully'
      );

      return {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        tenantId: invoice.tenantId,
        amount: parseFloat(invoice.amount),
        dueDate: invoice.dueDate,
        status: invoice.status,
        type: invoice.type,
        description: invoice.description,
        items: invoice.items,
        createdAt: invoice.createdAt,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create invoice');
      throw error;
    }
  });

  /**
   * POST /api/admin/invoices/bulk-rent - Generate monthly rent invoices
   */
  fastify.post('/api/admin/invoices/bulk-rent', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Bulk rent invoice request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { month, year, dueDate } = request.body as {
        month: number;
        year: number;
        dueDate: string;
      };

      if (!month || !year || !dueDate) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Get all active tenants with leases
      const activeLeases = await app.db.select().from(schema.leases)
        .where(eq(schema.leases.status, 'active'));

      const invoices = [];

      for (const lease of activeLeases) {
        const invoiceNumber = `INV-RENT-${year}${String(month).padStart(2, '0')}-${lease.tenantId.substring(0, 8).toUpperCase()}`;

        const [invoice] = await app.db.insert(schema.invoices).values({
          tenantId: lease.tenantId,
          invoiceNumber,
          amount: lease.monthlyRent,
          dueDate: new Date(dueDate),
          type: 'rent',
          status: 'outstanding',
          description: `Rent for ${year}-${String(month).padStart(2, '0')}`,
        }).returning();

        invoices.push(invoice);
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'invoices_bulk',
        `bulk-${month}-${year}`,
        { count: invoices.length, month, year },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { created: invoices.length, month, year },
        'Bulk rent invoices created successfully'
      );

      return {
        success: true,
        created: invoices.length,
        invoices: invoices.map(inv => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          amount: parseFloat(inv.amount),
          dueDate: inv.dueDate,
        })),
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create bulk rent invoices');
      throw error;
    }
  });

  /**
   * PUT /api/admin/invoices/:id - Update invoice
   */
  fastify.put('/api/admin/invoices/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, invoiceId: id, body: request.body }, 'Update invoice request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const {
        amount,
        dueDate,
        status,
        description,
        items,
      } = request.body as {
        amount?: number;
        dueDate?: string;
        status?: string;
        description?: string;
        items?: Array<{ description: string; amount: number }>;
      };

      const updateData: Record<string, any> = {};
      if (amount !== undefined) updateData.amount = amount.toString();
      if (dueDate !== undefined) updateData.dueDate = new Date(dueDate);
      if (status !== undefined) updateData.status = status;
      if (description !== undefined) updateData.description = description;
      if (items !== undefined) updateData.items = items;

      if (Object.keys(updateData).length === 0) {
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const [updated] = await app.db.update(schema.invoices)
        .set(updateData)
        .where(eq(schema.invoices.id, id))
        .returning();

      if (!updated) {
        reply.status(404).send({ error: 'Invoice not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'invoice',
        id,
        updateData,
        ipAddress,
        userAgent
      );

      app.logger.info({ invoiceId: id }, 'Invoice updated successfully');

      return {
        id: updated.id,
        invoiceNumber: updated.invoiceNumber,
        amount: parseFloat(updated.amount),
        dueDate: updated.dueDate,
        status: updated.status,
        description: updated.description,
        items: updated.items,
      };
    } catch (error) {
      app.logger.error({ err: error, invoiceId: id }, 'Failed to update invoice');
      throw error;
    }
  });

  /**
   * POST /api/admin/invoices/:id/apply-late-fee - Apply late fee
   */
  fastify.post('/api/admin/invoices/:id/apply-late-fee', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, invoiceId: id, body: request.body }, 'Apply late fee request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { lateFeeAmount } = request.body as { lateFeeAmount: number };

      if (!lateFeeAmount || lateFeeAmount <= 0) {
        reply.status(400).send({ error: 'Invalid late fee amount' });
        return;
      }

      const [updated] = await app.db.update(schema.invoices)
        .set({
          lateFeesApplied: true,
          lateFeeAmount: lateFeeAmount.toString(),
        })
        .where(eq(schema.invoices.id, id))
        .returning();

      if (!updated) {
        reply.status(404).send({ error: 'Invoice not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'invoice',
        id,
        { lateFeeAmount },
        ipAddress,
        userAgent
      );

      app.logger.info({ invoiceId: id, lateFeeAmount }, 'Late fee applied successfully');

      return {
        success: true,
        invoiceId: id,
        lateFeeAmount,
      };
    } catch (error) {
      app.logger.error({ err: error, invoiceId: id }, 'Failed to apply late fee');
      throw error;
    }
  });

  /**
   * DELETE /api/admin/invoices/:id - Delete invoice
   */
  fastify.delete('/api/admin/invoices/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, invoiceId: id }, 'Delete invoice request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const invoice = await app.db.query.invoices.findFirst({
        where: eq(schema.invoices.id, id),
      });

      if (!invoice) {
        reply.status(404).send({ error: 'Invoice not found' });
        return;
      }

      // Only allow deletion of unpaid invoices
      if (invoice.status === 'paid') {
        reply.status(409).send({ error: 'Cannot delete paid invoices' });
        return;
      }

      const [deleted] = await app.db.delete(schema.invoices)
        .where(eq(schema.invoices.id, id))
        .returning();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(app, session.user.id, 'delete', 'invoice', id, {}, ipAddress, userAgent);

      app.logger.info({ invoiceId: id }, 'Invoice deleted successfully');
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error, invoiceId: id }, 'Failed to delete invoice');
      throw error;
    }
  });
}
