/**
 * Every piece of text the app shows, in one place. Edit the French here; the code only
 * refers to these keys.
 *
 * Writing rules (see the Copy section of docs/brief.md):
 * - "tu", playful and a little conspiratorial; errors stay plain and say what to do next.
 * - Typographic apostrophes (’), never straight ones (').
 * - A non-breaking space before ? ! : and inside « ». Write it as \u00a0, because a
 *   real one is invisible in most editors.
 *
 * Entries with arguments are small functions: keep the `${…}` parts where they are.
 */
export const messages = {
	/** Creating a list, on the landing page or with the CLI. */
	list: {
		defaultTitle: (ownerName: string, elided: boolean) =>
			elided ? `La liste d’${ownerName}` : `La liste de ${ownerName}`,
		ownerNameRequired: 'Écris ton prénom pour créer ta liste.',
		ownerNameTooLong: (max: number) => `Ce prénom est un peu long. ${max} caractères maximum.`,
		titleTooLong: (max: number) => `Ce nom de liste est un peu long. ${max} caractères maximum.`,
		tooManyToday: 'Trop de listes créées depuis cette connexion aujourd’hui. Réessaie demain.'
	},

	/** Adding or editing a wish. */
	item: {
		nameRequired: 'Donne un nom à ton vœu.',
		nameTooLong: (max: number) => `Ce nom est un peu long. ${max} caractères maximum.`,
		noteTooLong: (max: number) => `Cette note est un peu longue. ${max} caractères maximum.`,
		priorityInvalid: 'Choisis entre un et trois sapins.',
		priceInvalid: 'Écris le prix en chiffres, par exemple 24 ou 24,90.',
		priceTooHigh: 'Ce prix semble bien élevé. Vérifie-le.',
		urlTooLong: (max: number) => `Ce lien est trop long. ${max} caractères maximum.`,
		urlInvalid: 'Ce lien ne ressemble pas à une adresse web. Copie-le depuis la barre d’adresse.',
		urlNotWeb: 'Le lien doit commencer par http:// ou https://.',
		listFull: (max: number) =>
			`Ta guirlande est pleine\u00a0: ${max} vœux maximum. Retire-en un pour en accrocher un autre.`,
		notFound: 'Ce vœu n’est plus sur la liste. Recharge la page.'
	},

	/** "Qui va là ?", the relative's name. */
	participant: {
		nameRequired: 'Écris ton prénom.',
		nameTooLong: (max: number) => `Ce prénom est un peu long. ${max} caractères maximum.`,
		listFull: (max: number) => `Cette liste a déjà ${max} prénoms. Choisis le tien parmi eux.`,
		notFound: 'On ne te retrouve pas sur cette liste. Choisis ton prénom.'
	},

	/** "Réserver" and "Libérer". */
	claim: {
		alreadyTaken: 'Quelqu’un vient de le réserver. Choisis un autre vœu.',
		notYours: 'Ce vœu a été réservé par quelqu’un d’autre.'
	},

	/** "On se cotise ?" */
	interest: {
		alreadyClaimed: 'Ce vœu vient d’être réservé. Plus besoin de se cotiser.'
	},

	/** The landing page. A placeholder until milestone 3. */
	landing: {
		pageTitle: 'Liste de vœux',
		heading: 'Psst… qu’est-ce qui te ferait plaisir\u00a0?',
		placeholder: 'Le chantier vient de commencer. Pour l’instant, crée une liste avec'
	},

	/** `npm run create-list`, for operations and testing. */
	cli: {
		usage: 'Usage\u00a0: npm run create-list "<titre>"   (ou\u00a0: npm run create-list -- --owner Anne)',
		/** The script lines these labels up and adds " : " and the link. */
		adminLabel: 'Lien secret (propriétaire)',
		shareLabel: 'Lien pour la famille',
		dbNotReady: 'La base locale n’est pas initialisée. Lance d’abord\u00a0: npm run db:migrate:local'
	}
} as const;
