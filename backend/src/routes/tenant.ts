import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, gte, isNull, desc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireTenantAuth, verifyTenantOwnership } from '../utils/tenant-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/tenant/dashboard
   * Returns tenant dashboard data including lease, invoices, and proof of residence status
   */
  fastify.get('/api/tenant/dashboard', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Tenant dashboard request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      // Get current active lease
      const lease = await app.db.query.leases.findFirst({
        where: and(
          eq(schema.leases.tenantId, tenant.id),
          eq(schema.leases.status, 'active')
        ),
      });

      // Get outstanding invoices
      const outstandingInvoices = await app.db.select().from(schema.invoices).where(
        and(
          eq(schema.invoices.tenantId, tenant.id),
          eq(schema.invoices.status, 'outstanding')
        )
      );

      // Calculate total outstanding balance
      const outstandingBalance = outstandingInvoices.reduce((sum, inv) => {
        return sum + parseFloat(inv.amount);
      }, 0);

      // Get next due date from outstanding invoices
      const nextDueDate = outstandingInvoices.length > 0
        ? new Date(Math.min(...outstandingInvoices.map(inv => new Date(inv.dueDate).getTime())))
        : null;

      // Get proof of residence status
      const latestProof = await app.db.query.proofOfResidence.findFirst({
        where: eq(schema.proofOfResidence.tenantId, tenant.id),
        orderBy: (fields, { desc }) => [desc(fields.uploadedAt)],
      });

      // Get recent invoices (last 5)
      const recentInvoices = await app.db.select().from(schema.invoices).where(
        eq(schema.invoices.tenantId, tenant.id)
      ).orderBy(desc(schema.invoices.createdAt)).limit(5);

      app.logger.info(
        { tenantId: tenant.id, outstandingBalance, nextDueDate },
        'Dashboard data retrieved successfully'
      );

      return {
        lease,
        outstandingBalance,
        nextDueDate: nextDueDate ? nextDueDate.toISOString() : null,
        proofOfResidenceStatus: latestProof?.status || null,
        recentInvoices,
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id },
        'Failed to retrieve dashboard data'
      );
      throw error;
    }
  });

  /**
   * GET /api/tenant/lease
   * Returns tenant's current active lease
   */
  fastify.get('/api/tenant/lease', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Tenant lease request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const lease = await app.db.query.leases.findFirst({
        where: and(
          eq(schema.leases.tenantId, tenant.id),
          eq(schema.leases.status, 'active')
        ),
      });

      if (!lease) {
        app.logger.warn({ tenantId: tenant.id }, 'No active lease found');
        reply.status(404).send({ error: 'No active lease found' });
        return;
      }

      app.logger.info({ tenantId: tenant.id, leaseId: lease.id }, 'Lease retrieved successfully');

      // Return lease with metadata
      return {
        ...lease,
        monthlyRent: parseFloat(lease.monthlyRent),
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id },
        'Failed to retrieve lease'
      );
      throw error;
    }
  });

  /**
   * GET /api/tenant/invoices
   * Returns invoices filtered by status (paid, outstanding, overdue)
   */
  fastify.get('/api/tenant/invoices', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info(
      { path: request.url, query: request.query },
      'Tenant invoices request'
    );

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const status = ((request.query as Record<string, unknown>).status as string) || undefined;

      let conditions = eq(schema.invoices.tenantId, tenant.id);

      if (status && ['paid', 'outstanding', 'overdue'].includes(status)) {
        conditions = and(conditions, eq(schema.invoices.status, status as 'paid' | 'outstanding' | 'overdue'));
      }

      const invoices = await app.db.select().from(schema.invoices).where(conditions)
        .orderBy(desc(schema.invoices.dueDate));

      const formattedInvoices = invoices.map(inv => ({
        ...inv,
        amount: parseFloat(inv.amount),
      }));

      app.logger.info(
        { tenantId: tenant.id, count: invoices.length, status },
        'Invoices retrieved successfully'
      );

      return formattedInvoices;
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id, status: ((request.query as Record<string, unknown>).status as string) },
        'Failed to retrieve invoices'
      );
      throw error;
    }
  });

  /**
   * GET /api/tenant/invoices/:id
   * Returns single invoice detail
   */
  fastify.get('/api/tenant/invoices/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, invoiceId: id }, 'Tenant invoice detail request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const invoice = await app.db.query.invoices.findFirst({
        where: and(
          eq(schema.invoices.id, id),
          eq(schema.invoices.tenantId, tenant.id)
        ),
      });

      if (!invoice) {
        app.logger.warn(
          { tenantId: tenant.id, invoiceId: id },
          'Invoice not found'
        );
        reply.status(404).send({ error: 'Invoice not found' });
        return;
      }

      app.logger.info(
        { tenantId: tenant.id, invoiceId: id },
        'Invoice detail retrieved successfully'
      );

      return {
        ...invoice,
        amount: parseFloat(invoice.amount),
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id, invoiceId: id },
        'Failed to retrieve invoice detail'
      );
      throw error;
    }
  });

  /**
   * GET /api/tenant/payments
   * Returns payment history for tenant
   */
  fastify.get('/api/tenant/payments', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Tenant payments history request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const payments = await app.db.select().from(schema.payments).where(
        eq(schema.payments.tenantId, tenant.id)
      ).orderBy(desc(schema.payments.createdAt));

      const formattedPayments = payments.map(payment => ({
        ...payment,
        amount: parseFloat(payment.amount),
      }));

      app.logger.info(
        { tenantId: tenant.id, count: payments.length },
        'Payment history retrieved successfully'
      );

      return formattedPayments;
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id },
        'Failed to retrieve payment history'
      );
      throw error;
    }
  });

  /**
   * POST /api/tenant/payments/initiate
   * Initiates a payment for an invoice
   */
  fastify.post('/api/tenant/payments/initiate', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info(
      { path: request.url, body: request.body },
      'Payment initiation request'
    );

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const { invoiceId, amount, paymentMethod } = request.body as {
        invoiceId?: string;
        amount: number;
        paymentMethod: 'card' | 'eft';
      };

      // Validate payment method
      if (!paymentMethod || !['card', 'eft'].includes(paymentMethod)) {
        app.logger.warn(
          { tenantId: tenant.id, paymentMethod },
          'Invalid payment method'
        );
        reply.status(400).send({ error: 'Invalid payment method. Must be "card" or "eft"' });
        return;
      }

      // Validate amount
      if (!amount || amount <= 0) {
        app.logger.warn(
          { tenantId: tenant.id, amount },
          'Invalid payment amount'
        );
        reply.status(400).send({ error: 'Invalid payment amount' });
        return;
      }

      // If invoiceId provided, verify ownership
      if (invoiceId) {
        const invoice = await app.db.query.invoices.findFirst({
          where: eq(schema.invoices.id, invoiceId),
        });

        if (!invoice || !verifyTenantOwnership(invoice.tenantId, tenant.id)) {
          app.logger.warn(
            { tenantId: tenant.id, invoiceId },
            'Invoice not found or unauthorized'
          );
          reply.status(404).send({ error: 'Invoice not found' });
          return;
        }
      }

      // Create payment record
      const [payment] = await app.db.insert(schema.payments).values({
        tenantId: tenant.id,
        invoiceId: invoiceId || null,
        amount: amount.toString(),
        paymentMethod,
        status: 'pending',
      }).returning();

      app.logger.info(
        { tenantId: tenant.id, paymentId: payment.id, amount, paymentMethod },
        'Payment initiated successfully'
      );

      return {
        paymentId: payment.id,
        status: payment.status,
        amount: parseFloat(payment.amount),
        paymentMethod: payment.paymentMethod,
        createdAt: payment.createdAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id, body: request.body },
        'Failed to initiate payment'
      );
      throw error;
    }
  });

  /**
   * GET /api/tenant/proof-of-residence
   * Returns proof of residence documents for tenant
   */
  fastify.get('/api/tenant/proof-of-residence', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Tenant proof of residence request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const documents = await app.db.select().from(schema.proofOfResidence).where(
        eq(schema.proofOfResidence.tenantId, tenant.id)
      ).orderBy(desc(schema.proofOfResidence.uploadedAt));

      app.logger.info(
        { tenantId: tenant.id, count: documents.length },
        'Proof of residence documents retrieved successfully'
      );

      return documents;
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id },
        'Failed to retrieve proof of residence documents'
      );
      throw error;
    }
  });

  /**
   * POST /api/tenant/proof-of-residence/upload
   * Upload proof of residence document (PDF, JPG, PNG)
   */
  fastify.post('/api/tenant/proof-of-residence/upload', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'Proof of residence upload request');

    const tenant = await requireTenantAuth(app, request, reply);
    if (!tenant) return;

    try {
      const data = await request.file({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit
      if (!data) {
        app.logger.warn(
          { tenantId: tenant.id },
          'No file provided for proof of residence upload'
        );
        reply.status(400).send({ error: 'No file provided' });
        return;
      }

      // Validate file type
      const allowedMimes = [
        'application/pdf',
        'image/jpeg',
        'image/png',
      ];

      if (!allowedMimes.includes(data.mimetype)) {
        app.logger.warn(
          { tenantId: tenant.id, mimetype: data.mimetype },
          'Invalid file type for proof of residence'
        );
        reply.status(400).send({ error: 'Invalid file type. Only PDF, JPG, and PNG are allowed' });
        return;
      }

      const buffer = await data.toBuffer();

      // Generate storage key
      const fileExtension = data.filename.split('.').pop() || 'pdf';
      const storageKey = `proof-of-residence/${tenant.id}/${Date.now()}-${data.filename}`;

      // Upload file to storage
      const uploadedKey = await app.storage.upload(storageKey, buffer);

      // Generate signed URL
      const { url: documentUrl } = await app.storage.getSignedUrl(uploadedKey);

      // Create proof of residence record
      const [proofRecord] = await app.db.insert(schema.proofOfResidence).values({
        tenantId: tenant.id,
        documentUrl,
        documentKey: uploadedKey,
        status: 'pending',
      }).returning();

      app.logger.info(
        {
          tenantId: tenant.id,
          proofId: proofRecord.id,
          fileName: data.filename,
          fileSize: buffer.length,
        },
        'Proof of residence uploaded successfully'
      );

      return {
        id: proofRecord.id,
        documentUrl,
        status: proofRecord.status,
        uploadedAt: proofRecord.uploadedAt,
      };
    } catch (error) {
      app.logger.error(
        { err: error, tenantId: tenant.id },
        'Failed to upload proof of residence'
      );
      throw error;
    }
  });
}
