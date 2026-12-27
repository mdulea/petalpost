export const SIGNED_IN_KEY = 'petalpost.signedIn';
const RETURN_KEY = 'petalpost.returnTo';

export function storage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function rememberReturn(path) {
  try {
    storage()?.setItem(RETURN_KEY, path);
  } catch {
    return;
  }
}
export function leaveFor(target, path = `${location.pathname}${location.hash}`) {
  rememberReturn(path);
  location.assign(target);
}

export const isSharing = () => /\/editor\.html[^#]*#share$/.test(storage()?.getItem(RETURN_KEY) ?? '');

export function takeReturn() {
  const store = storage();
  const path = store?.getItem(RETURN_KEY) ?? null;
  store?.removeItem(RETURN_KEY);
  return path && /^\/(?![/\\])/.test(path) ? path : null;
}
