import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, gte, lte } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/admin/payments - List all payments
   */
  fastify.get('/api/admin/payments', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, query: request.query }, 'List payments request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const tenantIdFilter = ((request.query as Record<string, unknown>).tenantId as string) || undefined;
      const fromDate = ((request.query as Record<string, unknown>).fromDate as string) || undefined;
      const toDate = ((request.query as Record<string, unknown>).toDate as string) || undefined;
      const statusFilter = ((request.query as Record<string, unknown>).status as string) || undefined;

      let conditions = undefined;

      if (tenantIdFilter) {
        conditions = eq(schema.payments.tenantId, tenantIdFilter);
      }
      if (fromDate) {
        conditions = conditions
          ? and(conditions, gte(schema.payments.createdAt, new Date(fromDate)))
          : gte(schema.payments.createdAt, new Date(fromDate));
      }
      if (toDate) {
        conditions = conditions
          ? and(conditions, lte(schema.payments.createdAt, new Date(toDate)))
          : lte(schema.payments.createdAt, new Date(toDate));
      }
      if (statusFilter) {
        conditions = conditions
          ? and(conditions, eq(schema.payments.status, statusFilter as 'pending' | 'completed' | 'failed'))
          : eq(schema.payments.status, statusFilter as 'pending' | 'completed' | 'failed');
      }

      const paymentsQuery = app.db.select().from(schema.payments);
      const payments = await (conditions ? paymentsQuery.where(conditions) : paymentsQuery);

      const paymentsWithDetails = await Promise.all(
        payments.map(async (payment) => {
          const tenant = await app.db.query.tenants.findFirst({
            where: eq(schema.tenants.id, payment.tenantId),
          });

          let invoiceNumber = null;
          if (payment.invoiceId) {
            const invoice = await app.db.query.invoices.findFirst({
              where: eq(schema.invoices.id, payment.invoiceId),
            });
            invoiceNumber = invoice?.invoiceNumber || null;
          }

          return {
            id: payment.id,
            tenantName: tenant?.name,
            amount: parseFloat(payment.amount),
            paymentMethod: payment.paymentMethod,
            status: payment.status,
            invoiceNumber,
            transactionId: payment.transactionId,
            createdAt: payment.createdAt,
          };
        })
      );

      app.logger.info({ count: payments.length }, 'Payments listed successfully');
      return { payments: paymentsWithDetails };
    } catch (error) {
      app.logger.error({ err: error, query: request.query }, 'Failed to list payments');
      throw error;
    }
  });

  /**
   * GET /api/admin/payments/:id - Get payment details
   */
  fastify.get('/api/admin/payments/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, paymentId: id }, 'Get payment details request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const payment = await app.db.query.payments.findFirst({
        where: eq(schema.payments.id, id),
      });

      if (!payment) {
        reply.status(404).send({ error: 'Payment not found' });
        return;
      }

      const tenant = await app.db.query.tenants.findFirst({
        where: eq(schema.tenants.id, payment.tenantId),
      });

      let invoice = null;
      if (payment.invoiceId) {
        invoice = await app.db.query.invoices.findFirst({
          where: eq(schema.invoices.id, payment.invoiceId),
        });
      }

      app.logger.info({ paymentId: id }, 'Payment details retrieved successfully');

      return {
        payment: {
          id: payment.id,
          tenantId: payment.tenantId,
          amount: parseFloat(payment.amount),
          paymentMethod: payment.paymentMethod,
          status: payment.status,
          transactionId: payment.transactionId,
          receiptUrl: payment.receiptUrl,
          createdAt: payment.createdAt,
        },
        tenant,
        invoice: invoice ? {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          amount: parseFloat(invoice.amount),
          dueDate: invoice.dueDate,
          status: invoice.status,
        } : null,
      };
    } catch (error) {
      app.logger.error({ err: error, paymentId: id }, 'Failed to get payment details');
      throw error;
    }
  });

  /**
   * POST /api/admin/payments/reconcile - Manually reconcile payment to invoice
   */
  fastify.post('/api/admin/payments/reconcile', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Reconcile payment request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { paymentId, invoiceId, amount } = request.body as {
        paymentId: string;
        invoiceId: string;
        amount: number;
      };

      if (!paymentId || !invoiceId || !amount) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify payment and invoice exist
      const payment = await app.db.query.payments.findFirst({
        where: eq(schema.payments.id, paymentId),
      });

      const invoice = await app.db.query.invoices.findFirst({
        where: eq(schema.invoices.id, invoiceId),
      });

      if (!payment || !invoice) {
        reply.status(404).send({ error: 'Payment or invoice not found' });
        return;
      }

      // Update payment with invoice association
      await app.db.update(schema.payments)
        .set({ invoiceId, status: 'completed' })
        .where(eq(schema.payments.id, paymentId));

      // Check if invoice is fully paid
      const totalPaid = await app.db.select()
        .from(schema.payments)
        .where(and(
          eq(schema.payments.invoiceId, invoiceId),
          eq(schema.payments.status, 'completed')
        ))
        .then(payments => payments.reduce((sum, p) => sum + parseFloat(p.amount), 0));

      const invoiceAmount = parseFloat(invoice.amount);

      // Update invoice status if fully paid
      if (totalPaid >= invoiceAmount) {
        await app.db.update(schema.invoices)
          .set({ status: 'paid', paidAt: new Date() })
          .where(eq(schema.invoices.id, invoiceId));
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'payment',
        paymentId,
        { invoiceId, amount, reconciled: true },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { paymentId, invoiceId, amount },
        'Payment reconciled successfully'
      );

      return {
        success: true,
        message: 'Payment reconciled',
        invoiceStatus: totalPaid >= invoiceAmount ? 'paid' : 'partially_paid',
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to reconcile payment');
      throw error;
    }
  });

  /**
   * POST /api/admin/payments/partial - Record partial payment
   */
  fastify.post('/api/admin/payments/partial', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Record partial payment request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { invoiceId, amount, paymentMethod, transactionId } = request.body as {
        invoiceId: string;
        amount: number;
        paymentMethod: string;
        transactionId?: string;
      };

      if (!invoiceId || !amount || !paymentMethod) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify invoice exists
      const invoice = await app.db.query.invoices.findFirst({
        where: eq(schema.invoices.id, invoiceId),
      });

      if (!invoice) {
        reply.status(404).send({ error: 'Invoice not found' });
        return;
      }

      const [payment] = await app.db.insert(schema.payments).values({
        tenantId: invoice.tenantId,
        invoiceId,
        amount: amount.toString(),
        paymentMethod: paymentMethod as 'card' | 'eft',
        transactionId: transactionId || null,
        status: 'completed',
      }).returning();

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'payment',
        payment.id,
        { invoiceId, amount, partial: true },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { paymentId: payment.id, invoiceId, amount },
        'Partial payment recorded successfully'
      );

      return {
        id: payment.id,
        invoiceId: payment.invoiceId,
        amount: parseFloat(payment.amount),
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        createdAt: payment.createdAt,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to record partial payment');
      throw error;
    }
  });
}
