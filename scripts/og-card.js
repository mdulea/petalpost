// Draws the link preview card of the site for og-card.html (?lang=ro for Romanian): the default template's suite on the
// tabletop of the home page. Sets data-ready on #card once drawn. The imports resolve as in preview-card.js.
import { paintCard } from '../js/card.js';
import { renderSuite, tableStyle } from '../js/envelope.js';
import { normalizeLang } from '../js/i18n.js';
import { makeInviteData } from '../js/invite.js';
import { DEFAULT_TEMPLATE, getTemplate } from '../js/templates.js';

const lang = normalizeLang(new URLSearchParams(location.search).get('lang') || 'en');
if (lang === 'ro') {
  document.documentElement.lang = 'ro';
  document.querySelector('#card h1').innerHTML = 'O invitație<br /><em>de păstrat.</em>';
  document.querySelector('#card .copy p').textContent = 'O creezi gratuit, trimiți un link și vezi cine vine.';
}

const template = getTemplate(DEFAULT_TEMPLATE, lang);
const invite = makeInviteData(template, undefined, lang);
const card = document.getElementById('card');
card.style.cssText = tableStyle(template);
document.getElementById('art').innerHTML = renderSuite(template, invite);
await paintCard(card.querySelector('canvas'), template, invite, { lang });
card.dataset.ready = template.id;
