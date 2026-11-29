// DOM-free state transitions for host publish results in the editor (success, 409 conflict, 410 ended, 404 deleted
// after live publish, 401 signed out, 403 unconfirmed email address, and transient/validation errors). Listed in
// tests/check-dom-free.js.

/**
 * Classifies a publish API response for credential cred ({id, secret, version}).
 * Returns {action: 'remember' | 'forget' | 'keep', nextCred, outcome: 'published' | 'updated' | null,
 * statusKind: 'ok' | 'conflict' | 'ended' | 'deleted' | 'signIn' | 'verify' | 'error', message}. signIn and verify
 * keep the credential, so the publish after the host signs in or confirms the email address creates the same
 * invitation.
 */
export function resolvePublishResult(cred, result) {
  if (result.ok) {
    return {
      action: 'remember',
      nextCred: { ...cred, version: result.data.version },
      outcome: cred.version === null ? 'published' : 'updated',
      statusKind: 'ok',
      message: '',
    };
  }
  if (result.status === 409) {
    return {
      action: 'remember',
      nextCred: { ...cred, version: result.data.version },
      outcome: null,
      statusKind: 'conflict',
      message: result.message,
    };
  }
  if (result.status === 410) {
    return {
      action: 'forget',
      nextCred: null,
      outcome: null,
      statusKind: 'ended',
      message: result.message,
    };
  }
  if (result.status === 404 && cred.version !== null) {
    return {
      action: 'forget',
      nextCred: null,
      outcome: null,
      statusKind: 'deleted',
      message: null,
    };
  }
  const statusKind =
    result.status === 401 ? 'signIn' : result.status === 403 && result.data?.verify === true ? 'verify' : 'error';
  return {
    action: 'keep',
    nextCred: cred,
    outcome: null,
    statusKind,
    message: result.message,
  };
}
