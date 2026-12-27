export const AUDIENCES = ['everyone', 'attending', 'noReply'];

export function audienceParties(parties, audience) {
  const reachable = parties.filter((party) => !party.revoked && party.links);
  if (audience === 'attending') return reachable.filter((party) => party.reply?.attending);
  if (audience === 'noReply') return reachable.filter((party) => !party.reply);
  return reachable;
}
