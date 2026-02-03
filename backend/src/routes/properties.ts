import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * GET /api/admin/properties - List all properties
   */
  fastify.get('/api/admin/properties', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url }, 'List properties request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const properties = await app.db.select().from(schema.properties)
        .orderBy(desc(schema.properties.createdAt));

      const propertiesWithStats = await Promise.all(
        properties.map(async (property) => {
          const units = await app.db.select().from(schema.units)
            .where(eq(schema.units.propertyId, property.id));

          const vacantUnits = units.filter(u => u.status === 'vacant').length;

          return {
            id: property.id,
            name: property.name,
            address: property.address,
            city: property.city,
            postalCode: property.postalCode,
            totalUnits: property.totalUnits,
            occupiedUnits: property.occupiedUnits,
            vacantUnits,
            createdAt: property.createdAt,
          };
        })
      );

      app.logger.info({ count: properties.length }, 'Properties listed successfully');
      return { properties: propertiesWithStats };
    } catch (error) {
      app.logger.error({ err: error }, 'Failed to list properties');
      throw error;
    }
  });

  /**
   * POST /api/admin/properties - Create new property
   */
  fastify.post('/api/admin/properties', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create property request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { name, address, city, postalCode, totalUnits } = request.body as {
        name: string;
        address: string;
        city: string;
        postalCode?: string;
        totalUnits: number;
      };

      if (!name || !address || !city || !totalUnits || totalUnits <= 0) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      const propertyResult = await app.db.insert(schema.properties).values({
        name,
        address,
        city,
        postalCode: postalCode || null,
        totalUnits,
      }).returning();
      const property = propertyResult[0];

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'property',
        property.id,
        { name, address, city, totalUnits },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { propertyId: property.id, name: property.name },
        'Property created successfully'
      );

      return {
        id: property.id,
        name: property.name,
        address: property.address,
        city: property.city,
        postalCode: property.postalCode,
        totalUnits: property.totalUnits,
        occupiedUnits: property.occupiedUnits,
        createdAt: property.createdAt,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create property');
      throw error;
    }
  });

  /**
   * GET /api/admin/properties/:id - Get property details
   */
  fastify.get('/api/admin/properties/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, propertyId: id }, 'Get property request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const property = await app.db.query.properties.findFirst({
        where: eq(schema.properties.id, id),
      });

      if (!property) {
        reply.status(404).send({ error: 'Property not found' });
        return;
      }

      app.logger.info({ propertyId: id }, 'Property retrieved successfully');
      return property;
    } catch (error) {
      app.logger.error({ err: error, propertyId: id }, 'Failed to get property');
      throw error;
    }
  });

  /**
   * PUT /api/admin/properties/:id - Update property
   */
  fastify.put('/api/admin/properties/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, propertyId: id, body: request.body }, 'Update property request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { name, address, city, postalCode, totalUnits } = request.body as {
        name?: string;
        address?: string;
        city?: string;
        postalCode?: string;
        totalUnits?: number;
      };

      const updateData: Record<string, any> = {};
      if (name !== undefined) updateData.name = name;
      if (address !== undefined) updateData.address = address;
      if (city !== undefined) updateData.city = city;
      if (postalCode !== undefined) updateData.postalCode = postalCode;
      if (totalUnits !== undefined) updateData.totalUnits = totalUnits;
      updateData.updatedAt = new Date();

      if (Object.keys(updateData).length === 1) {
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const updatedResult = await app.db.update(schema.properties)
        .set(updateData)
        .where(eq(schema.properties.id, id))
        .returning();
      const updated = updatedResult[0];

      if (!updated) {
        reply.status(404).send({ error: 'Property not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'property',
        id,
        updateData,
        ipAddress,
        userAgent
      );

      app.logger.info({ propertyId: id }, 'Property updated successfully');
      return updated;
    } catch (error) {
      app.logger.error({ err: error, propertyId: id }, 'Failed to update property');
      throw error;
    }
  });

  /**
   * DELETE /api/admin/properties/:id - Delete property
   */
  fastify.delete('/api/admin/properties/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, propertyId: id }, 'Delete property request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      // Check if property has any active tenants
      const tenants = await app.db.select().from(schema.tenants)
        .where(eq(schema.tenants.propertyId, id));

      if (tenants.length > 0) {
        app.logger.warn({ propertyId: id, tenantCount: tenants.length }, 'Cannot delete property with active tenants');
        reply.status(409).send({ error: 'Cannot delete property with active tenants' });
        return;
      }

      const deletedResult = await app.db.delete(schema.properties)
        .where(eq(schema.properties.id, id))
        .returning();
      const deleted = deletedResult[0];

      if (!deleted) {
        reply.status(404).send({ error: 'Property not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(app, session.user.id, 'delete', 'property', id, {}, ipAddress, userAgent);

      app.logger.info({ propertyId: id }, 'Property deleted successfully');
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error, propertyId: id }, 'Failed to delete property');
      throw error;
    }
  });

  /**
   * GET /api/admin/properties/:id/units - List units for property
   */
  fastify.get('/api/admin/properties/:id/units', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, propertyId: id }, 'List property units request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const units = await app.db.select().from(schema.units)
        .where(eq(schema.units.propertyId, id));

      const unitsWithTenants = await Promise.all(
        units.map(async (unit) => {
          let tenantName = null;
          if (unit.tenantId) {
            const tenant = await app.db.query.tenants.findFirst({
              where: eq(schema.tenants.id, unit.tenantId),
            });
            tenantName = tenant?.name || null;
          }

          return {
            id: unit.id,
            unitNumber: unit.unitNumber,
            status: unit.status,
            tenantName,
            monthlyRent: unit.monthlyRent ? parseFloat(unit.monthlyRent) : null,
            createdAt: unit.createdAt,
          };
        })
      );

      app.logger.info({ propertyId: id, count: units.length }, 'Property units listed successfully');
      return { units: unitsWithTenants };
    } catch (error) {
      app.logger.error({ err: error, propertyId: id }, 'Failed to list property units');
      throw error;
    }
  });
}
