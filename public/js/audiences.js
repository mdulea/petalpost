// DOM-free rules of the audiences in the tracker's Messages tab, the groups of guest-list parties a host sends the
// update to on WhatsApp. A party is one entry of the management read's parties, with its {personal, preview} links on
// party.links when the API returned its personal secret. Listed in tests/check-dom-free.js.

// The audiences in the order the Messages tab offers them.
export const AUDIENCES = ['everyone', 'attending', 'noReply'];

// The parties of audience that have a personal link: every one, the ones whose reply accepts, or the ones without a
// reply.
export function audienceParties(parties, audience) {
  const reachable = parties.filter((party) => !party.revoked && party.links);
  if (audience === 'attending') return reachable.filter((party) => party.reply?.attending);
  if (audience === 'noReply') return reachable.filter((party) => !party.reply);
  return reachable;
}
