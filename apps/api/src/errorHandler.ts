import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from './errors.js';

export function errorHandler(err: FastifyError, _req: FastifyRequest, reply: FastifyReply) {
  if (err.validation) {
    const message = err.message.replace(/body\//g, '').replace(/body /g, '');
    return reply
      .code(400)
      .send({ error: { code: 'VALIDATION_ERROR', message } });
  }
  if (err instanceof AppError) {
    return reply
      .code(err.statusCode)
      .send({ error: { code: err.code, message: err.message } });
  }
  if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    return reply
      .code(err.statusCode)
      .send({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
  }
  reply.log.error(err);
  return reply
    .code(500)
    .send({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
}
