import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, desc } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import type { App } from '../index.js';
import { requireAdminAuth, logAuditAction, getRequestMetadata } from '../utils/admin-auth.js';

export function register(app: App, fastify: FastifyInstance) {
  /**
   * POST /api/admin/units - Create new unit
   */
  fastify.post('/api/admin/units', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    app.logger.info({ path: request.url, body: request.body }, 'Create unit request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { propertyId, unitNumber, monthlyRent, status } = request.body as {
        propertyId: string;
        unitNumber: string;
        monthlyRent?: number;
        status?: string;
      };

      if (!propertyId || !unitNumber) {
        reply.status(400).send({ error: 'Missing required fields' });
        return;
      }

      // Verify property exists
      const property = await app.db.query.properties.findFirst({
        where: eq(schema.properties.id, propertyId),
      });

      if (!property) {
        reply.status(404).send({ error: 'Property not found' });
        return;
      }

      const unitResult = await app.db.insert(schema.units).values({
        propertyId,
        unitNumber,
        monthlyRent: monthlyRent ? monthlyRent.toString() : null,
        status: (status as 'vacant' | 'occupied' | 'maintenance') || 'vacant',
      }).returning();
      const unit = unitResult[0];

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'create',
        'unit',
        unit.id,
        { propertyId, unitNumber, monthlyRent, status },
        ipAddress,
        userAgent
      );

      app.logger.info(
        { unitId: unit.id, propertyId, unitNumber },
        'Unit created successfully'
      );

      return {
        id: unit.id,
        propertyId: unit.propertyId,
        unitNumber: unit.unitNumber,
        status: unit.status,
        monthlyRent: unit.monthlyRent ? parseFloat(unit.monthlyRent) : null,
        createdAt: unit.createdAt,
      };
    } catch (error) {
      app.logger.error({ err: error, body: request.body }, 'Failed to create unit');
      throw error;
    }
  });

  /**
   * PUT /api/admin/units/:id - Update unit
   */
  fastify.put('/api/admin/units/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, unitId: id, body: request.body }, 'Update unit request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      const { unitNumber, monthlyRent, status } = request.body as {
        unitNumber?: string;
        monthlyRent?: number;
        status?: string;
      };

      const updateData: Record<string, any> = {};
      if (unitNumber !== undefined) updateData.unitNumber = unitNumber;
      if (monthlyRent !== undefined) updateData.monthlyRent = monthlyRent.toString();
      if (status !== undefined) updateData.status = status;
      updateData.updatedAt = new Date();

      if (Object.keys(updateData).length === 1) {
        reply.status(400).send({ error: 'No fields to update' });
        return;
      }

      const [updated] = await app.db.update(schema.units)
        .set(updateData)
        .where(eq(schema.units.id, id))
        .returning();

      if (!updated) {
        reply.status(404).send({ error: 'Unit not found' });
        return;
      }

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(
        app,
        session.user.id,
        'update',
        'unit',
        id,
        updateData,
        ipAddress,
        userAgent
      );

      app.logger.info({ unitId: id }, 'Unit updated successfully');

      return {
        id: updated.id,
        propertyId: updated.propertyId,
        unitNumber: updated.unitNumber,
        status: updated.status,
        monthlyRent: updated.monthlyRent ? parseFloat(updated.monthlyRent) : null,
        updatedAt: updated.updatedAt,
      };
    } catch (error) {
      app.logger.error({ err: error, unitId: id }, 'Failed to update unit');
      throw error;
    }
  });

  /**
   * DELETE /api/admin/units/:id - Delete unit
   */
  fastify.delete('/api/admin/units/:id', async (
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<any | void> => {
    const { id } = request.params as { id: string };
    app.logger.info({ path: request.url, unitId: id }, 'Delete unit request');

    const session = await requireAdminAuth(app, request, reply);
    if (!session) return;

    try {
      // Check if unit is occupied
      const unit = await app.db.query.units.findFirst({
        where: eq(schema.units.id, id),
      });

      if (!unit) {
        reply.status(404).send({ error: 'Unit not found' });
        return;
      }

      if (unit.status !== 'vacant') {
        app.logger.warn({ unitId: id, status: unit.status }, 'Cannot delete non-vacant unit');
        reply.status(409).send({ error: 'Cannot delete occupied or maintenance unit' });
        return;
      }

      const deletedResult = await app.db.delete(schema.units)
        .where(eq(schema.units.id, id))
        .returning();
      const deleted = deletedResult[0];

      const { ipAddress, userAgent } = getRequestMetadata(request);
      await logAuditAction(app, session.user.id, 'delete', 'unit', id, {}, ipAddress, userAgent);

      app.logger.info({ unitId: id }, 'Unit deleted successfully');
      return { success: true };
    } catch (error) {
      app.logger.error({ err: error, unitId: id }, 'Failed to delete unit');
      throw error;
    }
  });
}
