/** Removing your own idea. Answers the fresh view. */
import { deleteIdea } from '#lib/server/ideas.ts';
import { wishWrite } from '../../family-api.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = wishWrite(deleteIdea);
