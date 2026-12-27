# Petalpost

Petalpost is a website where anyone can design an invitation in the browser and share it.
This README tells developers how to install, run, test, deploy and contribute to it.

## Overview

A visitor chooses a template on its preview page, then adds names, a date and an address and picks the accent color, the envelope and the wax seal.
The editor then downloads the invitation as a PNG or publishes it to collect replies.
Guests reply from the invitation link, and the host sees the replies and totals on the tracker, which the host's account opens.
The pages are static HTML, CSS and JavaScript.
API functions on the same origin store published invitations and replies in Neon Postgres.
It runs at `https://www.petalpost.ro`.

See the [glossary](GLOSSARY.md) for the terms used to describe invitations and replies and the [domain decisions](docs/decisions/) for the choices behind their behavior.

## Quick start

### Prerequisites

- pnpm 12.18.0 on your PATH, installed standalone or through `corepack enable pnpm`.

`package.json` pins pnpm 12.18.0 in `packageManager`.
`devEngines.runtime` pins Node.js 26.13.1, and pnpm installs it into `node_modules/.bin`.
Every `pnpm` script runs on the pinned Node.js, whatever version is installed globally.

### Installation

```bash
git clone https://github.com/mdulea/petalpost.git
cd petalpost
pnpm install
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

The last command makes `git blame` skip the commit that first formatted the project with Prettier.

### Run

```bash
pnpm dev
```

The site is served at `http://localhost:3000`.
`scripts/server.js` serves the files and answers the `/api/` paths from a PGlite database in `.pglite/`, so local replies never reach Neon.
Delete `.pglite/` to start with no invitations or accounts.
The local server records account emails in a capture outbox instead of sending them. Open `http://localhost:3000/api/outbox` to read every email since the server started, with its link.
Opening the HTML files directly does not work, because browsers refuse ES modules loaded from the file system.

## Usage

With `pnpm dev` running:

1. Open `http://localhost:3000/templates.html`, choose a template and click "Personalize this design" on its preview page.
2. The editor has the tabs Text, Design, Details, RSVP and Envelope, and the preview follows every change. Write the card text in Text, pick the design and an accent color in Design, and add the date, the time, the venue, the address, sub-events and any registry links in Details. In RSVP, choose whether to collect replies, set a deadline, and add menu options and questions. Dress the envelope, its liner and its seal in Envelope.
3. Click "Share", the one button that sends an invitation. The Share sheet offers the link, the image and the animated file. The image and the file need no account.
4. For the link, sign up or sign in when the sheet asks, and confirm the email address through the link in the capture outbox. Back in the editor, the sheet opens again with the same draft. Create the link to store the invitation.
5. Open the invitation link in another browser and send a reply.
6. Click "Guests and replies" in the Share sheet, or open the invitation from "My invitations" in the account menu, to see the replies and totals, or to delete the invitation.

Publishing stores the text, the template, the accent color and the envelope style on the server.
"Guest view" opens a share link that carries the same fields after the `#`. Share links sent before the editor dropped "Copy share link" still open.
A signed-out host's editor keeps the draft and the published invitation's id and link key in the browser's local storage, so a reload restores them.
The link key is the secret that the party links derive from. It opens nothing.
A signed-in host's editor saves every change to the account, and its address names the draft, so a reload or another browser opens it again.
Signing in moves the browser's draft to the account and removes it from local storage.

## Product facts

Site copy, template text and UI strings make only the claims in this section.
When the code changes one of these facts, update this section and every page that states it in the same pull request.

The promises:

- Petalpost is free. It has no paid plan, no paywall at export and no watermark on the PNG.
- Guests need no account and no email address. Hosts need no account to design or download an invitation. Publishing needs an account whose email address is confirmed, and the account owns each invitation it publishes.
- A host must be at least 16 to create an account. Petalpost does not collect ages.
- A host can create an account with an email address and a password. Petalpost stores the email address, an Argon2id hash of the password and whether the address is confirmed. It also stores the invitation drafts of a signed-in host, at most 50 for each account, and deletes them with the account. Brevo sends the account emails. Each email is plain text, shows its link, states how long the link works, and has no tracking and no marketing.
- The site sets one cookie, the sign-in cookie, only for a signed-in host. It loads nothing from another origin except Vercel Web Analytics, which sets no cookie.
- The server stores the party names the host enters on a guest list, the latest update for the parties, and when each personal link was first and last opened. Deleting the invitation deletes those names, the update and the times. Petalpost deletes the guest list, the update, its opened times and its replies at the first daily retention run after 23:59 Bucharest time on the day after the event.
- Petalpost counts a fixed set of actions per day and page language, and stores no cookie, identifier, IP address or invitation content with the counts.
- The site is in English and Romanian. Botez, Cununie and Moț exist only in Romanian.
- Petalpost stores a wish's name, text, time and visibility until it deletes the invitation. The owner can export its wishes with their account data. Guests see other guests' wishes only when a host shares the tree, and hosts can hide individual wishes.
- At the redesign release, the production functions and invitation database move to Frankfurt. Brevo delivers account emails from its European infrastructure. The privacy page describes the providers and international transfers.

A host can:

