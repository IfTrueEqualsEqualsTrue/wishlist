# Wishlist app – Claude Code build brief (v3)

Paste this document into Claude Code as the starting prompt. Build the app exactly as specified, ask before deviating, and stop at each milestone for review.

Dec 1, 2026 · @Guillaume · v3: everything decided while prototyping, plus the landing entry points

**Visual and interaction reference:** the clickable prototype at https://claude.ai/artifact/DrCKQjBcvUXic39EVvfZcQ (private to me; I will share the HTML file on request). Where this brief and the prototype disagree, this brief wins. The prototype keeps everything in the browser. It has no backend, and its "Prototype" bar (Accueil / Propriétaire / Famille / Réinitialiser) is not part of the product.

## What changed since v1

- **Landing page with three ways in.** "Ma liste" when the browser knows your list, "Commence ta liste" otherwise, and "On t'a envoyé un lien ?" for relatives. The product has no navigation tabs; owners bookmark their admin page.
- **Several owners.** A public landing page lets anyone create their own list. There is still one list per person, and still no accounts. An owner can manage their list from any device by sending themselves the admin link.
- **French UI.** All copy is in French and uses "tu". Prices, quotes and punctuation follow French conventions.
- **Font.** Vole replaces Modern Munchkin / DynaPuff as the display face.
- **Responsive design.** The phone layout is a garland down the left edge. On tablet the garland hangs in swags across the screen. Desktop adds a fixed side panel (the "mantel") next to the swags.
- **New safeguards for owners.** An owner who opens their own family link gets a spoiler warning. Owners can delete their whole list, and can reopen their secret link from the owner page.
- **Open decisions from v1 are now settled.** See "Product decisions".

## Goal and product rules

Build a minimal, Christmas-themed shared wishlist for families. Each owner keeps an open-ended list of wishes. Relatives open a shared link, secretly claim wishes to buy, and the owner never sees who claimed what. There are no accounts.

**Roles**

- **Visitor:** lands on `/`. From there they can create their own list, open a list someone sent them (by pasting the link or the code), or reopen their own list if this browser knows it. See "Landing page"; there is no other navigation.
- **Owner:** uses a secret admin link. Adds, edits and deletes wishes, runs the spoiler check, marks wishes as received, copies the family link, and can delete the whole list.
- **Relative:** uses a list's shared link. Picks a name on first visit (stored in the browser, no password). Claims, releases, signals group interest, and proposes gift ideas the owner never sees.

**Wish fields:** name, link (optional), price in euros (optional, shown on the tag), priority (1 to 3 trees), note (optional).

**Rules the app must enforce**

1. The owner's pages and API responses never contain claim, interest, participant or gift-idea data. Not even counts.
2. A claimed wish shows as taken to all other relatives, so nobody buys it twice.
3. A relative can release only their own claims.
4. "On se cotise ?" (the chip-in button) lets several relatives flag a wish they might buy together. Relatives who flagged it see each other's names. Other relatives see only how many people flagged it, with no names. People coordinate outside the app; there is no chat.
5. Spoiler check: a per-wish action in the owner view. After a confirmation it returns only bought or not bought. It is hidden in the wish's ⋯ menu.
6. Mark as received: after a confirmation, the wish and all its claims and interest are permanently deleted. There is no archive.
7. The owner always sees a visible button that copies the family link.
8. Data from one list is never readable through another list's tokens.
9. No price filter, no occasions, no notifications, no accounts.

## Product decisions

These are decided. Apply them unless I say otherwise.

