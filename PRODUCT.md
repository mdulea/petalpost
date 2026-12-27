# Product

Use [Product facts](#product-facts) for site copy and the [glossary](GLOSSARY.md) for terminology.

## Users

- **Primary: a host in Romania planning a family event**, such as a nuntă, a botez or a cununie. The host usually works on a phone, shares through WhatsApp and needs a reliable headcount.
- **Secondary: English-speaking hosts, and hosts of casual events** such as birthdays and brunches.
- **Guests** open a link and reply, often on a phone and without an account. Older guests are among them.

## Product Purpose

Petalpost lets a host design an illustrated invitation in the browser, then save it as a PNG or animated HTML file, or publish it to collect replies.
It succeeds when the host sends an invitation they are happy with and knows how many people will attend.

## Positioning

Petalpost combines illustrated invitations with full guest management, such as personal links, sub-events, menu options and a seating plan, at no cost and with little data collected.

## Operating Context

- Hosts share invitation links, personal links, updates and reminders in WhatsApp, from their own phone.
- A Romanian family event often has several parts, such as the civil ceremony, the church and the party. Petalpost calls them sub-events.
- Hosts invite and count parties, such as "Familia Popescu", not only single guests.
- Hosts bring guest lists as pasted names or CSV files, and take away CSV files and a printed seating plan.

## Brand Commitments

- The Petalpost name in Newsreader and the flower in an envelope from `public/art/mark.svg`.
- Illustrated art, with a separate illustration for each template.
- The line "Made for the people you love to gather."

## Evidence on Hand

- The templates in `public/js/templates.js` and their link preview images in `public/previews/`.
- The occasion pages with their sample invitations, and the guides.
- The logo and icon in `docs/`, and `public/favicon.svg`.
- No testimonials, usage numbers, press or customer logos are on hand. Do not invent them.

## Product Principles

1. The host's invitation comes first, and Petalpost's own interface stays in the background.
2. A guest can reply from a phone without an account or instructions.
3. The host can trust the headcount. Totals and missing replies are always clear.
4. Collect little data, and say plainly what is stored.
5. Romanian is a first language of the product, not a translation added later.

## Accessibility & Inclusion

- The target for new and changed work is WCAG 2.2 AA, including keyboard use and reduced motion. Existing pages have not been audited against it.
- Plan for older guests who reply on a phone.
- `tests/check-contrast.js` holds template text to a contrast of at least 4.5:1.

## Product facts

Site copy, template text and UI strings make only the claims in this section.
When the code changes one of these facts, update this section and every page that states it in the same pull request.

### Commitments

- Petalpost is free. It has no paid plan, no paywall at export and no watermark on the PNG.
- Guests need no account and no email address. Hosts need no account to design or download an invitation. Publishing needs an account whose email address is confirmed, and the account owns each new invitation it publishes.
- A host must be at least 16 to create an account. Petalpost does not collect ages.
- A host can create an account with an email address and a password. Petalpost stores the email address, an Argon2id hash of the password and whether the address is confirmed. It also stores the invitation drafts of a signed-in host, at most 50 for each account, and deletes them with the account. Brevo sends the account emails. Each email is plain text, shows its link, states how long the link works, and has no tracking and no marketing.
- The site sets one cookie, the sign-in cookie, only for a signed-in host. It loads nothing from another origin except Vercel Web Analytics, which sets no cookie.
- The server stores the party names the host enters on a guest list, the latest update for the parties, and when each personal link was first and last opened. Deleting the invitation deletes those names, the update and the times. Petalpost deletes the guest list, the update, its opened times and its replies at the first daily retention run after 23:59 Bucharest time on the day after the event.
- Petalpost counts a fixed set of actions per day and page language, and stores no cookie, identifier, IP address or invitation content with the counts.
- The site is in English and Romanian. Botez, Cununie and Moț exist only in Romanian.
- Petalpost stores a wish's name, text, time and visibility until it deletes the invitation. The owner can export its wishes with their account data. Guests see other guests' wishes only when a host shares the tree, and hosts can hide individual wishes.
- Vercel runs the production functions in Frankfurt, where Neon hosts the invitation database. Brevo delivers account emails from its European infrastructure. The privacy page describes the providers and international transfers.

### Host actions

- Create an account with an email address and a password of at least 10 characters that is not one of the 10,000 most common passwords, confirm the address through a link that works once for 1 hour, ask for a new link, stay signed in for 30 days and sign out.
- Reset a forgotten password through an emailed link that works once for 1 hour, and that signs the account out on every device.
- Change the email address after confirming the new one. Account settings also lets hosts change their password, sign out everywhere, export account data as JSON, or delete the account. The export includes drafts, owned invitations, parties, replies and wishes. It lists co-hosted invitations separately.
- Choose a template from its preview page, add names, a date, a time, a venue, an address and a note, and pick one of six accent colors. The template sets the fonts.
- Keep favorite designs in the browser's local storage, without an account, and see them alone in the gallery.
- Pick the envelope color, the liner pattern, the seal color and the seal emblem in the editor's Envelope tab, and see the envelope open or sealed. The emblem is a leaf, a flower, a laurel, rings, a heart, a star or initials of up to 3 characters that the host types. Each template has its own default for the color, the liner, the seal color and the emblem.
- Pick a text block on the card to edit it, undo and redo changes, see the card at full size, and return the text to the template's sample wording.
- See the directions link that guests get for the address, and open a guest preview, with the envelope opening and the reply form, before publishing.
- Add up to 10 registry links in the Details tab, each with a title, an https address and an optional note of up to 140 characters. Publishing stops at an address that does not start with https://. Guests see no amounts, progress bars or payments.
- Add up to 8 sub-events, such as the civil ceremony, the church and the party, each with a name, a date, a time and a venue, and change, reorder and remove them in the editor's Details tab.
- Add up to 6 menu options, such as standard, vegetarian and child, each with a name of up to 40 characters, and rename and remove them in the RSVP tab.
- Add up to 3 questions of their own, such as a song request, each of up to 100 characters, and change and remove them in the RSVP tab. The guest preview shows the reply form with them. Petalpost offers no ready-made dietary question, as [decision 0005](docs/decisions/0005-custom-questions-and-no-dietary-question.md) records.
- Send the invitation from one Share button in the editor and the tracker, as a link, as a PNG image, or as one HTML file that plays the envelope opening without a connection. The image and the file need no account, and the HTML file takes no replies.
- See, before the invitation goes out, which facts are still the template's sample, which dates have passed and which sub-events have no date or place. The host can send it anyway.
- Turn off replies for an invitation. Its guest page then has no reply form.
- Duplicate an invitation or a draft from My invitations as a new draft.
- Publish the invitation from the Share sheet and get an invitation link. A signed-out host goes to the sign-up page, or to the sign-in page in a browser that signed in before, and an unconfirmed one to the confirmation page. All return to the same draft with the Share sheet open.
- Keep invitation drafts in the account while signed in. Every change in the editor saves to the account without a save button. The Drafts tab of My invitations lists the drafts, opens each one in the editor in any browser and deletes them. A draft started while signed out moves to the account at sign-in. A change to a published invitation stays in a draft until the host publishes it.
- Choose the open mode or the guest-list mode on the first publish. The open mode is the default, and any guest with the invitation link can reply while replies are enabled and open. In the guest-list mode, the invitation link shows the invitation without a reply form, and the tracker shows the guest list.
- Switch a published open invitation to the guest-list mode from its tracker. The invitation keeps its link and earlier replies. The public link stops taking replies. The tracker shows earlier replies under "Replies without a personal link" and counts them in the totals. The host can attach an earlier reply to a party without a reply.
- Add up to 300 parties to the guest list, one name at a time, one name per pasted line or from a CSV file, and rename or delete parties from the tracker. The host can search names, filter by party status and by sub-event, see totals for the whole guest list and download it as a CSV.
- Import parties from a dropped or chosen CSV file. The browser reads the file, and nothing reaches the server until the host confirms. The host picks the name, seats and language columns and sees each row before the import, with an error for each bad row, which the import skips.
- Add a party with a name, default seats and language, share its personal link message by copying it or opening WhatsApp, and preview the party's page without recording an opened time. The host can revoke the link or generate a new one without changing the party's reply. The tracker shows each party's status, when its personal link was first and last opened, its reply, note and any seats over its default. The host can edit each party's reply seats, or with sub-events the answer and seats of each sub-event through the reply form. With menu options, the host edits the meal counts in the same place as the seats. With sub-events, every party is invited to all of them by default, and the host picks the sub-events of one party in its row or of every party that the search and the filters show at once.
- Use the tracker to see how many parties have yet to reply and open a WhatsApp reminder for each party with an active personal link. Each reminder uses the party's language and includes its personal link. The tracker marks which reminders the host opened in the current tab session.
- Set, change and clear an optional RSVP deadline in the editor or the tracker, in the open and the guest-list mode, checked in Europe/Bucharest time, and edit a party's reply in the tracker even after the deadline.
- See in the tracker of a guest-list invitation the time left before the RSVP deadline and before the guest list is deleted. In the last 7 days before the deadline, the tracker adds how many parties have not replied. The deletion shows beside the guest-list download, and in its last 3 days on Overview, where the tracker asks the host to download the guest-list CSV.
- Create, rename, resize and remove tables in the guest-list tracker. The host can seat several parties at once from a table's card, move a party with the picker that each party has once a table exists or, on a desktop, by dragging the party onto the table, and see filled and free seats from accepting replies. The host can print the seating plan with each table and its parties. Removing a table clears its parties' assignments. The host can publish and unpublish the seating plan.
- Write, change or remove one update of up to 500 characters for a guest-list invitation, such as "The party starts at 19:00". Every personal link and view link shows it at the top. The tracker lists one WhatsApp message per party with the update and the party's personal link, in the party's language.
- Publish changes to an owned or co-hosted invitation from the account. The invitation keeps its link and replies.
- See every reply with its note and the totals on the tracker, download the replies as a CSV file. With sub-events, the tracker and both CSV files show each reply's answer to each sub-event, each CSV file ends with a totals row of the yes answers and the people attending for each sub-event, and the page totals add the yes and no answers, the people attending and the replies without an answer for each sub-event. In the tracker, the totals of each sub-event count only the parties invited to it and add the invited parties without a reply. A reply saved before the host added a sub-event shows "No answer" for it and counts in neither its yes nor its no total until the guest or the host answers it. With menu options, the tracker and both CSV files show each attending reply's meal counts, the page totals add the meals of each option, and each CSV file has a column for each option and a totals row. An attending reply saved before the host added the menu shows "Menu: not given", and the page totals count such replies. With questions, the tracker and both CSV files show each reply's answers, and each CSV file has a column for each question. A reply saved before the host added a question has no answer to it.
- Open the editor from "Make your own" to start a separate invitation. Publishing it gives it a new link and reply list. Earlier invitations stay in My invitations, as [decision 0001](docs/decisions/0001-start-a-new-invitation-explicitly.md) records.
- As the invitation owner, delete the invitation with its replies and wishes or manage co-host access. A co-host invitation expires after seven days and requires a confirmed account. A co-host can use the other tracker actions.
- Use the tracker tabs to check the reply counts, the RSVP breakdown, the days left and the recent replies on Overview, with buttons to edit and share the invitation above the tabs, manage parties and export replies on Guests, arrange seating on Seating, and share updates and reminders on Messages. Wishes holds the illustrated tree, its guest visibility setting and controls to hide individual wishes. Settings holds the mode, reply deadline, controls to end or delete the invitation, and co-host access. A reload keeps the open tab.
- Open the tracker of an owned or co-hosted invitation from My invitations on any device. The page has Drafts, Upcoming and Past tabs.

### Host limits

A host cannot do any of the following.

- Switch back to the open mode once the guest list has a party.
- Delete a single reply or edit an open-mode reply, its seats or its meal counts.
- Publish more than 20 new invitations from one account in a day.
- Create more than 5 accounts from one IP address in a day, or ask for more than 5 new confirmation links or 5 email address changes for one account in a day.
- Ask for more than 5 reset links for one email address, or 20 from one IP address, in a day.
- Keep an account whose address was not confirmed within 7 days, or an account nobody signed in to for 24 months. Petalpost emails a warning 30 days before it deletes an inactive account.
- Publish a guest-list invitation without an event date.
- Keep an open invitation past the daily cleanup once both its last change and its event date, if present, are more than 90 days old. With sub-events, the event date is the latest date of its sub-events.

### Guest actions

- Open the invitation link in any browser, see each sub-event's name, date, time and venue, add the event to Google Calendar or Outlook.com through a link for each sub-event, or to any calendar app through a calendar file with one entry for each sub-event and reminders one day and two hours before each entry, and open directions to the address in a map in a new tab, as no page embeds a map.
- See the days left before the event, then the hours on its day.
- See the host's registry links as cards and open each one in a new tab, which gets no access to the invitation page.
- Leave a wish of up to 280 characters without replying. Each browser can send three wishes per invitation. An IP address can send 20 wishes per day.
- Reply with a name of up to 80 characters, whether the party attends, a party size of up to 10 in open mode and an optional note of up to 300 characters for the host. With sub-events, the guest answers yes or no with a party size for each sub-event in place of the single answer, and the reply's party size is the largest of them. With menu options, a guest who comes alone picks one, and a larger party gives the number of people for each, which add up to the reply's party size. A guest who declines gives none. With the host's questions, the guest may answer each one with up to 100 characters, whether or not the party attends. Without a personal link, one IP address can send 20 new replies to one invitation per day.
- Fill in a reply and find it again after a reload. The browser keeps an unsent reply until the tab closes.
- After a reply that says yes, download a confirmation pass from the invitation link or a personal link: a PNG image with the event, the guest's name, each sub-event's answer or else the attendance, the seats and the menu counts. The browser makes it, and it has no QR code.
- View, change or withdraw an open-mode reply through its reply edit link until the RSVP deadline passes.
- Open a personal link to see the party's greeting and reply on its behalf with up to 20 seats. The guest can view, change or withdraw the reply through the same link until the RSVP deadline passes, and sees the time left before it. After it passes, the personal link shows the reply read-only. While the host's seating plan is published, the personal link also shows the party's table. With sub-events, the personal link and the view link show only the sub-events the host invited the party to, and the guest answers only those.
- Share a view link from the personal link. The view link shows the party's greeting and invitation and keeps the reply private.
- See the host's latest update at the top of the personal link and the view link.

A guest cannot see other guests' replies or the totals.
