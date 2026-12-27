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
    return;
  }
}

function onSubmit(submit, form = document.getElementById('accountForm')) {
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
  const form = document.getElementById('newPasswordForm');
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

  onSubmit(async ({ email, password }, say, emailForm) => {
    const result = await client.changeEmail(email, password);
    if (!result.ok) return say(result.message, true);
    emailForm.reset();
    say(copy.emailSent(email));
  }, document.getElementById('emailForm'));
  onSubmit(async ({ current, password }, say, passwordForm) => {
    const result = await client.changePassword(current, password);
    if (!result.ok) return say(result.message, true);
    passwordForm.reset();
    say(copy.passwordChanged);
  }, document.getElementById('passwordForm'));
  onSubmit(async (_values, say) => {
    const result = await client.signOutEverywhere();
    if (!result.ok) return say(result.message, true);
    leave();
  }, document.getElementById('everywhereForm'));
  onSubmit(async ({ password }, say) => {
    if (!confirm(copy.deleteConfirm)) return;
    const result = await client.deleteAccount(password);
    if (!result.ok) return say(result.message, true);
    leave();
  }, document.getElementById('deleteForm'));
}

async function verifyPage() {
  const resend = document.getElementById('accountResend');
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
        const next = document.querySelector('.account-switch a');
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