- create an account with an email address and a password of at least 10 characters that is not one of the 10,000 most common passwords, confirm the address through a link that works once for 1 hour, ask for a new link, stay signed in for 30 days and sign out;
- reset a forgotten password through an emailed link that works once for 1 hour, and that signs the account out on every device;
- change the email address after confirming the new one. Account settings also lets hosts change their password, sign out everywhere, export account data as JSON, or delete the account. The export includes drafts, owned invitations, parties, replies and wishes. It lists co-hosted invitations separately;
- choose a template from its preview page, add names, a date, a time, a venue, an address and a note, and pick one of six accent colors. The template sets the fonts;
- keep favorite designs in the browser's local storage, without an account, and see them alone in the gallery;
- pick the envelope color, the liner pattern, the seal color and the seal emblem in the editor's Envelope tab, and see the envelope open or sealed. The emblem is a leaf, a flower, a laurel, rings, a heart, a star or initials of up to 3 characters that the host types. Each template has its own default for the color, the liner, the seal color and the emblem;
- pick a text block on the card to edit it, undo and redo changes, see the card at full size, and return the text to the template's sample wording;
- see the directions link that guests get for the address, and open a guest preview, with the envelope opening and the reply form, before publishing;
- add up to 10 registry links in the Details tab, each with a title, an https address and an optional note of up to 140 characters. Publishing stops at an address that does not start with https://. Guests see no amounts, progress bars or payments;
- add up to 8 sub-events, such as the civil ceremony, the church and the party, each with a name, a date, a time and a venue, and change, reorder and remove them in the editor's Details tab;
- add up to 6 menu options, such as standard, vegetarian and child, each with a name of up to 40 characters, and rename and remove them in the RSVP tab;
- add up to 3 questions of their own, such as a song request, each of up to 100 characters, and change and remove them in the RSVP tab. The guest preview shows the reply form with them. Petalpost offers no ready-made dietary question, as [decision 0005](docs/decisions/0005-custom-questions-and-no-dietary-question.md) records;
- send the invitation from one Share button in the editor and the tracker, as a link, as a PNG image, or as one HTML file that plays the envelope opening without a connection. The image and the file need no account, and the HTML file takes no replies;
- see, before the invitation goes out, which facts are still the template's sample, which dates have passed and which sub-events have no date or place. The host can send it anyway;
- turn off replies for an invitation. Its guest page then has no reply form;
- duplicate an invitation or a draft from My invitations as a new draft;
- publish the invitation from the Share sheet and get an invitation link. A signed-out host goes to the sign-up page, or to the sign-in page in a browser that signed in before, and an unconfirmed one to the confirmation page. All return to the same draft with the Share sheet open;
- keep invitation drafts in the account while signed in. Every change in the editor saves to the account without a save button. The Drafts tab of My invitations lists the drafts, opens each one in the editor in any browser and deletes them. A draft started while signed out moves to the account at sign-in. A change to a published invitation stays in a draft until the host publishes it;
- choose the open mode or the guest-list mode on the first publish. The open mode is the default, and any guest with the invitation link replies in it. In the guest-list mode, the invitation link shows the invitation without a reply form, and the tracker shows the guest list;
- switch a published open invitation to the guest-list mode from its tracker. The invitation keeps its link and earlier replies. The public link stops taking replies. The tracker shows earlier replies under "Replies without a personal link" and counts them in the totals. The host can attach an earlier reply to a party without a reply;
- add up to 300 parties to the guest list, one name at a time, one name per pasted line or from a CSV file, and rename or delete parties from the tracker. The host can search names, filter by party status and by sub-event, see totals for the whole guest list and download it as a CSV;
- import parties from a dropped or chosen CSV file. The browser reads the file, and nothing reaches the server until the host confirms. The host picks the name, seats and language columns and sees each row before the import, with an error for each bad row, which the import skips;
- add a party with a name, default seats and language, share its personal link message by copying it or opening WhatsApp, and preview the party's page without recording an opened time. The host can revoke the link or generate a new one without changing the party's reply. The tracker shows each party's status, when its personal link was first and last opened, its reply, note and any seats over its default. The host can edit each party's reply seats, or with sub-events the answer and seats of each sub-event through the reply form. With menu options, the host edits the meal counts in the same place as the seats. With sub-events, every party is invited to all of them by default, and the host picks the sub-events of one party in its row or of every party that the search and the filters show at once;
- use the tracker to see how many parties have yet to reply and open a WhatsApp reminder for each party with an active personal link. Each reminder uses the party's language and includes its personal link. The tracker marks which reminders the host opened in the current tab session;
- set, change and clear an optional RSVP deadline in the editor or the tracker, in the open and the guest-list mode, checked in Europe/Bucharest time, and edit a party's reply in the tracker even after the deadline;
- see in the tracker of a guest-list invitation the time left before the RSVP deadline and before the guest list is deleted. In the last 7 days before the deadline, the tracker adds how many parties have not replied. The deletion shows beside the guest-list download, and in its last 3 days on Overview, where the tracker asks the host to download the guest-list CSV;
- create, rename, resize and remove tables in the guest-list tracker. The host can seat several parties at once from a table's card, move a party with the picker that each party has once a table exists or, on a desktop, by dragging the party onto the table, and see filled and free seats from accepting replies. The host can print the seating plan with each table and its parties. Removing a table clears its parties' assignments. The host can publish and unpublish the seating plan;
- write, change or remove one update of up to 500 characters for a guest-list invitation, such as "The party starts at 19:00". Every personal link and view link shows it at the top. The tracker lists one WhatsApp message per party with the update and the party's personal link, in the party's language;
- publish changes to an owned or co-hosted invitation from the account. The invitation keeps its link and replies;
- see every reply with its note and the totals on the management page, download the replies as a CSV file. With sub-events, the management page, the tracker and both CSV files show each reply's answer to each sub-event, each CSV file ends with a totals row of the yes answers and the people attending for each sub-event, and the page totals add the yes and no answers, the people attending and the replies without an answer for each sub-event. In the tracker, the totals of each sub-event count only the parties invited to it and add the invited parties without a reply. A reply saved before the host added a sub-event shows "No answer" for it and counts in neither its yes nor its no total until the guest or the host answers it. With menu options, the management page, the tracker and both CSV files show each attending reply's meal counts, the page totals add the meals of each option, and each CSV file has a column for each option and a totals row. An attending reply saved before the host added the menu shows "Menu: not given", and the page totals count such replies. With questions, the management page, the tracker and both CSV files show each reply's answers, and each CSV file has a column for each question. A reply saved before the host added a question has no answer to it;
- open the editor from "Make your own" to start a separate invitation. Publishing it gives it a new link and reply list. Earlier invitations stay in My invitations, as [decision 0001](docs/decisions/0001-start-a-new-invitation-explicitly.md) records;
- as the invitation owner, delete the invitation with its replies and wishes or manage co-host access. A co-host can use the other tracker actions;
- use the tracker tabs to check the reply counts, the RSVP breakdown, the days left and the recent replies on Overview, with buttons to edit and share the invitation above the tabs, manage parties and export replies on Guests, arrange seating on Seating, and share updates and reminders on Messages. Wishes holds the illustrated tree, its guest visibility setting and controls to hide individual wishes. Settings holds the mode, reply deadline, controls to end or delete the invitation, and co-host access. A reload keeps the open tab;
- open the tracker of an owned or co-hosted invitation from My invitations on any device. The page has Drafts, Upcoming and Past tabs.

A host cannot:

- switch back to the open mode once the guest list has a party;
- delete a single reply or edit an open-mode reply, its seats or its meal counts;
- publish more than 20 new invitations from one account in a day;
- create more than 5 accounts from one IP address in a day, or ask for more than 5 new confirmation links or 5 email address changes for one account in a day;
- ask for more than 5 reset links for one email address, or 20 from one IP address, in a day;
- keep an account whose address was not confirmed within 7 days, or an account nobody signed in to for 24 months. Petalpost emails a warning 30 days before it deletes an inactive account;
- publish a guest-list invitation without an event date;
- keep an open invitation longer than 90 days after its event date, or 90 days after its last change when it has no date. With sub-events, the event date is the latest date of its sub-events.

