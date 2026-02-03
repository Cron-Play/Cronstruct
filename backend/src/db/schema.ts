import { pgTable, text, timestamp, uuid, decimal, boolean, index, integer, jsonb } from 'drizzle-orm/pg-core';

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
  propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
  unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
  passwordHash: text('password_hash').notNull().default(''), // For tenant login
  status: text('status', { enum: ['active', 'suspended', 'terminated'] }).default('active').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_reference_code').on(table.referenceCode),
  index('idx_email').on(table.email),
  index('idx_is_active').on(table.isActive),
  index('idx_property_id_tenant').on(table.propertyId),
  index('idx_unit_id_tenant').on(table.unitId),
  index('idx_tenant_status').on(table.status),
]);

/**
 * Leases table - Tenant lease agreements
 */
export const leases = pgTable('leases', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  propertyId: uuid('property_id').notNull().references(() => properties.id, { onDelete: 'cascade' }),
  unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
  propertyAddress: text('property_address').notNull(),
  startDate: timestamp('start_date', { withTimezone: true }).notNull(),
  endDate: timestamp('end_date', { withTimezone: true }).notNull(),
  monthlyRent: decimal('monthly_rent', { precision: 12, scale: 2 }).notNull(),
  escalationRate: decimal('escalation_rate', { precision: 5, scale: 2 }),
  escalationFrequency: text('escalation_frequency', { enum: ['monthly', 'quarterly', 'annually'] }),
  status: text('status', { enum: ['active', 'expired', 'terminated'] }).notNull(),
  pdfUrl: text('pdf_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_tenant_id_lease').on(table.tenantId),
  index('idx_property_id_lease').on(table.propertyId),
  index('idx_unit_id_lease').on(table.unitId),
  index('idx_lease_status').on(table.status),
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
  type: text('type', { enum: ['rent', 'utility', 'penalty', 'damage', 'other'] }).default('rent').notNull(),
  description: text('description'),
  items: jsonb('items').$type<Array<{ description: string; amount: number }>>(),
  lateFeesApplied: boolean('late_fees_applied').default(false).notNull(),
  lateFeeAmount: decimal('late_fee_amount', { precision: 12, scale: 2 }).default('0').notNull(),
  pdfUrl: text('pdf_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  paidAt: timestamp('paid_at', { withTimezone: true }),
}, (table) => [
  index('idx_tenant_id_invoice').on(table.tenantId),
  index('idx_status_invoice').on(table.status),
  index('idx_type_invoice').on(table.type),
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

/**
 * Properties table - Rental properties managed by CronStruct
 */
export const properties = pgTable('properties', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull(),
  postalCode: text('postal_code'),
  totalUnits: integer('total_units').notNull(),
  occupiedUnits: integer('occupied_units').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_city').on(table.city),
]);

/**
 * Units table - Individual units within properties
 */
export const units = pgTable('units', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyId: uuid('property_id').notNull().references(() => properties.id, { onDelete: 'cascade' }),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'set null' }),
  unitNumber: text('unit_number').notNull(),
  status: text('status', { enum: ['vacant', 'occupied', 'maintenance'] }).notNull(),
  monthlyRent: decimal('monthly_rent', { precision: 12, scale: 2 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_property_id_unit').on(table.propertyId),
  index('idx_tenant_id_unit').on(table.tenantId),
  index('idx_unit_status').on(table.status),
]);

/**
 * Notifications table - System notifications for tenants
 */
export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type', { enum: ['info', 'warning', 'reminder', 'alert'] }).notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_tenant_id_notif').on(table.tenantId),
  index('idx_notif_type').on(table.type),
  index('idx_notif_is_read').on(table.isRead),
]);

/**
 * Audit Log table - Track all admin actions
 */
export const auditLog = pgTable('audit_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull(),
  action: text('action', { enum: ['create', 'update', 'delete', 'approve', 'reject'] }).notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  changes: jsonb('changes').$type<Record<string, any>>(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_user_id_audit').on(table.userId),
  index('idx_entity_type').on(table.entityType),
  index('idx_action').on(table.action),
  index('idx_audit_created_at').on(table.createdAt),
]);

/**
 * Admins table - Admin staff accounts for CronStruct
 */
export const admins = pgTable('admins', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['super_admin', 'finance', 'property', 'read_only'] }).notNull(),
  email: text('email').unique(),
  name: text('name').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('idx_admin_code').on(table.code),
  index('idx_admin_email').on(table.email),
  index('idx_admin_role').on(table.role),
  index('idx_admin_is_active').on(table.isActive),
]);
