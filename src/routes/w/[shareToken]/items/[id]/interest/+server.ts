/** "On se cotise ?" (POST) and "Je me cotise ✓" toggled off (DELETE). Both answer the fresh view. */
import { addInterest, removeInterest } from '#lib/server/interests.ts';
import { wishWrite } from '../../../family-api.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = wishWrite(addInterest);
export const DELETE: RequestHandler = wishWrite(removeInterest);
