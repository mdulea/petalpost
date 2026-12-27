// Entry module of the account pages: sign-up, sign-in, email verification, password reset and account settings in
// both languages. The main element's data-account-page names the page. It runs only in the browser.
// A signed-in browser keeps SIGNED_IN_KEY in localStorage, so site-header.js asks the API for the account only then.
// The session itself is the HttpOnly cookie that the API sets.
// A verification link, and the link that confirms a new email address, open verify-email.html with #token=<token>; a
// reset link opens reset-password.html the same way. Each page removes the token from the address before it sends it,
// so the token never stays in the history. A confirmed sign-in, and a confirmation while signed in, go back to the
// page that leaveFor of site-header.js stored, such as the editor with the host's draft.
// Signing in moves the drafts in this browser's storage to the account, before the page goes back.
import { createClient } from './api-client.js';
import { moveBrowserDrafts } from './drafts.js';
import { normalizeLang, pagePath, UI } from './i18n.js';
import { isSharing, leaveFor, SIGNED_IN_KEY, takeReturn } from './session.js';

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

// Reading localStorage throws when the browser blocks storage; null storage then holds no draft.
function browserStorage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function remember(signedIn) {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN_KEY, '1');
    else localStorage.removeItem(SIGNED_IN_KEY);
  } catch {
    // Without storage the header shows Sign in.
  }
}

// Runs submit with the form's values, the email address trimmed, while the form's button is disabled. Each form shows
// its messages in the status element inside it, or else in the page's #accountStatus. The button starts disabled in
// the page and is enabled here, so a click before this module runs cannot submit the form as a GET with its values
// in the address.
function onSubmit(submit, form = /** @type {HTMLFormElement} */ (document.getElementById('accountForm'))) {
  const button = form.querySelector('button');
  const own = form.querySelector('.status') ?? status;
  const say = (text, error = false) => {
    own.textContent = text;
    own.classList.toggle('field-error', error);
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    say('');
    const values = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, String(value)]));
    if (values.email !== undefined) values.email = values.email.trim();
    try {
      await submit(values, say, form);
    } finally {
      button.disabled = false;
    }
  });
  button.disabled = false;
}

function signUpPage() {
  if (isSharing()) document.getElementById('accountLead').textContent = copy.signUpToShare;
  onSubmit(async ({ email, password }, say, form) => {
    const result = await client.signUp(email, password);
    if (!result.ok) return say(result.message, true);
    form.hidden = true;
    say(copy.sent(email));
  });
}

function signInPage() {
  if (isSharing()) document.getElementById('accountLead').textContent = copy.signInToShare;
  onSubmit(async ({ email, password }, say) => {
    const result = await client.signInAccount(email, password);
    if (result.status === 429) return say(copy.wait(result.data.retryAfter), true);
    if (!result.ok) return say(result.message, true);
    remember(true);
    say(copy.signedIn);
    await moveBrowserDrafts(client, browserStorage());
    location.assign(result.data.verified ? (takeReturn() ?? pageHref('home')) : pageHref('verify-email'));
  });
}

// Without a token the page asks for a reset link; the link opens it with #token=<token>, which the page removes from
// the address and keeps for the new password form. A changed password signs the browser out.
function resetPage() {
  const token = new URLSearchParams(location.hash.slice(1)).get('token');
  if (!token) {
    onSubmit(async ({ email }, say, form) => {
      const result = await client.requestReset(email);
      if (!result.ok) return say(result.message, true);
      form.hidden = true;
      say(copy.resetSent(email));
    });
    return;
  }
  history.replaceState(null, '', location.pathname);
  const form = /** @type {HTMLFormElement} */ (document.getElementById('newPasswordForm'));
  document.getElementById('accountForm').hidden = true;
  document.getElementById('accountLead').textContent = copy.newPassword;
  form.hidden = false;
  onSubmit(async ({ password }, say) => {
    const result = await client.resetPassword(token, password);
    if (!result.ok) return say(result.message, true);
    form.hidden = true;
    remember(false);
    say(copy.passwordReset);
  }, form);
}

// A signed-out visitor goes to the sign-in page, which returns here. Signing out everywhere and deleting the account
// go home.
async function settingsPage() {
  show(copy.loading);
  const account = await client.loadAccount();
  remember(account.ok);
  if (account.status === 401) return leaveFor(pageHref('sign-in'));
  if (!account.ok) return show(account.message, true);
  show('');
  document.querySelector('[data-account-current]').textContent = account.data.email;
  document.getElementById('settingsCards').hidden = false;
  const leave = () => {
    remember(false);
    location.assign(pageHref('home'));
  };
  const form = (id) => /** @type {HTMLFormElement} */ (document.getElementById(id));
  onSubmit(async ({ email, password }, say, emailForm) => {
    const result = await client.changeEmail(email, password);
    if (!result.ok) return say(result.message, true);
    emailForm.reset();
    say(copy.emailSent(email));
  }, form('emailForm'));
  onSubmit(async ({ current, password }, say, passwordForm) => {
    const result = await client.changePassword(current, password);
    if (!result.ok) return say(result.message, true);
    passwordForm.reset();
    say(copy.passwordChanged);
  }, form('passwordForm'));
  onSubmit(async (_values, say) => {
    const result = await client.signOutEverywhere();
    if (!result.ok) return say(result.message, true);
    leave();
  }, form('everywhereForm'));
  onSubmit(async ({ password }, say) => {
    if (!confirm(copy.deleteConfirm)) return;
    const result = await client.deleteAccount(password);
    if (!result.ok) return say(result.message, true);
    leave();
  }, form('deleteForm'));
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
      else if (!signedIn) {
        // The next step is to sign in, and the sign-in page goes on to the waiting invitation.
        const next = /** @type {HTMLAnchorElement} */ (document.querySelector('.account-switch a'));
        next.className = 'btn';
        if (isSharing()) next.textContent = copy.continueSharing;
        next.parentElement.replaceChildren(next);
      }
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

const PAGES = {
  'sign-up': signUpPage,
  'sign-in': signInPage,
  'verify-email': verifyPage,
  'reset-password': resetPage,
  'account-settings': settingsPage,
};
PAGES[main.dataset.accountPage]();
