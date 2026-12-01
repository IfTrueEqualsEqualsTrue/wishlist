/**
 * Errors thrown by the server modules. Each one carries the HTTP status the route should
 * answer with, and a French `message` that is safe to show to the user as is.
 */
export class AppError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly field?: string
	) {
		super(message);
		this.name = new.target.name;
	}
}

/** Bad input or a per-list limit reached. */
export class ValidationError extends AppError {
	constructor(message: string, field?: string) {
		super(message, 422, field);
	}
}

/** Unknown item or participant for this list. Never says which part was wrong. */
export class NotFoundError extends AppError {
	constructor(message = 'Ce vœu n’est plus sur la liste. Recharge la page.') {
		super(message, 404);
	}
}

/** The action clashes with the current state (a wish someone else has already claimed). */
export class ConflictError extends AppError {
	constructor(message: string) {
		super(message, 409);
	}
}

/** A relative tried to undo somebody else's claim. */
export class ForbiddenError extends AppError {
	constructor(message: string) {
		super(message, 403);
	}
}

/** Too many lists created from the same connection today. */
export class RateLimitError extends AppError {
	constructor() {
		super('Trop de listes créées depuis cette connexion aujourd’hui. Réessaie demain.', 429);
	}
}
