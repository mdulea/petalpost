// What the browser remembers about the signed-in host, and the way back from the account pages. It runs only in the
// browser.
// A page that needs the account, such as the editor when a signed-out host publishes, calls leaveFor with the sign-in
// or the email confirmation page; account.js goes back to the stored page after the host signs in, or confirms the
// email address while signed in.
export const SIGNED_IN_KEY = 'petalpost.signedIn';
const RETURN_KEY = 'petalpost.returnTo';

// Reading localStorage throws when the browser blocks storage.
export function storage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

// Stores path, by default the current page, as the page to return to, and opens target.
export function leaveFor(target, path = `${location.pathname}${location.hash}`) {
  try {
    storage()?.setItem(RETURN_KEY, path);
  } catch {
    // Without storage the account pages go home.
  }
  location.assign(target);
}

// Whether the host left the editor to share an invitation, whose draft waits there.
export const isSharing = () => /\/editor\.html[^#]*#share$/.test(storage()?.getItem(RETURN_KEY) ?? '');

// The stored page to return to, which it removes, or null. Only a path of this site counts.
export function takeReturn() {
  const store = storage();
  const path = store?.getItem(RETURN_KEY) ?? null;
  store?.removeItem(RETURN_KEY);
  return path && /^\/(?![/\\])/.test(path) ? path : null;
}
