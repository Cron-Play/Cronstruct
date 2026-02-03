import '@fastify/session';

declare module '@fastify/session' {
  interface FastifySessionObject {
    tenantId?: string;
    adminId?: string;
  }
}
