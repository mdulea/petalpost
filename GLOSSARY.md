# Petalpost

Petalpost helps hosts make invitations and collect guests' replies.

## Language

### Invitations

**Event**

The occasion a host invites guests to attend.
_Avoid_ `event` when referring to a published invitation.

**Sub-event**

One part of an event with its own name, date, time and venue, such as the civil ceremony, the church or the party. Each party is invited to some or all of the sub-events, and all of them is the default. A party's personal link and view link show only its sub-events.
_Avoid_ `event` for one part of the event, and `session`.

**Invitation draft**

The host's working copy of a new invitation or of changes to an existing published invitation. Signed-out drafts live in the browser. Signed-in drafts belong to the account. Duplicating a draft or invitation starts a separate draft.

**Share sheet**

The editor and tracker offer the invitation link, a PNG image and an animated HTML file here. Only the link requires publishing.

**Animated file**

A self-contained HTML download that plays the envelope opening offline. It cannot collect replies.

**Published invitation**

The invitation guests open through the invitation link. It is the invitation to which their replies belong.

**Open mode**

The mode of a published invitation in which any guest with the invitation link can reply. It is the default mode.
_Avoid_ `public mode`.

**Guest-list mode**

The mode of a published invitation in which the host lists the invited parties and each party replies only through its personal link.
_Avoid_ `private mode` and `invite-only mode`.

**Template**

A reusable invitation design with starting wording.
_Avoid_ `occasion` for the design itself.

**Envelope style**

The envelope color, liner pattern, seal color, seal emblem and seal initials of an invitation. Each template has a default for each property but the seal initials, which only the host types, up to 3 characters, and each property the host chooses in the editor's Envelope step replaces the template's. The invitation stores only the host's choices, so a template change keeps them and gives the other properties the new template's defaults.
_Avoid_ `envelope design` and `envelope theme`.

**Registry link**

A link from the host to one of their gift registries or wish lists, with a title, an https address and an optional note of up to 140 characters. An invitation has at most 10. Guests see each one as a card under the invitation and open it in a new tab. Petalpost shows no amounts, progress or payments for it.
_Avoid_ `gift link`, `fund` and `wishlist` for this concept, and `wish`, which names a guest's greeting.

**Wish**

A named greeting from a guest to the hosts of an invitation.
_Avoid_ `note`, which belongs to a reply.

**Wishes tree**

The invitation's illustrated collection of wishes. Each wish is a leaf on the tree.
_Avoid_ `guestbook`, which does not describe the tree.

**Template feed**

The page that lists every template of its language and filters them by occasion, style and color.
_Avoid_ `gallery`, which names the template list on the home page and the occasion pages.

### People and replies

**Host**

The person who prepares an invitation or manages its published copy and replies.

**Account**

A host signs in to an account with an email address and a password. The host must confirm the email address before publishing. Guests can reply without an account.
_Avoid_ `user`, `profile` and `login` for this concept.

**Owner**

The account that first publishes the invitation. Only its owner can delete the invitation or grant and revoke co-host access.

**Co-host**

A host who accepts an invite to manage someone else's invitation from their own account. The owner controls co-host access and can delete the invitation.

**Guest**

A person who receives or opens an invitation. A guest can reply on behalf of a party.

**Party**

The people a host invites together and who give one reply, such as "Familia Popescu". In the guest-list mode, each party is one entry of the guest list with a default number of seats. In the open mode, the party is whoever a reply covers.
_Avoid_ `household`, `family` and `invitee` for this concept, and `guest` for the whole group.

**Reply**

A submitted RSVP for one published invitation. It records the name given by the guest, whether the party will attend, how many people will attend, any answers to custom questions, and an optional note. The name is a label, so two replies with the same name are still two replies.
In open mode, any guest with the invitation link can add a reply while replies are enabled and open. In the guest-list mode, a reply belongs to one party, and each party has at most one reply. In both modes, a reply to an invitation with sub-events answers each sub-event of its party with yes or no and a party size, and a reply saved before the host added a sub-event has no answer to it. In both modes, an attending reply to an invitation with menu options gives a count for each menu option, and a declining reply gives none. In both modes, a reply may answer each custom question of the invitation. The host can also set or change a party's reply seats in the tracker at any time, and the guest sees the change on the party's personal link. Replies added before the host switched the invitation to the guest-list mode belong to no party until the host attaches each one to a party.
A reply answers the published invitation as it is at any time, so it stays valid when the host changes the invitation's details.
_Avoid_ `response` when naming this concept in the domain model.

**Note**

Optional free text of up to 300 characters that a guest adds to a reply for the host, such as a dietary need or a message. A reply has at most one note, and an empty note means the guest wrote none. The note belongs to the reply, so the guest changes it through the reply edit link or the personal link, the host can edit it in the tracker in the guest-list mode, and withdrawing the reply removes it.
_Avoid_ `comment`, and `note` for the invitation's own short text, which the editor labels Short note and the domain model calls the message.