- **Claims and interest.** A wish is either claimed or has interested people, and anyone can claim an unclaimed wish. Claiming a wish clears its interest list.
- **Taken wishes.** Other relatives see "Déjà pris" on the back of the tag, with the wish name and no claimer's name. Only the person who claimed it sees it as theirs ("C'est toi qui l'offres"), with a "Libérer" button.
- **Sort order.** Highest priority first, then oldest first. The same order applies to owner and relatives.
- **Gift ideas from the family.** A relative can add a gift idea ("Proposer une idée") with the same fields as a wish, minus the priority. Relatives see it after the owner's wishes, labelled "Idée de {prénom}", and can claim it or chip in like any wish: adding an idea doesn't claim it. Only its author can remove it ("Retirer"), and not once someone else has claimed it. The owner never sees ideas, and they don't count toward the owner's 200 wishes (ideas have their own limit of 200).
- **Delete vs received.** The owner menu has both "Marquer comme reçu" and "Supprimer". Both delete permanently; only the confirmation copy differs.
- **One list per person, usable on all their devices.** Each person is expected to keep only their own list. The admin link works on any device: an owner who creates the list on their phone sends the link to their computer and edits from there. A device remembers "my list" from the moment it opens the admin link, whether it created the list or not. The server cannot know who a person is without accounts, so the per-IP creation limit is what stops abuse (see "Backend changes").
- **Opening your own family link.** If a browser that owns a list opens that list's family link, a sheet warns first. Its title is "Hé, c'est ta liste !". It offers "Je ne veux pas savoir" (back to the owner view) or "Je regarde quand même".
- **Losing the admin link.** If the owner loses it, the list cannot be recovered. The creation screen says so plainly. Optional email recovery comes later, together with the custom domain (see "Later").
- **Inactive lists.** A list with no activity for 18 months is deleted automatically, with everything in it. Activity means any owner or relative write.
- **Showing the admin link again.** "Mon lien secret" in the owner header reopens both links. It reads the admin token from the current URL, because the server stores only its hash.

## Stack, structure and conventions

Total running cost must stay at 0 EUR (a custom domain is optional).

| Layer     | Choice                                                                               |
| --------- | ------------------------------------------------------------------------------------ |
| App       | SvelteKit, TypeScript, mobile first                                                  |
| Hosting   | Cloudflare Workers/Pages via `@sveltejs/adapter-cloudflare`, auto-deploy on git push |
| Database  | Cloudflare D1 (SQLite) with Drizzle ORM and migrations                               |
| Tests     | Vitest for the access rules                                                          |
| Local dev | `wrangler` with a local D1 database                                                  |

**Conventions**

- Keep it small: no UI framework, no component library, plain CSS with custom properties for design tokens. Copy the tokens from the prototype.
- All data access goes through server-only modules under `src/lib/server/`. Page and API handlers call them, never the database directly.
- No realtime. Refetch the list when the tab regains focus.
- No analytics, no third-party scripts (no CAPTCHA widget either), no cookies. localStorage holds only these first-party keys:
  - `wl:owner` holds `{ adminToken, shareToken }` for the owner's list. It is written whenever the browser opens a valid admin URL, not only at creation.
  - `wl:participant:<shareToken>` holds the relative's participant ID for that list.
- Keep the CLI script `npm run create-list "<title>"`. It calls the same server module as the landing page and prints both URLs. It is for operations and testing.
- Write a short README covering local dev, migrations, deployment to Cloudflare and the `create-list` script.

## Data model

