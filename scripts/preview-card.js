import { renderSuite, tableStyle, templateEnvelope } from '../js/envelope.js';
import { getTemplate } from '../js/templates.js';

const template = getTemplate(new URLSearchParams(location.search).get('t'));
const { emblem } = templateEnvelope(template);
const card = document.getElementById('card');
card.style.cssText = tableStyle(template);
document.getElementById('art').innerHTML = renderSuite(template, {
  title: template.name,
  envelope: { emblem: emblem === 'initial' ? 'leaf' : emblem },
});

const art = new Image();
art.src = `/art/${template.id}.webp`;
await art.decode();
const canvas = card.querySelector('canvas');
canvas.width = 800;
canvas.height = 1200;
canvas.getContext('2d').drawImage(art, 0, 0, canvas.width, canvas.height);
card.dataset.ready = template.id;