**Custom question**

A question of up to 100 characters that the host writes for the guests of one invitation, such as a song request. An invitation has at most 3. A guest may answer each one in a reply with up to 100 characters, and a reply saved before the host added a question has no answer to it.
_Avoid_ `survey`, `field` and `prompt`, and `answer` alone, which names a reply's yes or no to a sub-event.

**Confirmation pass**

An image of a saved attending reply that the guest downloads after replying, through the reply form of the invitation link or the personal link. It shows the event, the guest's name, the answer to each sub-event or else whether the party attends, and for an attending reply the seats and the menu option counts. The guest's browser makes it, so Petalpost stores no copy, and it has no QR code.
_Avoid_ `ticket` and `receipt`.

**RSVP deadline**

An optional date the host sets in the editor or tracker in either mode. Replies stay open through 23:59:59 Europe/Bucharest time on that date and close at 00:00 Europe/Bucharest time the next day. After the deadline passes, guest replies, changes and withdrawals are refused and the personal link shows the reply read-only. Without a deadline, replies stay open until the invitation ends. The host can still edit a party's reply in the tracker after the deadline.

**Withdraw**

A guest's action that removes their reply from the published invitation. Nothing records that a withdrawn reply existed.
_Avoid_ `cancel`, which reads like declining, and `delete`, which is the host's action on a published invitation.

**Party size**

The number of people covered by an accepting reply, including the guest if they are attending. A declined reply has a party size of zero.

**Menu option**

A meal the host offers, such as standard, vegetarian or child. A reply gives a count for each menu option, and the counts add up to the reply's accepted seats.
_Avoid_ `meal`, `dish` and `diet` for this concept.

**Seating plan**

The host's assignment of parties to tables, where each table has a name or number and a capacity. Guests see their table only after the host publishes the seating plan.
_Avoid_ `table plan` and `seating chart`.

### Links

**Invitation link**

The link guests use to open a published invitation. In open mode, guests can reply through it while replies are enabled and open. In the guest-list mode, it shows the invitation without a reply form.
_Avoid_ `event link` and `share link` for this concept.

**Link preview**

The image, title, and description that messaging apps show for an invitation link.
The image depends only on the invitation's template. The title and description come from the published invitation.
A missing invitation, a storage error, or an unknown template shows the generic Petalpost image instead.

**Management link**

The private link of an invitation published before accounts, which opened its tracker. It is no host credential. It opens the tracker address of its invitation without its secret, which shows the tracker only to the owner and co-hosts.

**Tracker**

The host's page for one published invitation. The owner and co-hosts open it from My invitations with their own accounts. It lists the replies, and in the guest-list mode it lists every party with its personal link, status, seats and reply, shows the reminder queue, lets the host set an optional RSVP deadline, lets the host edit a party's reply, and lets the host arrange and publish the seating plan.
_Avoid_ `dashboard`, `admin page` and `management page`.

**Update**

The latest message the host writes in the tracker of a guest-list invitation for every party, such as "The party starts at 19:00". Every personal link and view link shows it at the top. An invitation has at most one update. The code calls it `updateNotice`.
_Avoid_ `note`, which is a guest's reply text, and `announcement`.

**Audience**

The group of guest-list parties that the host sends the update to on WhatsApp from the tracker: every party, the parties whose reply accepts, or the parties without a reply. Each message carries the party's personal link, so a party whose personal link is revoked is in no audience. Choosing an audience changes who gets a WhatsApp message, not which links show the update.
_Avoid_ `recipients` and `segment`.

**Personal link**

The private link of one party in the guest-list mode. It greets the party by name and is the only link through which the party views, changes or withdraws its reply. After an RSVP deadline passes, the personal link shows the reply read-only. While the seating plan is published, the personal link shows the party's table. When the host revokes or regenerates it, the old personal link and the old view link stop working, and the reply stays with the party.
_Avoid_ `guest link`, `invitation link` and `magic link` for this concept.

**View link**

The link a guest shares with someone else to show their party's invitation with its greeting, and the link the tracker opens to preview a party's page. It shows no reply form and no reply, and records no opened time.
_Avoid_ `share link` and `friend link`.

**Reminder**

A WhatsApp message that the host sends from the tracker to a party without a reply. It greets the party in the party's language, asks for a reply and includes the party's personal link. The reminder queue in the tracker lists every party without a reply, and marks the parties whose reminder the host opened in the current tab session.
_Avoid_ `nudge` and `follow-up`.

**My invitations**

The page in the account menu that lists the host's drafts and published invitations they own or co-host. The event date determines whether a published invitation appears under Upcoming or Past.

**Reply edit link**

The private link for one open-mode reply. Its holder can change or withdraw that reply until the RSVP deadline passes. A withdrawn reply no longer belongs to the invitation. In the guest-list mode, guests change a party's reply through the party's personal link instead.
