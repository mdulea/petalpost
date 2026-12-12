// The account emails and the senders that deliver them. A sender is {send({to, subject, text})}, whose promise
// resolves once the message is accepted and rejects when it is not. createApi takes one as its mailer option.
// createBrevoSender sends through the Brevo transactional email API; api/index.js builds it from BREVO_API_KEY,
// MAIL_FROM and MAIL_REPLY_TO. createOutbox records each message in memory instead, for scripts/server.js and the
// checks; only scripts/server.js shows it, at OUTBOX_PATH, so the production function has no route to it.
// Every email is plain text, so it carries no tracking pixel and every link shows as written. It states how long its
// link works, and it has no marketing.

export const OUTBOX_PATH = '/api/outbox';
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

export function createOutbox() {
  const messages = [];
  return {
    messages,
    async send(message) {
      messages.push({ ...message, sentAt: new Date().toISOString() });
    },
  };
}

// env holds BREVO_API_KEY, MAIL_FROM and MAIL_REPLY_TO. A missing variable fails each send, not the import, so the
// rest of the API keeps working.
export function createBrevoSender(env, fetchFn = fetch) {
  return {
    async send({ to, subject, text }) {
      const { BREVO_API_KEY: apiKey, MAIL_FROM: from, MAIL_REPLY_TO: replyTo } = env;
      if (!apiKey || !from || !replyTo) throw new Error('BREVO_API_KEY, MAIL_FROM or MAIL_REPLY_TO is not set');
      const response = await fetchFn(BREVO_URL, {
        method: 'POST',
        // Bound the time a retention warning can keep its account locked.
        signal: AbortSignal.timeout(10000),
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Petalpost', email: from },
          to: [{ email: to }],
          replyTo: { email: replyTo },
          subject,
          textContent: text,
        }),
      });
      if (!response.ok) throw new Error(`Brevo answered ${response.status}`);
    },
  };
}

// Sends a message and reports whether the sender accepted it. A failure is logged without the address or the link.
export async function deliver(mailer, message) {
  try {
    await mailer.send(message);
    return true;
  } catch (error) {
    console.error('account email failed', error?.message ?? 'unknown');
    return false;
  }
}

const COPY = {
  en: {
    verify: (link, minutes) => ({
      subject: 'Confirm your email address for Petalpost',
      text: `Open this link to confirm the email address of your Petalpost account:

${link}

The link works once, for ${minutes} minutes. After that, sign in and ask for a new link.

If you did not create a Petalpost account, ignore this email.

Petalpost`,
    }),
    exists: (link) => ({
      subject: 'You already have a Petalpost account',
      text: `Someone asked to create a Petalpost account with this email address, which already has one. To sign in, open this link:

${link}

This link does not expire. Your password has not changed. If you did not ask, ignore this email.

Petalpost`,
    }),
    reset: (link, minutes) => ({
      subject: 'Reset your Petalpost password',
      text: `Open this link to choose a new password for your Petalpost account:

${link}

The link works once, for ${minutes} minutes. The new password signs you out on every device.

If you did not ask, ignore this email. Your password stays the same.

Petalpost`,
    }),
    noAccount: (link) => ({
      subject: 'Reset your Petalpost password',
      text: `Someone asked to reset the password of a Petalpost account with this email address, but this address has no account. To create one, open this link:

${link}

This link does not expire. If you did not ask, ignore this email.

Petalpost`,
    }),
    email: (link, minutes) => ({
      subject: 'Confirm your new email address for Petalpost',
      text: `Open this link to use this email address for your Petalpost account:

${link}

The link works once, for ${minutes} minutes. Until you open it, the account keeps its old address.

If you did not ask, ignore this email.

Petalpost`,
    }),
    inactive: (link, days) => ({
      subject: 'Your Petalpost account will be deleted',
      text: `You have not signed in to your Petalpost account for almost 2 years. Petalpost deletes the account with its invitations and their replies in ${days} days.

To keep the account, sign in before then:

${link}

If you no longer need the account, you do not have to do anything.

Petalpost`,
    }),
  },
  ro: {
    verify: (link, minutes) => ({
      subject: 'Confirmă adresa de email pentru Petalpost',
      text: `Deschide acest link ca să confirmi adresa de email a contului tău Petalpost:

${link}

Linkul funcționează o singură dată, timp de ${minutes} de minute. După aceea, conectează-te și cere un link nou.

Dacă nu ai creat un cont Petalpost, ignoră acest email.

Petalpost`,
    }),
    exists: (link) => ({
      subject: 'Ai deja un cont Petalpost',
      text: `Cineva a cerut crearea unui cont Petalpost cu această adresă de email, care are deja un cont. Ca să te conectezi, deschide acest link:

${link}

Acest link nu expiră. Parola ta nu s-a schimbat. Dacă nu ai cerut tu, ignoră acest email.

Petalpost`,
    }),
    reset: (link, minutes) => ({
      subject: 'Resetează parola Petalpost',
      text: `Deschide acest link ca să alegi o parolă nouă pentru contul tău Petalpost:

${link}

Linkul funcționează o singură dată, timp de ${minutes} de minute. Parola nouă te deconectează de pe toate dispozitivele.

Dacă nu ai cerut tu, ignoră acest email. Parola ta rămâne aceeași.

Petalpost`,
    }),
    noAccount: (link) => ({
      subject: 'Resetează parola Petalpost',
      text: `Cineva a cerut resetarea parolei unui cont Petalpost cu această adresă de email, dar adresa nu are cont. Ca să creezi unul, deschide acest link:

${link}

Acest link nu expiră. Dacă nu ai cerut tu, ignoră acest email.

Petalpost`,
    }),
    email: (link, minutes) => ({
      subject: 'Confirmă noua adresă de email pentru Petalpost',
      text: `Deschide acest link ca să folosești această adresă de email pentru contul tău Petalpost:

${link}

Linkul funcționează o singură dată, timp de ${minutes} de minute. Până îl deschizi, contul folosește adresa veche.

Dacă nu ai cerut tu, ignoră acest email.

Petalpost`,
    }),
    inactive: (link, days) => ({
      subject: 'Contul tău Petalpost va fi șters',
      text: `Nu te-ai mai conectat la contul tău Petalpost de aproape 2 ani. Peste ${days} de zile, Petalpost șterge contul cu invitațiile și răspunsurile lor.

Ca să păstrezi contul, conectează-te înainte de atunci:

${link}

Dacă nu mai ai nevoie de cont, nu trebuie să faci nimic.

Petalpost`,
    }),
  },
};

// The email with the verification link, in lang.
export const verificationMail = (lang, link, minutes) => COPY[lang].verify(link, minutes);

// The email to an address that already has an account, with the sign-in page link, in lang.
export const accountExistsMail = (lang, link) => COPY[lang].exists(link);

// The email with the password reset link, in lang.
export const resetMail = (lang, link, minutes) => COPY[lang].reset(link, minutes);

// The answer to a reset request for an address without an account, with the sign-up page link, in lang.
export const noAccountMail = (lang, link) => COPY[lang].noAccount(link);

// The email with the link that confirms a new address for an account, in lang.
export const emailChangeMail = (lang, link, minutes) => COPY[lang].email(link, minutes);

// The warning to an inactive account that it is deleted in days days, with the sign-in page link, in lang.
export const inactiveMail = (lang, link, days) => COPY[lang].inactive(link, days);
