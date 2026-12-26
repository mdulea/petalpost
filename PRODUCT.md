# Product

<!-- impeccable:product-schema 1 -->

This file gives design work its product context.
[README Product facts](README.md#product-facts) is the only source for claims in site copy, and the [glossary](GLOSSARY.md) defines the terms.
When this file disagrees with either, they win.

## Platform

web

## Users

- **Primary: a host in Romania planning a family event**, such as a nuntă, a botez or a cununie. The host usually works on a phone, shares through WhatsApp and needs a reliable headcount.
- **Secondary: English-speaking hosts, and hosts of casual events** such as birthdays and brunches.
- **Guests** open a link and reply, often on a phone and without an account. Older guests are among them.

## Product Purpose

Petalpost lets a host design an illustrated invitation in the browser, then download it as a PNG or publish it to collect replies.
It succeeds when the host sends an invitation they are happy with and knows how many people will attend.

## Positioning

Petalpost combines illustrated invitations with full guest management, such as personal links, sub-events, menu options and a seating plan, at no cost and with little data collected.

## Operating Context

- Hosts share invitation links, personal links, updates and reminders in WhatsApp, from their own phone.
- A Romanian family event often has several parts, such as the civil ceremony, the church and the party. Petalpost calls them sub-events.
- Hosts invite and count parties, such as "Familia Popescu", not only single guests.
- Hosts bring guest lists as pasted names or CSV files, and take away CSV files and a printed seating plan.

## Capabilities and Constraints

- Designing and downloading need no account. Publishing needs an account with a confirmed email address. Guests never need an account.
- Petalpost has no paid plan, no paywall at export and no watermark.
- The site is in English and Romanian. Botez, Cununie and Moț exist only in Romanian.
- Fonts and code are self-hosted. Pages load nothing external except Vercel Web Analytics.
- The only cookie is the sign-in cookie of a signed-in host.
- The site is static HTML, CSS and plain JavaScript, with API functions on the same origin.

Undecided:

- Whether Petalpost stays free permanently. Copy states that it is free, not that it always will be.
- Which quality leads when a design must favor one: the beauty of the invitation, the guest management, or being free and private.

## Brand Commitments

- The name Petalpost and the envelope mark.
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
