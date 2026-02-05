import { createApplication } from "@specific-dev/framework";
import FastifyCookie from '@fastify/cookie';
import FastifySession from '@fastify/session';
import FastifyCors from '@fastify/cors';
import * as appSchema from './db/schema.js';
import * as authSchema from './db/auth-schema.js';
import * as tenantRoutes from './routes/tenant.js';
import * as adminRoutes from './routes/admin.js';
import * as propertiesRoutes from './routes/properties.js';
import * as unitsRoutes from './routes/units.js';
import * as adminLeasesRoutes from './routes/admin-leases.js';
import * as adminInvoicesRoutes from './routes/admin-invoices.js';
import * as adminNotificationsRoutes from './routes/admin-notifications.js';
import * as adminPaymentsRoutes from './routes/admin-payments.js';
import * as authRoutes from './routes/auth.js';
import * as adminUsersRoutes from './routes/admin-users.js';
import { seedDefaultAdmin } from './utils/seed.js';

// Combine schemas for full database type support
const schema = { ...appSchema, ...authSchema };

// Create application
export const app = await createApplication(schema);

// Export App type for use in route files
export type App = typeof app;

// Enable Better Auth for admin authentication
app.withAuth();

// Enable storage for file uploads (proof of residence documents, PDFs)
app.withStorage();

// Register CORS plugin with credentials support for cross-origin requests
await app.fastify.register(FastifyCors, {
  origin: true, // Allow any origin (can be restricted to specific domains in production)
  credentials: true, // Allow credentials (cookies, authorization headers)
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
});

// Register Fastify cookie plugin (required dependency for session)
await app.fastify.register(FastifyCookie);

// Register Fastify session plugin for tenant/admin authentication
// SameSite 'None' requires Secure flag in production for cross-origin requests
// In development, use 'Lax' to allow cookies in same-site requests
await app.fastify.register(FastifySession, {
  secret: process.env.SESSION_SECRET || 'cronstruct-dev-secret-key-32chars-min!',
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true, // Prevent JavaScript access to prevent XSS attacks
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // 'none' for cross-origin in production, 'lax' in dev
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
    domain: process.env.COOKIE_DOMAIN, // Set to specific domain if needed (e.g., '.cronstruct.local')
  },
});

// Seed default admin
await seedDefaultAdmin(app);

// Register route modules
// IMPORTANT: Always use registration functions to avoid circular dependency issues
authRoutes.register(app, app.fastify);
tenantRoutes.register(app, app.fastify);
adminRoutes.register(app, app.fastify);
adminUsersRoutes.register(app, app.fastify);
propertiesRoutes.register(app, app.fastify);
unitsRoutes.register(app, app.fastify);
adminLeasesRoutes.register(app, app.fastify);
adminInvoicesRoutes.register(app, app.fastify);
adminNotificationsRoutes.register(app, app.fastify);
adminPaymentsRoutes.register(app, app.fastify);

await app.run();
app.logger.info('CronStruct Backend API running');
