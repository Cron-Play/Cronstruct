import { pgTable, text, timestamp, uuid, decimal, boolean, index } from 'drizzle-orm/pg-core';

/**
 * Tenants table - Primary resource for CronStruct
 * Reference code is the unique tenant identifier
 */
export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  referenceCode: text('reference_code').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  phoneNumber: text('phone_number'),
  propertyUnit: text('property_unit'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_reference_code').on(table.referenceCode),
  index('idx_email').on(table.email),
  index('idx_is_active').on(table.isActive),
]);

/**
 * Leases table - Tenant lease agreements
 */
export const leases = pgTable('leases', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  propertyAddress: text('property_address').notNull(),
  startDate: timestamp('start_date', { withTimezone: true }).notNull(),
  endDate: timestamp('end_date', { withTimezone: true }).notNull(),
  monthlyRent: decimal('monthly_rent', { precision: 12, scale: 2 }).notNull(),
  status: text('status', { enum: ['active', 'expired', 'terminated'] }).notNull(),
  pdfUrl: text('pdf_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_tenant_id_lease').on(table.tenantId),
  index('idx_status').on(table.status),
]);

/**
 * Invoices table - Rent invoices for tenants
 */
export const invoices = pgTable('invoices', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  invoiceNumber: text('invoice_number').notNull().unique(),
  amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
  dueDate: timestamp('due_date', { withTimezone: true }).notNull(),
  status: text('status', { enum: ['paid', 'outstanding', 'overdue'] }).notNull(),
  description: text('description'),
  pdfUrl: text('pdf_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  paidAt: timestamp('paid_at', { withTimezone: true }),
}, (table) => [
  index('idx_tenant_id_invoice').on(table.tenantId),
  index('idx_status_invoice').on(table.status),
  index('idx_invoice_number').on(table.invoiceNumber),
  index('idx_due_date').on(table.dueDate),
]);

/**
 * Payments table - Payment records for invoices
 */
export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  invoiceId: uuid('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
  amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text('payment_method', { enum: ['card', 'eft'] }).notNull(),
  status: text('status', { enum: ['pending', 'completed', 'failed'] }).notNull(),
  transactionId: text('transaction_id'),
  receiptUrl: text('receipt_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_tenant_id_payment').on(table.tenantId),
  index('idx_invoice_id').on(table.invoiceId),
  index('idx_payment_status').on(table.status),
]);

/**
 * Proof of Residence table - Document verification
 */
export const proofOfResidence = pgTable('proof_of_residence', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  documentUrl: text('document_url').notNull(),
  documentKey: text('document_key').notNull(), // Storage key for file retrieval
  status: text('status', { enum: ['pending', 'approved', 'rejected'] }).notNull(),
  rejectionReason: text('rejection_reason'),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
}, (table) => [
  index('idx_tenant_id_proof').on(table.tenantId),
  index('idx_proof_status').on(table.status),
]);
