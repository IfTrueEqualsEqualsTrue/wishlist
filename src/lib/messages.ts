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
		nameRequired: 'Donne un nom à ton souhait.',
		nameTooLong: (max: number) => `Ce nom est un peu long. ${max} caractères maximum.`,
		noteTooLong: (max: number) => `Cette note est un peu longue. ${max} caractères maximum.`,
		priorityInvalid: 'Choisis entre un et trois sapins.',
		priceInvalid: 'Écris le prix en chiffres, par exemple 24 ou 24,90.',
		priceTooHigh: 'Ce prix semble bien élevé. Vérifie-le.',
		urlTooLong: (max: number) => `Ce lien est trop long. ${max} caractères maximum.`,
		urlInvalid: 'Ce lien ne ressemble pas à une adresse web. Copie-le depuis la barre d’adresse.',
		urlNotWeb: 'Le lien doit commencer par http:// ou https://.',
		listFull: (max: number) =>
			`Ta guirlande est pleine\u00a0: ${max} souhaits maximum. Retire-en un pour en accrocher un autre.`,
		notFound: 'Ce souhait n’est plus sur la liste. Recharge la page.'
	},

	/** "Qui va là ?", the relative's name. */
	participant: {
		nameRequired: 'Écris ton prénom.',
		nameTooLong: (max: number) => `Ce prénom est un peu long. ${max} caractères maximum.`,
		listFull: (max: number) => `Cette liste a déjà ${max} prénoms. Choisis le tien parmi eux.`,
		notFound: 'On ne te retrouve pas sur cette liste. Choisis ton prénom.'
	},

	/** "Réserver" and "Libérer". */
	idea: {
		listFull: (max: number) =>
			`Cette liste a déjà ${max} idées de la famille. Retires-en une avant d’en ajouter.`,
		notYours: 'Seule la personne qui a eu cette idée peut la retirer.',
		claimedByOther: 'Quelqu’un a déjà réservé cette idée. Elle reste sur la liste.'
	},
	claim: {
		alreadyTaken: 'Quelqu’un vient de le réserver. Choisis un autre souhait.',
		notYours: 'Ce souhait a été réservé par quelqu’un d’autre.'
	},

	/** "On se cotise ?" */
	interest: {
		alreadyClaimed: 'Ce souhait vient d’être réservé. Plus besoin de se cotiser !'
	},

	/** Words and notices used in several places. */
	common: {
		cancel: 'Annuler',
		close: 'Fermer',
		networkError: 'La connexion a coincé. Vérifie ton réseau et réessaie.',
		copyFailed: 'La copie n’a pas marché ici. Le lien est sélectionné, copie-le.',
		/** A write from another site, or a body that isn't the JSON the page sends. */
		refused: 'Cette demande a été refusée. Recharge la page et réessaie.',
		/** Too many writes from one connection in a minute. */
		tooFast: 'Doucement\u00a0! Ça fait beaucoup de clics d’un coup. Réessaie dans une minute.'
	},

	/** The landing page, `/`. */
	landing: {
		pageTitle: 'Liste de souhaits',
		heading: 'Psst… qu’est-ce qui te ferait plaisir\u00a0?',
		intro:
			'Accroche tes envies, envoie le lien à la famille. Ils complotent en secret, toi tu fais semblant de rien.',

		/** Block 1 when this browser knows its list. */
		mine: {
			title: 'Ta liste t’attend',
			summary: (title: string, wishes: number) =>
				`«\u00a0${title}\u00a0» · ${wishes} ${wishes > 1 ? 'souhaits' : 'souhait'}`,
			open: 'Ouvrir ma liste',
			copySecret: 'Copier mon lien secret',
			copyFailed: 'La copie n’a pas marché ici. Ouvre ta liste et copie ton lien depuis la page.',
			onePerPerson: 'Une liste par personne. Le Père Noël a ses limites.'
		},

		/** Block 1 otherwise: the create form. */
		create: {
			title: 'Commence ta liste',
			ownerName: 'Ton prénom',
			ownerNamePlaceholder: 'Guillaume',
			listTitle: 'Nom de la liste',
			optional: 'facultatif',
			listTitlePlaceholder: 'La liste de…',
			submit: 'Créer ma liste',
			submitting: 'On accroche…',
			fine: 'Pas de compte, pas de mot de passe. Juste un lien secret, rien qu’à toi.'
		},

		/** Block 2. */
		open: {
			title: 'On t’a envoyé un lien\u00a0?',
			label: 'Colle le lien ou le code',
			submit: 'Ouvrir la liste',
			invalid: 'Ce lien ne ressemble pas à une liste. Colle-le en entier, tel qu’on te l’a envoyé.'
		}
	},

	/** "Ta liste est créée !" and, from milestone 4, "Mon lien secret". */
	links: {
		createdTitle: 'Ta liste est créée\u00a0!',
		createdIntro:
			'Ce lien secret, c’est ta clé. Pas de mot de passe, pas de double. Envoie-le-toi pour ouvrir ta liste sur ton ordi, et à personne d’autre.',
		createdLoss: 'Si tu le perds, personne ne pourra te le renvoyer.',
		bookmark: 'Ajoute cette page à tes favoris pour la retrouver.',
		createdDone: 'Ajouter mes souhaits',
		adminLabel: 'Ton lien secret, pour gérer ta liste',
		shareLabel: 'Lien pour la famille',
		sendToDevice: 'Envoyer sur un autre appareil',
		copyAdmin: 'Copier mon lien secret',
		copyShare: 'Copier le lien pour la famille',
		/** Text that goes with the link in the phone's share sheet. */
		shareText: 'Mon lien secret pour gérer ma liste de souhaits',
		adminCopied: 'Lien secret copié. Garde-le pour toi.',
		adminCopiedForDevice:
			'Lien copié. Colle-le dans un message ou une note pour l’ouvrir sur ton ordinateur.',
		secretTitle: 'Tes deux liens',
		secretIntro:
			'Le lien secret ouvre ta liste sur n’importe quel appareil. Garde-le pour toi\u00a0: avec lui, on peut tout modifier.',
		shareCopied: 'Lien copié. À toi d’ameuter la famille\u00a0!'
	},

	/** Pieces of a wish tag, shared by the owner and family views. */
	wish: {
		/** "Le code des sapins": what one to three trees mean. */
		legendTitle: 'Le code des sapins',
		priority: { 1: 'Ce serait sympa', 2: 'Ça me ferait plaisir', 3: 'J’en rêve' } as Record<
			1 | 2 | 3,
			string
		>,
		priorityAria: (n: number) => `Priorité ${n} sur 3`,
		/** The shop link under a wish: the site's name and an arrow. */
		shopLink: (host: string) => `${host} ↗`
	},

	/** The owner page, `/a/…`. */
	owner: {
		intro: 'Ici, tu ne vois que tes souhaits. Qui offre quoi, c’est top secret.',
		addWish: 'Ajouter un souhait',
		secretLink: 'Mon lien secret',
		/** The header's copy button has no field to select when copying fails. */
		copyShareFailed:
			'La copie n’a pas marché ici. Ouvre «\u00a0Mon lien secret\u00a0» pour copier le lien à la main.',
		empty: 'Ta guirlande est vide. Accroche ton premier souhait\u00a0!',
		menuLabel: (name: string) => `Options pour ${name}`,
		edit: 'Modifier',
		received: 'Marquer comme reçu',
		check: 'Vérifier s’il est acheté',
		delete: 'Supprimer',

		form: {
			addTitle: 'Ajouter un souhait',
			editTitle: 'Modifier le souhait',
			name: 'Souhait',
			namePlaceholder: 'Des chaussettes en laine, un livre, une sortie…',
			priority: 'Ça te fait envie à quel point\u00a0?',
			price: 'Prix',
			priceHint: 'facultatif, en euros',
			pricePlaceholder: '35',
			url: 'Lien',
			urlHint: 'facultatif',
			urlPlaceholder: 'https://',
			note: 'Remarque',
			noteHint: 'facultative',
			notePlaceholder: 'Taille, couleur, où le trouver',
			submitAdd: 'Ajouter un souhait',
			submitEdit: 'Enregistrer',
			saving: 'On accroche…'
		},
		added: 'Souhait ajouté',
		edited: 'Souhait modifié',

		receivedTitle: (name: string) => `Marquer «\u00a0${name}\u00a0» comme reçu\u00a0?`,
		receivedBody:
			'Il disparaît de la liste pour tout le monde, avec ses réservations. C’est définitif.',
		receivedYes: 'Marquer comme reçu',
		receivedDone: 'Marqué comme reçu. Profite bien\u00a0!',

		deleteTitle: (name: string) => `Supprimer «\u00a0${name}\u00a0»\u00a0?`,
		deleteBody: 'Il disparaît de la liste pour tout le monde. C’est définitif.',
		deleteYes: 'Supprimer le souhait',
		deleted: 'Souhait supprimé',

		/** The spoiler check, hidden in the ⋯ menu. */
		checkTitle: 'Tu veux vraiment savoir\u00a0?',
		checkBody: (name: string) =>
			`Tu sauras si quelqu’un offre «\u00a0${name}\u00a0». Pas qui, mais quand même.`,
		checkYes: 'Montre-moi',
		checkNo: 'Garder la surprise',
		bought: 'Acheté',
		boughtBody: 'Quelqu’un s’en occupe. Prépare ta tête de surprise.',
		notBought: 'Pas encore acheté',
		notBoughtBody: 'Personne ne l’a encore réservé. Patience.',

		deleteList: 'Supprimer ma liste',
		deleteListTitle: 'Supprimer ta liste\u00a0?',
		deleteListBody:
			'Tous les souhaits, réservations et prénoms disparaissent, et le lien de la famille ne marchera plus. C’est définitif.',
		listDeleted: 'Liste supprimée'
	},

	/** The family page, `/w/…`. */
	family: {
		intro:
			'Réserve un souhait pour l’offrir. Les autres verront qu’il est pris, sans savoir par qui. Chut.',
		/** Under "Le code des sapins". The two halves around each bold word. */
		howClaim: 'Réserver',
		howClaimText: ', c’est l’offrir toi-même.',
		howChip: 'On se cotise\u00a0?',
		howChipText: ', c’est pour un cadeau à plusieurs.',
		howIdea: 'Proposer une idée',
		howIdeaText: ', c’est ajouter un cadeau que seule la famille verra.',

		youAre: 'Tu es',
		notYou: 'Ce n’est pas toi\u00a0?',
		pickName: 'Choisir ton prénom',
		hello: (name: string) => `Salut ${name}\u00a0!`,

		claim: 'Réserver',
		release: 'Libérer',
		chip: 'On se cotise\u00a0?',
		chipOn: 'Je me cotise ✓',
		taken: 'Déjà pris',
		yours: 'C’est toi qui l’offres',
		takenAria: (name: string) => `${name}, déjà pris`,
		yoursAria: (name: string) => `${name}, réservé par toi`,

		claimed: 'Réservé\u00a0! Motus et bouche cousue.',
		released: 'Libéré. Les autres peuvent le réserver.',
		chipAdded: 'Noté\u00a0! Les autres verront ton prénom.',
		chipRemoved: 'Tu ne te cotises plus pour celui-ci',

		/** The baubles under a wish that people want to chip in on. */
		interestedLabel: 'Prêts à participer',
		interestYou: 'Toi',
		interestMany: 'Vous êtes plusieurs\u00a0: à vous de vous organiser\u00a0!',
		interestAlone: 'Personne d’autre pour l’instant. Les prochains s’accrocheront ici.',
		interestOthers: (count: number) =>
			count === 1
				? '1 personne pense se cotiser. Rejoins-la pour savoir qui.'
				: `${count} personnes pensent se cotiser. Rejoins-les pour savoir qui.`,

		empty: 'Rien d’accroché pour l’instant. Repasse bientôt\u00a0!',

		/** Gift ideas relatives add, hidden from the list's owner. */
		addIdea: 'Proposer une idée',
		ideaBy: (name: string) => `Idée de ${name}`,
		ideaMine: 'Ton idée',
		removeIdea: 'Retirer',
		ideaAdded: 'Idée accrochée\u00a0! Chut, ça reste entre vous.',
		ideaRemoved: 'Idée retirée.',
		ideaFormTitle: 'Proposer une idée',
		ideaFormIntro:
			'Toute la famille la verra, sauf la personne à qui est la liste. La proposer ne t’engage pas à l’offrir\u00a0: n’importe qui pourra la réserver.',
		ideaSubmit: 'Accrocher l’idée',
		removeIdeaTitle: 'Retirer ton idée\u00a0?',
		removeIdeaBody: 'Elle disparaîtra pour toute la famille.',

		/** "Qui va là ?", the name picker. */
		whoTitle: 'Qui va là\u00a0?',
		whoIntro:
			'Choisis ton prénom, pour que les autres sachent avec qui se cotiser. Ce téléphone s’en souviendra.',
		whoAddLabel: 'Pas dans la liste\u00a0? Ajoute ton prénom',
		whoFirstLabel: 'Ton prénom',
		whoPlaceholder: 'Ton prénom',
		whoSubmit: 'C’est moi',

		/** Shown when the owner's own browser opens the family link. */
		gateTitle: 'Hé, c’est ta liste\u00a0!',
		gateBody: 'De ce côté, on voit ce qui est déjà réservé. Si tu regardes, adieu la surprise.',
		gateBack: 'Je ne veux pas savoir',
		gateStay: 'Je regarde quand même'
	},

	/** The landing page's lower half (milestone 6). The example list arrives in milestone 7. */
	landingSteps: {
		title: 'Le plan, en trois temps',
		step: (n: number) => `Étape ${n}`,
		steps: [
			[
				'Fais ta liste',
				'Un souhait, un lien si tu veux, un prix si tu oses. Et des sapins pour dire à quel point tu y tiens.'
			],
			[
				'Envoie le lien',
				'La famille l’ouvre, choisit son prénom, et c’est tout. Pas de compte à créer, promis.'
			],
			[
				'Fais semblant de rien',
				'Ils réservent en douce ou se cotisent à plusieurs. Personne n’achète deux fois la même chose, et toi tu ne sais rien.'
			]
		] as const,
		previewTitle: 'À quoi ça ressemble',
		demoLink: 'Jeter un œil à la liste de Guillaume'
	},

	/** Error pages. Unknown links get `notFound`, which never says which part was wrong. */
	errorPage: {
		notFoundTitle: 'Cette liste s’est envolée',
		notFoundBody:
			'Le lien est peut-être incomplet, ou la liste a été supprimée. Redemande-le à la personne qui te l’a envoyé.',
		notFoundHome: 'Créer ma propre liste',
		otherTitle: 'Quelque chose a coincé',
		otherBody: 'Recharge la page dans un instant.',
		otherHome: 'Retour à l’accueil'
	},

	/** `npm run create-list`, for operations and testing. */
	cli: {
		usage:
			'Usage\u00a0: npm run create-list "<titre>"   (ou\u00a0: npm run create-list -- --owner Anne)',
		/** The script lines these labels up and adds " : " and the link. */
		adminLabel: 'Lien secret (propriétaire)',
		shareLabel: 'Lien pour la famille',
		dbNotReady:
			'La base locale n’est pas initialisée. Lance d’abord\u00a0: npm run db:migrate:local'
	}
} as const;
