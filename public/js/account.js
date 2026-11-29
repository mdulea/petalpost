// Entry module of the account pages: sign-up, sign-in and email verification in both languages. The main element's
// data-account-page names the page. It runs only in the browser.
// A signed-in browser keeps SIGNED_IN_KEY in localStorage, so site-header.js asks the API for the account only then.
// The session itself is the HttpOnly cookie that the API sets.
// A verification link opens verify-email.html with #token=<token>; the page removes the token from the address before
// it sends it, so the token never stays in the history. A confirmed sign-in, and a confirmation while signed in, go
// back to the page that leaveFor of site-header.js stored, such as the editor with the host's draft.
import { createClient } from './api-client.js';
import { normalizeLang, pagePath, UI } from './i18n.js';
import { SIGNED_IN_KEY, takeReturn } from './site-header.js';

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].account;
const client = createClient(fetch, { lang });
const main = document.querySelector('main');
const status = document.getElementById('accountStatus');
const pageHref = (key) => pagePath(key, lang);

const show = (text, error = false) => {
  status.textContent = text;
  status.classList.toggle('field-error', error);
};

function remember(signedIn) {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN_KEY, '1');
    else localStorage.removeItem(SIGNED_IN_KEY);
  } catch {
    // Without storage the header shows Sign in.
  }
}

// Runs submit with the form's email and password while its button is disabled.
function onSubmit(submit) {
  const form = /** @type {HTMLFormElement} */ (document.getElementById('accountForm'));
  const button = form.querySelector('button');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    show('');
    try {
      await submit(String(form.elements['email'].value).trim(), String(form.elements['password'].value), form);
    } finally {
      button.disabled = false;
    }
  });
}

function signUpPage() {
  onSubmit(async (email, password, form) => {
    const result = await client.signUp(email, password);
    if (!result.ok) return show(result.message, true);
    form.hidden = true;
    show(copy.sent(email));
  });
}

function signInPage() {
  onSubmit(async (email, password) => {
    const result = await client.signInAccount(email, password);
    if (result.status === 429) return show(copy.wait(result.data.retryAfter), true);
    if (!result.ok) return show(result.message, true);
    remember(true);
    show(copy.signedIn);
    location.assign(result.data.verified ? (takeReturn() ?? pageHref('home')) : pageHref('verify-email'));
  });
}

async function verifyPage() {
  const resend = /** @type {HTMLButtonElement} */ (document.getElementById('accountResend'));
  const token = new URLSearchParams(location.hash.slice(1)).get('token');
  if (token) {
    history.replaceState(null, '', location.pathname);
    show(copy.confirming);
    const result = await client.verifyEmail(token);
    if (result.ok) {
      document.getElementById('accountLead').hidden = true;
      show(copy.confirmed);
      const signedIn = (await client.loadAccount()).ok;
      remember(signedIn);
      const back = signedIn && takeReturn();
      if (back) location.assign(back);
      return;
    }
    show(result.message, true);
  }
  const account = await client.loadAccount();
  remember(account.ok);
  if (!account.ok || account.data.verified) return;
  if (!token) show(copy.unconfirmed(account.data.email));
  resend.hidden = false;
  resend.addEventListener('click', async () => {
    resend.disabled = true;
    const result = await client.resendVerification();
    resend.disabled = false;
    show(result.ok ? copy.resent(account.data.email) : result.message, !result.ok);
  });
}

const PAGES = { 'sign-up': signUpPage, 'sign-in': signInPage, 'verify-email': verifyPage };
PAGES[main.dataset.accountPage]();
