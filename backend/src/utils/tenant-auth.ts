import type { FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';

/**
 * Extracts and validates tenant reference code from request
 * Supports both header (X-Tenant-Reference) and query parameter (?referenceCode=)
 */
export function extractTenantReference(request: FastifyRequest): string | null {
  const fromHeader = request.headers['x-tenant-reference'] as string | undefined;
  const fromQuery = (request.query as Record<string, unknown>).referenceCode as string | undefined;

  return fromHeader || fromQuery || null;
}

/**
 * Tenant authentication middleware
 * Verifies tenant reference code and returns tenant data
 */
export async function requireTenantAuth(
  app: App,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<typeof schema.tenants.$inferSelect | null> {
  const referenceCode = extractTenantReference(request);

  if (!referenceCode) {
    app.logger.warn(
      { path: request.url, method: request.method },
      'Tenant authentication failed: missing reference code'
    );
    reply.status(401).send({ error: 'Missing tenant reference code' });
    return null;
  }

  try {
    const tenant = await app.db.query.tenants.findFirst({
      where: eq(schema.tenants.referenceCode, referenceCode),
    });

    if (!tenant) {
      app.logger.warn(
        { referenceCode, path: request.url },
        'Tenant authentication failed: invalid reference code'
      );
      reply.status(401).send({ error: 'Invalid tenant reference code' });
      return null;
    }

    if (!tenant.isActive) {
      app.logger.warn(
        { tenantId: tenant.id, referenceCode },
        'Tenant authentication failed: inactive tenant'
      );
      reply.status(403).send({ error: 'Tenant account is inactive' });
      return null;
    }

    app.logger.debug({ tenantId: tenant.id, referenceCode }, 'Tenant authenticated successfully');
    return tenant;
  } catch (error) {
    app.logger.error(
      { err: error, referenceCode },
      'Tenant authentication error'
    );
    reply.status(500).send({ error: 'Authentication error' });
    return null;
  }
}

/**
 * Verifies that the requested resource belongs to the authenticated tenant
 */
export function verifyTenantOwnership(
  resourceTenantId: string,
  authenticatedTenantId: string
): boolean {
  return resourceTenantId === authenticatedTenantId;
}
