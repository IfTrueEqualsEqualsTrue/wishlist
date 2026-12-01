/** "Réserver" (POST) and "Libérer" (DELETE). Both answer the fresh view. */
import { claimItem, releaseClaim } from '#lib/server/claims.ts';
import { wishWrite } from '../../../family-api.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = wishWrite(claimItem);
export const DELETE: RequestHandler = wishWrite(releaseClaim);
