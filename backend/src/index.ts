import { createApplication } from "@specific-dev/framework";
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

// Register route modules
// IMPORTANT: Always use registration functions to avoid circular dependency issues
tenantRoutes.register(app, app.fastify);
adminRoutes.register(app, app.fastify);
propertiesRoutes.register(app, app.fastify);
unitsRoutes.register(app, app.fastify);
adminLeasesRoutes.register(app, app.fastify);
adminInvoicesRoutes.register(app, app.fastify);
adminNotificationsRoutes.register(app, app.fastify);
adminPaymentsRoutes.register(app, app.fastify);

await app.run();
app.logger.info('CronStruct Backend API running');