A guest can:

- open the invitation link in any browser, see each sub-event's name, date, time and venue, add the event to Google Calendar or Outlook.com through a link for each sub-event, or to any calendar app through a calendar file with one entry for each sub-event and reminders one day and two hours before each entry, and open directions to the address in a map in a new tab, as no page embeds a map;
- see the days left before the event, then the hours on its day;
- see the host's registry links as cards and open each one in a new tab, which gets no access to the invitation page;
- leave a wish of up to 280 characters without replying. Each browser can send three wishes per invitation. An IP address can send 20 wishes per day;
- reply with a name of up to 80 characters, whether the party attends, a party size of up to 10 and an optional note of up to 300 characters for the host. With sub-events, the guest answers yes or no with a party size for each sub-event in place of the single answer, and the reply's party size is the largest of them. With menu options, a guest who comes alone picks one, and a larger party gives the number of people for each, which add up to the reply's party size. A guest who declines gives none. With the host's questions, the guest may answer each one with up to 100 characters, whether or not the party attends. Without a personal link, one IP address can send 20 new replies to one invitation per day;
- fill in a reply and find it again after a reload. The browser keeps an unsent reply until the tab closes;
- after a reply that says yes, download a confirmation pass from the invitation link or a personal link: a PNG image with the event, the guest's name, each sub-event's answer or else the attendance, the seats and the menu counts. The browser makes it, and it has no QR code;
- view, change or withdraw an open-mode reply through its reply edit link until the RSVP deadline passes;
- open a personal link to see the party's greeting and reply on its behalf with up to 20 seats. The guest can view, change or withdraw the reply through the same link until the RSVP deadline passes, and sees the time left before it. After it passes, the personal link shows the reply read-only. While the host's seating plan is published, the personal link also shows the party's table. With sub-events, the personal link and the view link show only the sub-events the host invited the party to, and the guest answers only those;
- share a view link from the personal link. The view link shows the party's greeting and invitation and keeps the reply private;
- see the host's latest update at the top of the personal link and the view link.

A guest cannot see other guests' replies or the totals.

## Project structure

- `public/` holds every file the site serves, laid out as its URLs:
  - `index.html` is the landing page, `editor.html` is the editor and the guest view, and `manage.html` is the host's management page.
  - The occasion pages show one occasion's templates and advice. `pnpm pages` generates one page for each entry in `scripts/occasions.js` and `scripts/occasions-ro.js`, at the file that the entry names, such as `birthday-invitations.html`. Do not edit them by hand.
  - `templates.html` is the template feed, which filters every template by occasion, style and color. `pnpm pages` writes its filters and cards, and each card links to `template.html?t=<id>`, the template preview, which opens the editor with the template.
  - `occasions.html` and `ro/ocazii.html` list the occasions in each language. The generated occasion pages keep their addresses. `scripts/occasion-suites.js` renders each occasion's example and chooses the matching layout for Cununie, Botez and Moț.
  - `invitation-wording.html` and `when-to-send-invitations.html` are the guides, and `sign-up.html`, `sign-in.html`, `verify-email.html`, `reset-password.html` and `account-settings.html` are the account pages, and `my-invitations.html` lists the account's drafts and invitations. `help.html` is the Help page with its searchable questions and the contact address, and `invitation-ended.html` is the ended page, which the server sends with status 410 for every link of an ended invitation. `about.html`, `privacy.html`, `terms.html` and `404.html` are the remaining pages.
  - `ro/` holds the Romanian site: `ro/index.html`, `ro/editor.html`, `ro/manage.html`, the template feed `ro/modele.html`, the template preview `ro/model.html`, the Romanian occasion pages, the hand-written guides `ro/text-invitatii.html`, `ro/cand-sa-trimiti-invitatiile.html` and `ro/invitatii-digitale-sau-tiparite.html`, which is the only guide without an English pair, the account pages `ro/creare-cont.html`, `ro/autentificare.html`, `ro/confirmare-email.html`, `ro/resetare-parola.html` and `ro/setari-cont.html`, `ro/invitatiile-mele.html`, the Help page `ro/ajutor.html`, the ended page `ro/invitatie-incheiata.html`, and `ro/despre.html`, `ro/confidentialitate.html` and `ro/termeni.html`.
  - `js/` holds the page scripts:
    - `templates.js` is the template catalog with the accent colors and the date formats, and `templates-ro.js` its Romanian copy. Each template's artwork is `art/<id>.webp`.
    - `card-layout.js` places and scales the text of a card, without DOM access, so the Node checks import it. `card.js` paints the artwork and that text on a canvas for every preview and the PNG. It runs only in the browser.
    - `envelope.js` holds the envelope style choices, each template's default envelope style and the markup of the envelope, its seal and the suite of envelope and card. It has no DOM access, so the Node checks import it.
    - `invite.js` handles invite records with their envelope style and registry links, share links, the storage policy, update and party sub-event validation, the calendar entries with their Google Calendar and Outlook links, and the calendar file. It has no DOM access, so the Node checks import it.
    - `rsvp.js` validates replies, builds and reads private links, and provides base64url helpers. It has no DOM access, so the server and the Node checks import it.
    - `api-client.js` is the browser HTTP client and anonymous action counter, with a `410` ended-invitation hook. It has no DOM access, so the Node checks import it.
    - `csv.js` builds the replies CSV file of the management page. It has no DOM access, so the Node checks import it.
    - `guest-import.js` parses a guest-list CSV file, guesses its columns and checks each row for the import. It has no DOM access, so the Node checks import it.
    - `reply-format.js` formats sub-event answer lines, meal lines, their tracker total lines and the confirmation pass summary. It has no DOM access, so the Node checks import it.
    - `pass.js` shows the confirmation pass under a saved reply and downloads it as a PNG through html-to-image. It runs only in the browser.
    - `reply-fields.js` builds the unified reply form fields shared by the open-mode, personal-link and tracker host reply forms, including sub-event answers, menu meal counts, custom question answers, validation, counters and tab sanitization. It runs only in the browser.
    - `publish-recovery.js` and `guest-route.js` hold the DOM-free host publish recovery and five-way guest-view route transitions.
    - `gallery.js` wires every template card: the sample opening, the favorites of `favorites.js` and the filters. `dialog.js` opens the site's dialogs and shows its notices, and `session.js` remembers the signed-in state and the page to return to.
    - `guest-markup.js` builds the guest page, which `guest-view.js` shows for a published invitation and `guest-preview.js` for the preview of the host. `keepsake.js` builds the animated HTML download.
    - `share-sheet.js` is the one place where a host sends an invitation, from the editor and the tracker. `share-checks.js` lists what to look at first, and has no DOM access. `reply-draft.js` keeps an unsent reply in the tab's storage, and has no DOM access.
    - `motion.js` holds the motion rules: Web Animations API only, a new animation cancels the running one, and nothing animates under reduced motion. It runs only in the browser.
    - `opening.js` plays the envelope opening of the guest page and the samples: the flap lifts, and the card rises out of the envelope. A button skips it, and reduced motion shows the card at once. It runs only in the browser.
    - `editor.js` dispatches `editor.html` and `ro/editor.html` to `host-editor.js` or `guest-view.js` so guest visits skip host setup. `host-editor.js` runs the editor in the tabs Text, Design, Details, RSVP and Envelope, and the live preview follows every control; `manage.js` and `landing.js` are the entry modules of the tracker and the landing page, `feed.js` is the entry module of the template feed, and `template-preview.js` of the template preview. `spring.js` holds the DOM-free spring easing, and `site-header.js`, which every page loads from its generated header, shrinks the sticky header on scroll.
    - `tracker/` holds the DOM-free `coordinator.js` and `batch-parties.js` modules alongside one module for each section of the tracker, and `guest-import.js`, the CSV import of the Guests tab. `public/js/tracker/sections.js` lists them with the modes that show each one. A new section adds its module, one entry in that list and its `<section>` element in `manage.html` and `ro/manage.html`, and `check-site.js` fails when the list and the pages disagree. `page.js` is the entry module of the occasion pages and the About page. `guide.js` adds "Copy wording to editor" to it for the guides, and `help.js` adds the question accordions and the search of `help-search.js`, which has no DOM access, for the Help page.
    - `drafts.js` keeps the editor's draft in the browser's local storage for a signed-out host and in the account for a signed-in one, and moves the browser's drafts to the account at sign-in. It has no DOM access, so the Node checks import it.
    - `account.js` is the entry module of the account pages, and `my-invitations.js` of My invitations. `site-header.js` shows the account menu in place of the Sign in link to a signed-in host, opens the menu drawer and closes the header's drop-downs. `session.js` stores the page that sign-in and email confirmation return to.
    - `icons.js` injects the inline SVG sprite.
    - `analytics.js` is a classic script that sets up the Vercel Web Analytics queue.
  - `css/` holds the styles: `fonts.css`, `site.css` for the site shell and galleries, `studio.css` for the editor, `stationery.css` for the envelopes and the guest page, and `app.css` for the tracker, the account pages and the content pages. Pages load them in that order. `fonts/` holds the self-hosted fonts, and `art/` the artwork of the templates and the tabletops.
  - `vendor/html-to-image.js` is html-to-image 1.11.11, the library that renders the confirmation pass. Its license is in `THIRD_PARTY_NOTICES.txt`.
  - `sitemap.xml` lists the indexed pages. `pnpm pages` generates it; do not edit it by hand.
  - `previews/` holds one link preview image per template, and `og-image.jpg` and `ro/og-image.jpg` are the link previews of the site. `pnpm previews` generates them.
  - `favicon.svg` and `robots.txt` are the remaining site files.