| Table             | Columns                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| `lists`           | id, title, owner\_name, admin\_token\_hash (unique), share\_token (unique), created\_at, updated\_at |
| `items`           | id, list\_id, name, url, price\_cents (nullable), priority (1 to 3), note, suggested\_by (participant, null for the owner's wishes), created\_at, updated\_at |
| `participants`    | id, list\_id, name (unique per list, case-insensitive), created\_at                                  |
| `claims`          | item\_id (unique), participant\_id, created\_at                                                      |
| `interests`       | item\_id, participant\_id (primary key on both), created\_at                                         |
| `creation_limits` | ip\_hash, day (YYYY-MM-DD), count; primary key on (ip\_hash, day)                                    |

- Deleting an item cascades to its claims and interests. Deleting a list cascades to its items, participants, claims and interests. Enable `PRAGMA foreign_keys` in D1 and test the cascade.
- Add an index on `items.list_id` and `participants.list_id`.
- Every claim and interest write checks that the item and the participant belong to the same list as the share token. Do this check in the server module, not only in the UI.

## Routes and access

| Route                                                       | Who       | Notes                                                            |
| ----------------------------------------------------------- | --------- | ---------------------------------------------------------------- |
| `GET /`                                                     | anyone    | Landing page with the create form                                |
| `POST /api/lists`                                           | anyone    | Creates a list; see "Creating a list"                            |
| `/a/[adminToken]`                                           | owner     | Owner view and owner API                                         |
| `POST /a/[adminToken]/items`, `PATCH`/`DELETE …/items/[id]` | owner     | Add, edit, delete, mark as received                              |
| `POST /a/[adminToken]/items/[id]/check`                     | owner     | Returns `{ bought: boolean }` and nothing else                   |
| `DELETE /a/[adminToken]`                                    | owner     | Deletes the list and everything in it                            |
| `/w/[shareToken]`                                           | relatives | Relative view and relative API (participants, claims, interests, ideas) |

- Tokens are random. The share token has at least 128 bits (22 base62 characters). The admin token has 256 bits (43 base62 characters). Store only a SHA-256 hash of the admin token and compare in constant time.
- Unknown tokens return a 404 page, "Cette liste s'est envolée", with a link to `/`. The page never hints at which part was wrong.
- Owner endpoints must be built from queries that never select from `claims`, `interests` or `participants`. The one exception is the spoiler check, which selects only whether a claim exists.
- Share-token endpoints never return the admin token or its hash.
- Relative identity: the first visit asks for a name (choose an existing one or add a new one). The participant ID is stored in `wl:participant:<shareToken>`, and every relative write sends it. There is no authentication; this is accepted for family use.
- **Response headers on `/a/*` and `/w/*`:**
  - `Referrer-Policy: no-referrer`. Owners click wish links to shops, and the admin token must not leak in the Referer header.
  - `X-Robots-Tag: noindex`.
  - `Cache-Control: no-store`.
- Wish links open with `rel="noopener noreferrer"` and accept only `http` and `https` URLs.

## Creating a list (new)

**Form** on `/`:

- "Ton prénom" (required, 40 characters max).
- "Nom de la liste" (optional, 80 characters max). It defaults to "La liste de {prénom}", or "La liste d'{prénom}" when the name starts with a vowel or h.
- A hidden honeypot field named `website`.

**Server, `POST /api/lists`:**

1. If the honeypot is filled, return 201 with a fake response and create nothing.
2. Hash the client IP with a secret daily salt (`CREATION_SALT` env var plus the date), so no raw IP is stored. Reject with 429 when that hash has already made 3 lists today. Error copy: "Trop de listes créées depuis cette connexion aujourd'hui. Réessaie demain."
3. Validate the lengths and trim the inputs.
4. Generate both tokens and store the admin token's hash.
5. Return `{ adminUrl, shareUrl }` once. The admin URL can never be fetched again.

**Client:**

- Save `{ adminToken, shareToken }` in `wl:owner` and go to the admin URL.
- Show the "Ta liste est créée !" sheet. It holds both links, each with a copy button, and the line "Ce lien secret, c'est ta clé. Pas de mot de passe, pas de double."

**Using the list on several devices:**

- The "Ta liste est créée !" sheet and the "Mon lien secret" sheet both have an "Envoyer sur un autre appareil" button. It opens the native share sheet (`navigator.share`: AirDrop, Messages, Notes, email to yourself). Where sharing isn't supported, or fails with anything other than a cancel, it copies the link instead. The copy for these sheets tells owners to send the link only to themselves.
- Opening the admin URL on any device saves `wl:owner` there. That device's landing page then shows "Ta liste t'attend", and the own-list warning protects it too.

**Returning visitors:** if `wl:owner` is set and its list still exists, the landing page shows the "Ma liste" block instead of the create form (see "Landing page"). If the list was deleted (the owner fetch returns 404), clear `wl:owner` and show the form again.

**Deleting a list:** "Supprimer ma liste" sits at the bottom of the owner page. After a confirmation, it deletes everything, clears `wl:owner`, and returns to `/`.

**Example list:** seed one demo list with the prototype's sample data. Its family link is shown on the landing page as "Jeter un œil à la liste de Guillaume". A daily Cloudflare Cron Trigger (free) resets it, because the demo is public and visitors will change it.

## Backend changes from v1

This is the summary to build from. Don't start the backend before milestone 2.

1. **Schema:** `lists` gains `owner_name`, `updated_at` and unique constraints on both tokens. `items` gains `updated_at`. The new `creation_limits` table backs the rate limit. List deletion cascades.
2. **New public endpoint** `POST /api/lists`, with the honeypot, the IP-hash rate limit, length validation and one-time token return.
3. **New owner endpoint** `DELETE /a/[adminToken]`.
4. **Scoping:** every query takes the list ID resolved from the token, and every write checks that the item and participant belong to that list. This matters now that many lists share one database.
5. **Limits per list:** 200 items, 50 participants. Field lengths: wish name 120, note 500, URL 2048, participant name 40. Return a 422 with French error copy when a limit is hit.
6. **Headers:** `no-referrer`, `noindex` and `no-store` on token routes.
7. **Cron Trigger (daily):**
   - Resets the demo list.
   - Deletes lists whose `updated_at` is older than 18 months. Every owner or relative write updates `lists.updated_at`.
   - Removes `creation_limits` rows older than 2 days.
8. **Secrets:** `CREATION_SALT` as a Wrangler secret.
9. **The CLI** `create-list` reuses the creation module and skips the rate limit.
10. **Tests to add:**
    - A list's tokens never read or write another list's data.
    - The creation limit triggers on the 4th list from the same IP hash in a day.
    - Creation never returns the admin token after the first response.
    - Deleting a list removes all its rows.
    - Share-token responses never contain the admin token or its hash.
    - The v1 tests still pass: owner responses contain no claim, interest or participant data, and a relative can release only their own claim.

Free-tier check: Workers allow 100,000 requests a day, D1 allows 5 million reads a day with 5 GB of storage, and Cron Triggers are included. Family traffic stays far below these limits.

## UI design direction

**Concept: a garland of gift tags.** Wishes are not cards. Each wish is a kraft-paper gift tag with chamfered corners and a gold-ringed string hole, tied to its own bulb on a garland. Avoid the generic card kit: no identical rounded boxes with soft grey shadows, no gradient washes, no all-caps eyebrow labels.

**Garland and bulbs**

- The garland is a twisted cord (two greens in diagonal stripes). It has no lights of its own.
- Each tag has exactly one bulb. Bulb colours cycle through gold, cranberry and frost, in that order, by position.
- The tag's string starts at the vertical centre of its bulb and ends in the tag's hole.

**Responsive layouts**

- **Phone (under 720 px):**
  - One left-aligned column.
  - The cord runs down the left edge, and each string runs from its bulb to the hole in the tag's top-left corner.
- **Tablet (720 to 1099 px):**
  - The header sits on top, with a "Le code des sapins" key in one row.
  - Below it, the garland hangs in swags across the screen, two tags per row. A swag is one scallop per column, with gold hooks at the column edges.
  - A bulb hangs at the low point of each scallop. Its tag drops straight down, with the hole at the top centre and the top corners cut.
- **Desktop (1100 px and wider):**
  - A sticky "mantel" panel 360 px wide on the left holds the title, actions and tree key. A large tree made of the same stacked triangles sits at its foot, with a gold star.
  - The swags are on the right: two columns, or three from 1380 px.
  - Change the layout on resize without replaying the swing.

**Priority is trees.** Each wish shows one to three small pine trees, drawn as stacked triangles in SVG. The key reads: 3 = "J'en rêve", 2 = "Ça me ferait plaisir", 1 = "Ce serait sympa".

**Palette**

- Spruce night `#12302B` (background), with `#1A3F38` for raised surfaces
- Snow `#F4F7F6` (text and surfaces)
- Cranberry `#B3243B` (actions)
- Kraft `#C9A27A` (tags), with `#B88E64` for the back of a tag
- Frost `#CFE3E8` and gold `#E8B04A` (small accents only)

**Texture and depth**

- **Background:** a fine woven twill (two diagonal hairline patterns), a light SVG grain, a soft frost light from the top-left and a darker bottom-right corner. Use no dot patterns. Fix the backdrop to the viewport.
- **Shadows:** tags use `clip-path`, which removes `box-shadow`, so each hanging element casts a `drop-shadow` filter instead: a soft 12 px shadow plus a tight 2 px one. The swag cord casts a small shadow too.

**Type**

- **Display** (titles, prices, tag names): **Vole**, self-hosted as a WOFF2 file in `static/fonts/`. Until I provide the file, use Fredoka from Google Fonts as the fallback. Ask me for the file before the design pass.
- **Body:** Bricolage Grotesque.
- Sentence case everywhere. Line length under 70 characters.

**States, shown by action**

- **Claim:** a cranberry ribbon wraps the tag, crossing near the bottom-right corner with a bow where the bands meet. It animates once (vertical band, then horizontal band, then bow). Text never sits under the ribbon; the tag reserves padding for it.
- **Taken (other relatives' view):** the back of the tag, in a darker kraft, with the same full ribbon cross. "Déjà pris" and the wish name sit in the top-left area, clear of the ribbon. The ribbon is never interrupted.
- **Interested:** small baubles hang under the tag. Names appear only for people who also flagged the wish.
- **Owner view:** plain tags with no states. The spoiler check lives in the ⋯ menu, behind a confirmation.

**Landing page**

The landing page is the only entry point. The product has no navigation tabs: the prototype's Accueil / Propriétaire / Famille bar exists only for testing. Owners reach their list through the "Ma liste" block or a bookmark; relatives through the link they were sent or the "On t'a envoyé un lien ?" block.

- **Title:** "Psst… qu'est-ce qui te ferait plaisir ?", followed by "Accroche tes envies, envoie le lien à la famille. Ils complotent en secret, toi tu fais semblant de rien."
- **Block 1, "Ma liste"** (only when `wl:owner` is set and the list exists): a large kraft tag titled "Ta liste t'attend". It shows the list title, the wish count, "Ouvrir ma liste" and "Copier mon lien secret", and the line "Une liste par personne. Le Père Noël a ses limites."
- **Block 1, "Commence ta liste"** (otherwise): the create form, as a large kraft tag. See "Creating a list".
- **Block 2, "On t'a envoyé un lien ?":** one field, "Colle le lien ou le code", and an "Ouvrir la liste" button.
  - It accepts a full family link (`…/w/<code>`) or the code alone, meaning the share token. Trim spaces, take the segment after `/w/` if present, check it is 22 base62 characters, and go to `/w/<code>`.
  - If the pasted text is an admin link (`…/a/<token>`), go there. It is the visitor's own key.
  - Anything else shows "Ce lien ne ressemble pas à une liste. Colle-le en entier, tel qu'on te l'a envoyé." An unknown but well-formed code leads to the "Cette liste s'est envolée" page.
  - The code is the 22-character share token, so in practice people paste the link. A short, typeable code is listed under "Later".
- **Example:** a "Jeter un œil à la liste de Guillaume" link to the demo list's family view.
- **Bookmarks:** after creation, the "Ta liste est créée !" sheet also says "Ajoute cette page à tes favoris pour la retrouver." The owner page sets a clear `<title>` (the list title) so the bookmark reads well.
- **"Le plan, en trois temps":** three step tags on the garland, labelled "Étape 1" to "Étape 3": "Fais ta liste", "Envoie le lien", "Fais semblant de rien".
- **"À quoi ça ressemble":** the example list's first wishes, hanging read-only.
- **Desktop:** the hero and form sit in the mantel panel.

**Motion:** one moment only. On load, the tags swing once on their strings: around the bulb on phone, around the top centre on wide screens. Everything else responds to a tap. Respect `prefers-reduced-motion`.

**Quality floor:** readable contrast, visible keyboard focus, touch targets of at least 44 px, no horizontal scroll at 360 px wide, and `lang="fr"`.

## Copy (French, "tu")

**Tone:** playful and a little conspiratorial, like a family secret ("on complote, chut"). Use garland verbs ("accrocher") where they fit naturally. No marketing claims ("gratuit", "simple", "la meilleure"): this is a family toy, not a product. Error messages stay plain and useful, with jokes only in confirmations, toasts and empty states. Avoid gendered forms (prefer "Fais semblant de rien" to "Fais l'innocent").

| Where            | Text                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner actions    | "Ajouter un souhait", "Copier le lien pour la famille", "Mon lien secret", "Modifier", "Marquer comme reçu", "Vérifier s'il est acheté", "Supprimer", "Supprimer ma liste"                |
| Relative actions | "Réserver", "Libérer", "On se cotise ?" / "Je me cotise ✓", "Proposer une idée", "Retirer"                                                                                                                            |
| Relative states  | "Déjà pris", "C'est toi qui l'offres"                                                                                                                                                 |
| Empty, owner     | "Ta guirlande est vide. Accroche ton premier souhait !"                                                                                                                                   |
| Empty, relative  | "Rien d'accroché pour l'instant. Repasse bientôt !"                                                                                                                                   |
| Spoiler check    | "Tu veux vraiment savoir ?", then "Montre-moi" or "Garder la surprise". Result: "Acheté" ("Prépare ta tête de surprise.") or "Pas encore acheté" ("Patience.")                        |
| Name picker      | "Qui va là ?", "Pas dans la liste ? Ajoute ton prénom", "C'est moi"                                                                                                                   |
| Toasts           | "Réservé ! Motus et bouche cousue.", "Lien copié. À toi d'ameuter la famille !", "Salut {prénom} !"                                                                                   |
| Landing          | "Commence ta liste", "Créer ma liste", "Ta liste est créée !", "Ta liste t'attend", "Une liste par personne. Le Père Noël a ses limites.", "Jeter un œil à la liste de Guillaume" |

- Errors say what went wrong and what to do next, without apologizing. Example: "Écris le prix en chiffres, par exemple 24 ou 24,90."
- Prices use `fr-FR` formatting ("89 €", "12,50 €").
- Use a non-breaking space before `? ! :` and inside « ». Use typographic apostrophes.

## Build order and acceptance criteria

Work in these milestones and stop after each one so I can review. Do not skip ahead.

0. **Prototype (done):** the UI and UX in the reference artifact.
1. **Scaffold:** SvelteKit with TypeScript, the Cloudflare adapter, D1 and Drizzle, migrations for the v2 schema, the `create-list` script, and a README. Done when the script creates a list locally and prints both links.
2. **Access layer and tests:** the server modules for lists, items, participants, claims, interests and creation limits, plus the Vitest tests listed under "Backend changes". Done when the tests prove:
   - no owner response contains claim, interest or participant data;
   - a relative can release only their own claim;
   - one list's tokens cannot reach another list's data;
   - the creation limit works.
3. **Landing and creation:** `/` with its three blocks ("Ma liste", "Commence ta liste", "On t'a envoyé un lien ?"), `POST /api/lists`, the "Ta liste est créée !" sheet, `wl:owner`, the "Ta liste t'attend" state, and list deletion. Unstyled but functional.
4. **Owner view:** add, edit and delete wishes, the copy-link button, "Mon lien secret", mark as received with confirmation, and the spoiler check with confirmation. Unstyled but functional.
5. **Relative view:** name selection, claim, release, "On se cotise ?", the taken and interested states, and the own-list warning. Unstyled but functional.
6. **Design pass:** match the prototype. That covers the garland and bulbs, the swags and the mantel panel, the texture and shadows, the tree priorities, Vole, the ribbon and swing animations, and reduced motion. Check at 360, 820 and 1440 px wide.
7. **Deploy:** create the Cloudflare project and D1 database, set `CREATION_SALT`, run the migrations remotely, seed the demo list and its daily reset, deploy, and confirm the links work on a phone.

**The project is done when**

- a visitor can create a list from `/` and gets both links once;
- the same browser sees "Ta liste t'attend" instead of a second form;
- the owner can add a wish and copy the family link;
- a relative can claim it, and a second relative sees it as taken;
- the owner's page and network responses show no trace of the claim;
- the spoiler check reports bought after confirmation;
- marking as received removes the wish for everyone;
- two lists never see each other's data;
- the whole thing runs on free tiers.

## Later (not in this build)

- **Custom domain.** Launch on the free `*.workers.dev` / `*.pages.dev` address. Keep the origin in one config value so a domain can be added without code changes.
- **Short family codes.** A 6 to 8 character code that people can type, as an alias for the share token. This needs rate limiting on lookups, because short codes can be guessed.
- **Email recovery of the admin link.** An optional email field that receives the admin link once. Do this after the custom domain, because sending email requires verifying a domain you own. Free tiers exist (Resend, Brevo), but they are third parties, and the feature needs a privacy note.

## Open questions

None right now.
