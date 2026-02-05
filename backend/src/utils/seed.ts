import type { App } from '../index.js';
import * as schema from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { hashPassword } from './password.js';

/**
 * Seed default super admin if it doesn't exist
 */
export async function seedDefaultAdmin(app: App) {
  try {
    // Check if default admin already exists
    const existing = await app.db.query.admins.findFirst({
      where: eq(schema.admins.code, 'Cron01'),
    });

    if (existing) {
      app.logger.debug('Default super admin already exists');
      return;
    }

    // Hash the default password
    const passwordHash = await hashPassword('Hj7q190L');

    // Insert default super admin
    await app.db.insert(schema.admins).values({
      code: 'Cron01',
      passwordHash,
      role: 'super_admin',
      name: 'CronStruct Admin',
      email: 'admin@cronstruct.local',
      isActive: true,
    });

    app.logger.info('Default super admin seeded successfully');
  } catch (error) {
    app.logger.error({ err: error }, 'Failed to seed default admin');
    // Don't throw - seeding failure shouldn't crash the app
  }
}