- `types/globals.d.ts` declares the types of the `htmlToImage` and analytics globals for the type check.
- `api/index.js` is the Vercel Function for `/api/`, `/e/{id}` and `/ro/e/{id}` paths. Vercel requires it in `api/`.
- `server/` holds the server code. `server/api.js` matches each `/api/` request to a route and turns refusals into error responses. `server/invitations.js` owns published invitation lookup, ended-invitation checks, the one host access check of every tracker and management route, republish merging and settings updates, and `server/parties.js` owns guest-list party lookup, link secret verification, reply hydration and lockstep version updates. `server/routes/` holds the HTTP route modules, `server/routes/index.js` lists them, and `server/routes/shared.js` holds request helpers. `server/accounts.js` owns sessions and the session cookie, `server/passwords.js` holds the password rules and Argon2id hashing with `server/common-passwords.txt`, the unmodified `10k-most-common.txt` of SecLists, whose MIT license is in `public/THIRD_PARTY_NOTICES.txt`, and `server/mail.js` holds the account emails, the Brevo sender and the capture outbox. `server/event-page.js` serves the published invitations, `server/postgres.js` connects to Postgres, and `server/migrate.js` applies the SQL files in `server/migrations/`.
- `scripts/` holds the scripts a developer runs:
  - `server.js` is the local server for `pnpm dev` and the browser tests.
  - `browser-port.js` picks the port that the browser tests run the server on.
  - `build.js` copies `public/` into `dist/`, which Vercel serves.
  - `pages.js` generates the HTML that search engines must read without running JavaScript: the English and Romanian occasion pages, the hreflang links, the JSON-LD structured data on the home, occasion and guide pages, the occasions directory, the occasion links, the template feed filters and cards, the outline of each guide from its `<h2 id>` headings, every page header with its language menu and drawer, every footer, and `sitemap.xml`. It fills the regions between `<!-- generated:NAME -->` markers. `lastmod.json` keeps each indexed page's sitemap date with a fingerprint of its content. `occasions.js` holds the English occasion copy, `occasions-ro.js` holds the Romanian occasion copy, and `occasion-art.js` holds the botanical artwork and the copy of the occasions directory cards.
  - `previews.js` writes the link preview images of the site through `og-card.html` and `og-card.js`, and of each template through `preview-card.html` and `preview-card.js`.
  - `worktree.js` creates, lists and removes the worktrees that [Workflow](#workflow) describes.
  - `shot.js` writes a PNG of a page, including a locally published sample.
- `tests/` holds the checks that `pnpm check` runs:
  - `check-*.js` are the Node checks. Their headers summarize coverage.
  - `api-setup.js` starts the API with in-memory PGlite. `browser-setup.js` shares publish, reply and page readiness helpers.
  - `*.spec.js` are the browser tests. `layout.spec.js` checks the viewport breakpoints in Chromium, and the iPhone and iPad sizes in WebKit.
  - Playwright writes its output to `node_modules/.cache/playwright/`. Every tool already ignores `node_modules/`.
- `.github/workflows/checks.yml` runs the scripts of `pnpm check` on each pull request event and on each push to `main`, in parallel jobs. `tests/check-ci.js` fails when the workflow leaves a script out.
- `docs/petalpost-flow.html` is a diagram of the site flow, and `docs/decisions/` holds the recorded decisions.
- The root keeps the configs that ESLint, TypeScript, Playwright, pnpm and Vercel look for there, `package.json` with the Prettier settings, and `README.md`, `AGENTS.md`, `GLOSSARY.md` and `PRODUCT.md`, the product context for design work.

## Development

| Task                | Command                                                            |
| ------------------- | ------------------------------------------------------------------ |
| All checks          | `pnpm check`                                                       |
| Fast checks         | `pnpm check:fast`                                                  |
| Test suite          | `pnpm test`                                                        |
| Node checks         | `pnpm test:node`                                                   |
| One check file      | `pnpm exec node tests/check-invite.js`                             |
| Filtered check file | `pnpm exec node --test-name-pattern="sitemap" tests/check-site.js` |
| Check names         | `pnpm exec node --test --test-reporter=spec tests/check-site.js`   |
| One browser test    | `pnpm test:browser tests/home.spec.js -g "hero"`                   |
| Lint                | `pnpm lint`                                                        |
| Format and fix      | `pnpm fix`                                                         |
| Format check        | `pnpm format:check`                                                |
| Type check          | `pnpm typecheck`                                                   |
| Browser tests       | `pnpm test:browser`                                                |
| Site build          | `pnpm build`                                                       |
| Generate pages      | `pnpm pages`                                                       |
| Link previews       | `pnpm previews`                                                    |
| Screenshot          | `pnpm shot <path> [<selector>] <file>`                             |
| Migration plan      | `pnpm migrate --plan`                                              |

To run another check file, replace `check-invite.js` with any `tests/check-*.js` file.
The check names command runs one check file and prints the name of each check, and the `check-site.js` header names only what the file covers.
`--test-name-pattern` runs only the tests whose names match the regular expression, and `-g` does the same for browser tests.
Each targeted command finishes in seconds, so rerun the check you are working on with one of them and run `pnpm check` once at the end.
`check-filter.js` fails when a check file keeps running after its filtered tests finish.

`fix` rewrites formatting with Prettier and applies the ESLint fixes that ESLint can make itself.
It then runs `pnpm pages`, so the page dates in `scripts/lastmod.json` come from the formatted pages.
Prettier wraps code at 120 columns and leaves comments alone, so ESLint rejects a comment line longer than 120 columns, and you rewrap it by hand.
Run it before `check`. `check` reports formatting and lint errors and never rewrites a file.

`check` runs `test`, `typecheck` and `test:browser` in that order.
CI runs the same scripts in parallel jobs, splits the browser tests of each browser into shards, and fails its `checks` job when any of them fails.
In CI, a failed browser test runs once more, and a test that passes only on that retry still fails the run as flaky.
Each browser shard uploads a blob report with every test's duration.
To read them as one report, run `gh run download <run id> -p "blob-*" -D blob` and then `pnpm exec playwright merge-reports --reporter html blob/*`.

`shot` writes a PNG of a page, or of the first element that a CSS selector matches, such as `pnpm shot editor.html "#previewCard" card.png` for a template's artwork.
Without a selector, it writes the full page.
Run `pnpm shot --sample <invitation|confirmation|tracker> [<selector>] <file>` to publish a sample locally.
The confirmation sample submits a guest reply before capture.
For example, `pnpm shot --sample confirmation "#replySaved" confirmation.png` captures the reply confirmation.
It starts `scripts/server.js` on a free port with an in-memory database, so it runs next to `pnpm dev` and the browser checks, and Chromium renders the page at 1280 by 720.
When the selector matches nothing or the path answers with an error status, it writes no file and exits with status 1.
Git Bash rewrites an argument that starts with `/` into a Windows path, so write the path without the leading `/`, such as `ro/` for the Romanian home page.

`test` runs the Prettier format check, ESLint and `test:node`, which runs all `tests/check-*.js` files with the Node.js test runner.
The RSVP and site checks run the API against an in-memory PGlite database.
It does not run the type check or the browser tests.

`test:browser` starts `scripts/server.js` with an in-memory database and runs the Playwright tests in Chromium.
CI also runs the layout tests and the tests tagged `@webkit` in WebKit, because Safari sizes date and time inputs differently. The tagged tests check the focus and error descriptions of the reply form in Safari.
A local run leaves WebKit out, because Playwright's WebKit build needs Ubuntu's system libraries and fails to start on other Linux distributions.
Set `BROWSER_CHECK_WEBKIT=1` to run WebKit locally on a host that can start it, such as `BROWSER_CHECK_WEBKIT=1 pnpm test:browser --project webkit`.
Tests of one file run in parallel, and WebKit spreads its tests over at most 4 workers.
The layout tests that walk the focus through a page run once for each viewport. In WebKit, a viewport that no iPhone or iPad has is skipped.
Before the first run, install Chromium with `pnpm exec playwright install chromium`, and add `webkit` to run WebKit locally.
The main checkout and CI run the server on port 4321.
Each worktree runs it on a port between 4400 and 4999 that is derived from the worktree's path, so worktrees can run their browser checks at the same time, and a worktree gets the same port on every run.
`BROWSER_CHECK_PORT` sets the port directly, such as `BROWSER_CHECK_PORT=4322 pnpm test:browser`.
When another program already uses the port, the server exits with a message that names the port, and the run fails.
Browser tests open paths such as `/editor.html`, and lint rejects a local address with a port in a browser test.
The tests fail when a page breaks the Content-Security-Policy.

### Page languages

`ROUTE_PAIRS` in `public/js/i18n.js` pairs each English page with its Romanian page, and `en: null` or `ro: null` marks a page that exists in one language.
`alternatesFor` in the same file builds the hreflang alternate links from those pairs, and the language switch links come from `languageSwitchHref`.
`pnpm pages` writes the alternate links into every page.

### UI strings

`UI` in `public/js/i18n.js` holds the strings that scripts write into pages, with one group per feature under `en` and `ro`.
The `editor` group has the host's editor and publishing strings, `share` has the Share sheet, `guest` has the guest view and reply form, `manage` has the tracker, `account` has the messages of the account pages, and `myInvitations` has the messages of My invitations.
The `guestList` group has the tracker guest list strings, `guestImport` has the CSV import of the Guests tab, `seating` has the seating plan strings, `deadline` has the RSVP deadline strings, `countdowns` has the tracker's deadline and deletion countdowns with their nudges and the personal link's deadline countdown, `partyUpdate` has the tracker strings of the update for every party, `overview` has the stat cards, RSVP breakdown and recent replies of the tracker's Overview tab, `personal` has the party greeting, update heading, reply form and view link sharing strings, and `opening` has the open, skip and tap labels of the guest page's envelope.
The `templateFeed` group has the template feed filters, match count and empty state, and `help` has the match count and empty state of the Help page search. The `subEvents` group has the editor fields and buttons of each sub-event, and `subEventReplies` has the answers to each sub-event in the reply forms, the tracker and the CSV files. The `menu` group has the editor fields of each menu option and the meal counts in the reply forms, the tracker and the CSV files. The `questions` group has the editor fields of each custom question and the answer fields in the reply forms. The `wishes` group has the guest wish status messages and the Wishes tab's controls and status messages.
A script reads its group once, such as `UI[lang].guest`.
A new feature adds its own group under `en` and under `ro`, with the same keys in both, and leaves the other groups unchanged.
`apiMessages` in the same file holds the API error messages for both languages.
`check-invite.js` fails when a group or the API messages have a key in one language that the other lacks.

### Add an occasion

1. Add the occasion's first template as [Add a template](#add-a-template) describes, with the new category name in `category`.
2. For a Romanian occasion, add the category to `RO_CATEGORIES` in `public/js/templates.js` at its place in the Romanian order. The English order follows the order of each category's first template in `TEMPLATES`.
3. Add the category's label to `CATEGORY_LABELS` in `public/js/i18n.js` for each language that shows it.
4. Add a route to `ROUTE_PAIRS` in `public/js/i18n.js` with a `key`, the page file for each language, `null` for a language without the occasion, and `indexed: true`.
5. Add the page copy to `scripts/occasions.js`, `scripts/occasions-ro.js` or both, keyed by the category: `file`, `heading`, `description`, `lead` and `sections`. The heading is plain text without `<` or `&`. A Romanian description holds one of the Romanian search phrases from `check-site.js`. Choose its suite in `scripts/occasion-suites.js`. Add its directory card heading and line to `DIRECTORY_COPY` in `scripts/occasion-directory.js`.
6. Run `pnpm pages`. It writes the occasion page, and the occasions directory card, occasion links, headers, footers, galleries, structured data and sitemap entries of the other pages.
7. Update the tests that name occasions: the category order check in `check-invite.js` for a Romanian occasion, the card list in `check-occasion-suites.js`, and in `browser.spec.js` the list of pages that load their icons. Add the page to a page list in `layout.spec.js`.

`check-site.js` fails when a category has no label or no page copy, and when the new page has no breadcrumb, alternate links or sitemap entry.

### Add a template

1. Add an entry to `TEMPLATES` in `public/js/templates.js` with `id`, `name`, `category`, `style`, `color`, `tagline`, `typeface`, `bounds`, `colors` and `defaults`, and its artwork without text at `public/art/<id>.webp`, 800 by 1200. The comment above `TEMPLATES` explains `typeface`, `bounds` and `colors.bg`. `style` is a value of `TEMPLATE_STYLES` and `color` a value of `TEMPLATE_COLORS`, which the template feed filters by. A new style or color also needs its labels in `STYLE_LABELS` and `COLOR_LABELS` in `public/js/i18n.js`, and a new color its entries in `public/js/envelope.js`. Published invitations store the id, so never change it after release. Sample text that `defaults` leaves out comes from the category's first template.
2. For a template in one language only, set `locales`, such as `locales: ['ro']`, and write `name`, `tagline` and `defaults` in that language.
3. For a template in both languages, add its Romanian `name`, `tagline` and `defaults` to `RO_TEMPLATE_COPY` in `public/js/templates-ro.js`, keyed by the id.
4. Run `pnpm pages`. It writes the template into the gallery of the occasion page and into the template feed.
5. Run `pnpm previews`. It writes the template's link preview image into `public/previews/`.
6. Update the tests that count templates: for a Moț template, the id list in `check-invite.js` and the Moț preview and gallery tests in `browser.spec.js`.

`check-contrast.js` fails when the template's colors or an accent swatch on its background drop below 4.5:1, `check-invite.js` fails when a template in both languages has no Romanian copy, `check-template-feed.js` fails when its style or color is unknown, and `check-site.js` fails when the template has no artwork, a title face that `card-layout.js` does not know or no link preview image.

### Add an API route

1. Create a module in `server/routes/` that exports `routes`, a list of `{pattern, methods}` entries. `pattern` matches the whole path and captures its ids, and `methods` maps each HTTP method to an action. An action gets `{db, request, ids, dailyEvents, signUpsPerDay, mailer, now}` and returns a `Response`, or throws a `Refusal` from `server/routes/shared.js`. The `now` function returns the current time as a `Date`, and `mailer` sends email through the sender of `server/mail.js`.
2. List the module's endpoints and their contract in its header comment.
3. Add the module to `ROUTES` in `server/routes/index.js`.
4. Add a Node check file `tests/check-<module>.js` that imports `setup`, `publishedEvent` and the credentials it needs from `tests/api-setup.js`. A browser test of the route goes in a spec file of its own that imports from `tests/browser-setup.js`.

`server/api.js` refuses an id that does not match `ID_PATTERN` before it calls the action.
It also refuses with a 403 every request other than GET and HEAD whose `Origin` header is not the site's own, so a write needs no check of its own.
A limit that an error message names also goes into `LIMITS` in `server/api.js`, which passes it to `apiMessages` in `public/js/i18n.js`.

### Tooling notes

- `.gitattributes` forces LF line endings. A CRLF checkout makes `pnpm format:check` fail on every file and makes the vendored library hash check fail.
- pnpm refuses package releases younger than its minimum release age. When you upgrade a dependency, pick a release older than that age.

## Deployment

Vercel's GitHub integration deploys every commit on `main` to production.
A Vercel Deployment Check in the project settings holds each production deployment until the GitHub `checks` job passes.
`git.deploymentEnabled` in `vercel.json` turns off Git deployments for every other branch.
`regions` in `vercel.json` runs the functions in `fra1`, Frankfurt, next to that database.
The Vercel CLI is not installed locally or as a dependency; invoke it with `pnpm dlx vercel`.
On the Vercel Hobby plan, function invocation metrics older than 30 minutes require Observability Plus on Pro, so CLI metric queries beyond that window return `payment_required`.
Vercel runs `pnpm install --prod --frozen-lockfile`, then `pnpm build`, and serves `dist/` as static files.
`scripts/build.js` copies `public/` into `dist/`, so a new site file needs only a place in `public/`.
`check-site.js` fails when a page, or a file a page loads, is missing from the build, and when the build contains package files, server code, migrations, tooling or documentation.
The install needs `package.json`, `pnpm-lock.yaml` and `pnpm-workspace.yaml`, and the API functions need `api/` and `server/`, so `.vercelignore` uploads them.
They are never site content, because Vercel serves only `dist/` and the functions.
The build copies `public/`, and `server/event-page.js` reads the editor pages from it, so the upload includes it too.
`.vercelignore` keeps the other scripts, the tests, tooling and documentation out of the upload.
`vercel.json` rewrites `/api/`, `/e/{id}` and `/ro/e/{id}` paths to the function in `api/index.js`.

Brevo sends the account emails from the function. It reads three environment variables, which are never committed:

- `BREVO_API_KEY`, the Brevo API key;
- `MAIL_FROM`, the sender address on the `mail.petalpost.ro` subdomain;
- `MAIL_REPLY_TO`, the reply-to address.

Without them, sign-up still answers, but no email goes out. Turn off open and click tracking in the Brevo account.
The function needs Node.js 24.7 or later, which has Argon2 in `node:crypto`.
`scripts/server.js` records the emails in a capture outbox and serves it at `/api/outbox`. The function has no such route, and `check-accounts.js` fails when it answers that path.

`vercel.json` sends a Content-Security-Policy and other security headers on every path.
`scripts/server.js` reads the headers from `vercel.json`, and `check-site.js` fails when it answers a path differently from production.

### Database

Production uses the Neon project `petalpost-eu` in Frankfurt (`aws-eu-central-1`). The API reads the pooled `DATABASE_URL`. Migrations use the direct `DATABASE_URL_UNPOOLED`.
At the redesign cutover, pause writes and take a final `pg_dump` from the US production database. Restore it to a clean EU target isolated from preview data. Apply the pending migrations and verify row counts and migration history before switching both Production variables. Keep preview credentials separate from live data.
Resume writes after the EU deployment passes a publish and a guest reply. Keep the US database for 14 days after cutover. Reconcile any subsequent EU writes before rolling back. Before retiring the US database, move any remaining Development connection off it and verify that no deployment depends on it.
Verify the Neon database for each Vercel environment before applying a migration. Treat a connection string with an unverified target as production data.
Local development and every test use PGlite, so they never need a Neon connection string.

Vercel Cron calls `/api/retention` daily at 03:17 UTC, as `vercel.json` schedules. That route deletes each guest-list invitation with its parties and replies after 23:59 Europe/Bucharest time on the day after the event, and deletes each open invitation and its replies 90 days after the later of the event date and the last change. It also deletes each account whose address was not confirmed within 7 days, emails a warning 30 days before an account reaches 24 months without a sign-in, and deletes it once both have passed. Its links use the production domain from `VERCEL_PROJECT_PRODUCTION_URL`. A Vercel Hobby project allows one such run per day. Cron runs only on production deployments. The route needs no secret, because it deletes only what the next scheduled run deletes. `RETENTION_DAYS` in `server/routes/retention.js` sets the open-mode period, and `privacy.html` states both rules.

Set `DATABASE_URL_UNPOOLED` to the direct connection string for the verified database, then run `pnpm migrate --plan`.
The plan prints the endpoint, database name and pending filenames without writing to the database.
Run `pnpm migrate --apply <target> <filename> ...` with that target and the full list in the order shown.
The command checks the target and list under a database lock, then applies the batch in one transaction.
If either changed, get a fresh plan and review it before retrying.
Clear `DATABASE_URL_UNPOOLED` from the shell when you finish.

For work on an integration branch, apply its migrations to the verified preview database before testing the branch there.
Apply production migrations before merging the pull request that will deploy the schema-dependent code to production.

Production runs the previous code until the merge deploys, so a migration must keep that code working.
For example, add a new column instead of renaming one that the deployed code reads.
Never commit a connection string or an `.env` file.

Migration `004_action_counts.sql` adds the `action_counts` table, which counts a fixed set of actions per UTC day and page language.
The server counts `invitation_publish` when it stores a new invitation and `reply_submit` when it stores a new reply.
The editor and the guest view send `png_download`, `png_share`, `invitation_link_copy`, `invitation_link_share` and `calendar_add` to `/api/stats` after the action succeeds.
That route has no per-client cap, so the browser counts are approximate.
A row holds only the day, the action, the language and the count, and the retention job keeps every row.
Read the totals in the Neon console SQL editor:

```sql
select day, action, lang, count from action_counts order by day desc, action, lang;
```

Migration `005_guest_lists.sql` adds the tables and columns of the guest-list features.
It adds the `parties` and `seating_tables` tables, which an invitation's deletion deletes with it.
It also added three tables for passkey sign-in, which migration `015_drop_passkeys.sql` drops, since the redesign removed passkeys.
The personal link and view link API use `parties`. The tracker reads it alongside the party replies.
A reply in `responses` belongs to a party or to no party, and it holds answers per sub-event and meal counts.
`responses.meals` maps each menu option id of `d.menu` to its count for an attending reply, and it is `{}` for a declined reply or an invitation without menu options.
Migration `011_question_answers.sql` adds `responses.question_answers`, which maps each custom question id of `d.questions` to the guest's answer. It holds only the answered questions, and it is `{}` for a reply without answers, including every reply saved before the migration.
The invitation settings of the guest-list features live in the invitation's stored content `d`, so the `events` table is unchanged.
`d.mode` is `open` or `guestList`, and a `d` without a mode, stored before invitations had modes, is open.
`d.deadline` holds the optional RSVP deadline, and `d.seatingPublished` is `true` while the seating plan is published.
`d.updateNotice` holds the latest update of a guest-list invitation. `PATCH /api/events/{id}` sets it without changing the invitation version, a publish keeps it, and only the tracker, personal link and view link reads return it.
Migration `008_accounts.sql` adds the `accounts`, `sessions`, `email_links`, `account_limits` and `sign_in_failures` tables of host accounts. No existing table changes.
`sessions` and `email_links` keep only sha256 hashes of their tokens. `account_limits` and `sign_in_failures` key on hashes salted with the day's `quota_salts` row, so they hold no plain IP address or email address.
Migration `009_invitation_owners.sql` adds `events.owner_id`, the account that published the invitation, and `events.link_key`, the secret that its party links derive from. The browser that publishes an invitation generates the key. The server reads it so that the owner's session gets each party's personal link. Deleting an account deletes the invitations it owns. Each invitation published before accounts got both columns when its host added it to an account through its management link, which made the management secret the link key, so the party links stayed the same. That one-time path is gone, and a management link now gives no access.
The publish limit counts in `account_limits` per account, and the API no longer writes `creation_quota`. The table stays until a later migration drops it, so the deployed code keeps working.
Migration `010_account_settings.sql` lets an `email_links` row reset the password or confirm `new_email` as the account's new address, and adds `accounts.lang`, the language of the inactivity warning, `accounts.active_at`, the last sign-up, sign-in or password reset, and `accounts.warned_at`, the time of the inactivity warning. Every new column has a default or allows null, so the deployed code keeps working.
Migration `012_invitation_drafts.sql` adds the `drafts` table, which holds the invitation drafts of signed-in hosts. Deleting an account deletes its drafts, and deleting an invitation deletes the drafts of changes to it. No existing table changes.
`tests/check-migrations.js` applies the migrations to an empty database and to one with the earlier schema and data.

Every page loads Vercel Web Analytics.
`public/js/analytics.js` removes the part after `#` from every address it reports, so private links never reach analytics.
Enable Web Analytics in the Vercel project dashboard before deploying.

The contact address is `contact@petalpost.ro`.
To change it, replace `CONTACT` in `public/js/invite.js`, which also addresses the report link, and the address in the body of `public/about.html`, run `pnpm pages`, then run `pnpm exec node tests/check-site.js`.

If the production domain changes, update the canonical and Open Graph URLs in the hand-written pages and `robots.txt`, then run `pnpm pages`, which takes the origin from the `index.html` canonical.
Then run `pnpm exec node tests/check-site.js` to find any copy you missed.

### Search indexing

`sitemap.xml` lists every page whose robots tag allows indexing, each with a `<lastmod>` date.
`pnpm pages` writes it from the indexed pages, so run `pnpm pages` after you change a page or add one.
Google ignores `lastmod` dates that change without content changes, so a page's date moves only when its content changes.
The content of a hand-written page is its text outside the generated regions, and the content of an occasion page is its copy in `scripts/occasions.js` or `scripts/occasions-ro.js`.
`scripts/lastmod.json` keeps each page's date with a fingerprint of that content, and `pnpm pages` gives a page with a new fingerprint the current UTC date, which the future-date check accepts at any local time.
A change inside a generated region, such as a new footer link, or a whitespace change leaves every date alone.
`check-site.js` fails when `sitemap.xml` or `scripts/lastmod.json` differs from the `pnpm pages` output, so a content change without `pnpm pages` fails the checks.
`vercel.json` redirects `/index.html` to `/` with a 301, so the home page has one URL; link to `/`, never to `index.html`.
Google Search Console verifies `petalpost.ro` as a Domain property through a `google-site-verification` TXT record in the domain's DNS, which Vercel hosts. It covers every subdomain and protocol, so no page carries a verification tag.

### Domain

Production is `https://www.petalpost.ro`. In the Vercel project's Domains settings, `www.petalpost.ro` is the primary domain, and `petalpost.ro` and `petalpost-beryl.vercel.app` redirect to it, so Google sees one origin.

`og-image.jpg` and `ro/og-image.jpg` are the 1200 by 630 link previews of the site.

A published invitation's link preview names its template's image in `public/previews/` instead.
Each image is a 1200 by 630 JPEG of the template's blank card in front of its envelope with the Petalpost wordmark.
It has no other text, so English and Romanian invitations share it.
After you change a template's art or add a template, run `pnpm previews` and commit the images.
The command renders the site cards and every template in Chromium and overwrites the images.
`check-site.js` fails when a template has no image or an image is 300 KB or larger, because WhatsApp drops larger preview images.

## Workflow

Every change reaches `main` through a pull request.
Branch protection on `main` requires a pull request and a passing `checks` job, blocks force pushes and deletion, and applies to administrators too.
The `checks` workflow runs on each pull request event, such as opening the pull request or pushing to its branch, and on each push to `main`.
A push to a branch without a pull request runs no checks.
The main checkout stays on `main` and changes only through `git pull --ff-only`.

1. In the main checkout, with no uncommitted changes, run `pnpm worktree add <type> <task>`.
   The type is one of `feat`, `fix`, `docs`, `refactor`, `test` and `chore`.
   The task is lowercase words joined by hyphens, such as `setup-guide`.
   The command fetches `origin`, creates the branch from `origin/main` and installs dependencies from the main checkout's `.pnpm-store/`.
   Pass `--base <branch>` to start at a different branch on `origin`.
   Run `pnpm worktree list` to see registered worktrees, local changes and unregistered folders.
2. Commit in that worktree. Each behavior change adds or updates a check in `tests/`.
3. Run `pnpm check`.
4. Push with `git push -u origin HEAD` and open a pull request with `gh pr create`.
   Set the pull request base to the branch used for the worktree. If the change adds a migration, follow [Database](#database) and name the files in the pull request.
5. Squash-merge the pull request after the `checks` job passes.
   The repository allows only squash merges, builds the commit message from the pull request title and body, and deletes the remote branch.
6. If the pull request merged into `main`, update the main checkout with `git pull --ff-only`. Run `pnpm worktree remove <type>-<task>` from the main checkout.
   The command removes the worktree, and `.worktrees/` once it is empty.
   It force-deletes the local branch, because a squash merge leaves that branch unmerged.
   It prunes the remote-tracking branches whose remote branch GitHub deleted, and deletes the remote branch when it still exists.
   When Windows refuses to delete the worktree folder, because a shell or another program still uses it, the command retries the deletion for about 2 seconds and still deletes the branches.
   A folder that stays behind is named in the output, and the command exits with status 1.

When a rebase or merge conflicts in `scripts/lastmod.json`, `sitemap.xml` or a generated region of a page, take either side and run `pnpm fix`, which writes them again.

### Review

Compare the committed diff with the worktree's starting commit. Review project standards and the requested behavior in separate passes.
Give both passes the changed filenames. Split a diff that exceeds the reviewer's context into file groups within each pass, and include related caller and test changes with each group.
Each report lists the file groups it read and any that remain unread. Review the unread groups before marking the diff reviewed.
For authorization changes, the behavior review checks the exact outcome for each affected role and route, including the successful operation and the expected refusal.

### Commits and pull requests

- A commit subject and a pull request title state the reason for the change in the imperative and in sentence case, with no type prefix, such as `Run the format check and lint in pnpm test`.
- A commit body and a pull request body explain the approach and the context, constraints and tradeoffs that the diff does not show. Leave implementation details to the diff.
- When a formatting-only commit lands on `main`, add its hash to `.git-blame-ignore-revs`.

Agents: [AGENTS.md](AGENTS.md).
