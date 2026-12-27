# Host accounts with email and password

A host creates an account with an email address and a password, and guests still need none. The earlier design relied on "My invitations", a tracker link the host sent to themselves, and passkeys. A host who lost the link and moved to another device or platform still lost the tracker, and a co-host had only a copy of the same link with no rights of their own. An account follows the host to any device, gives each co-host their own access, and gives password reset an address to reach. In exchange, Petalpost stores the host's email address and a password hash, sets one sign-in cookie, and sends email through Brevo.

## Considered options

- Passkeys only. A passkey syncs only inside one platform account, such as iCloud Keychain, so a host who moves between platforms is locked out, and it has no recovery path of its own.
- Email sign-in links without a password. Every sign-in then waits on email delivery, and a host without access to their inbox cannot sign in.
- Sign-in through Google or Apple. That loads code from another origin and shares the host's sign-in with a third party, which the site promises not to do.

## Consequences

- Sign-up and sign-in answer the same whether or not an address has an account, so the site does not reveal who uses Petalpost.
- A password is hashed with Argon2id from Node's built-in crypto, so no dependency handles passwords, and each hash keeps its parameters so they can rise later.
- Management links and passkeys no longer authorize access. Migration `015_drop_passkeys.sql` removed the passkey tables. Guests keep their personal links, view links and reply edit links.
- The first publisher owns the invitation. A verified account can accept a seven-day co-host invitation. Only the owner can delete the invitation or manage access. Revocation removes the co-host’s draft for that invitation.
