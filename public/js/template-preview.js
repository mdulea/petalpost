// Entry module of the template preview, template.html and ro/model.html. It shows the template that ?t= names, or the
// default template for a missing or unknown id, on a mat with its envelope, with its name, tagline, occasion, style and
// color. "Customize this template" opens the editor with the template, which keeps the draft's edited text as the
// editor's ?t= switch does. The page shows no price, rating, paper format, sample or print item.
import { COLOR_LABELS, STYLE_LABELS, categoryLabel, normalizeLang } from './i18n.js';
import { editorUrl, makeInviteData } from './invite.js';
import { mountInvites } from './mount.js';
import { getTemplate, renderInvite } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const template = getTemplate(new URLSearchParams(location.search).get('t'), lang);

document.title = `${template.name} | Petalpost`;
document.getElementById('previewName').textContent = template.name;
document.getElementById('previewCrumb').textContent = template.name;
document.getElementById('previewTagline').textContent = template.tagline;
document.getElementById('previewTags').innerHTML = [
  categoryLabel(template.category, lang),
  STYLE_LABELS[lang][template.style],
  COLOR_LABELS[lang][template.color],
]
  .map((label) => `<span class="feed-tag">${label}</span>`)
  .join('');
/** @type {HTMLAnchorElement} */ (document.getElementById('previewCustomize')).href = editorUrl(template.id, lang);
mountInvites(
  document.getElementById('previewArt'),
  renderInvite(template, makeInviteData(template, undefined, lang), { label: template.name }),
);
