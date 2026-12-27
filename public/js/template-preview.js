// Entry module of the page of one design, template.html and ro/model.html. It shows the template that ?t= names, or
// the default template for a missing or unknown id, as gallery.js shows it in its dialog. "Personalize this design"
// opens the editor with the template, which keeps the draft's edited text as the editor's ?t= switch does.
import { paintSamples } from './card.js';
import { detailMarkup, showFavorites } from './gallery.js';
import { normalizeLang } from './i18n.js';
import { getTemplate } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const template = getTemplate(new URLSearchParams(location.search).get('t'), lang);
const detail = document.getElementById('templateDetail');

document.title = `${template.name} | Petalpost`;
detail.innerHTML = detailMarkup(template).replace(/<(\/?)h2>/g, '<$1h1>');
paintSamples(detail);
showFavorites(detail);
