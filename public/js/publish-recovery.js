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
