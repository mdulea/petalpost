// Renders the occasion's example invitation and the parts that its design highlights.
import { localeOf } from '../public/js/i18n.js';
import { guestRegistry, makeInviteData, mapLink, menuLabels } from '../public/js/invite.js';
import { escapeHtml, formatWhen, renderInvite, renderSchedule } from '../public/js/templates.js';

const SUITE = {
  Wedding: 'wedding',
  Cununie: 'wedding',
  Birthday: 'birthday',
  Moț: 'birthday',
  'Baby shower': 'baby-shower',
  Botez: 'baby-shower',
  Brunch: 'brunch',
  Graduation: 'graduation',
  Housewarming: 'housewarming',
};

const EXAMPLE = {
  en: {
    schedule: 'Sample party schedule',
    moments: ['Guests arrive', 'Party games', 'Cake and candles'],
    menu: 'Sample brunch menu',
    meals: ['Quiche and salad', 'Vegetarian tart', 'Pancakes and fruit'],
    venue: 'Sample venue',
    directions: 'Get directions',
    registry: 'Example registry services',
    flowers: 'When and where',
    greeting: 'From the hosts',
  },
  ro: {
    schedule: 'Exemplu de program',
    moments: ['Sosirea invitaților', 'Jocuri', 'Tort și lumânări'],
    menu: 'Exemplu de meniu de brunch',
    meals: ['Quiche și salată', 'Tartă vegetariană', 'Clătite și fructe'],
    venue: 'Exemplu de locație',
    directions: 'Vezi traseul',
    registry: 'Exemple de servicii pentru liste de cadouri',
    flowers: 'Când și unde',
    greeting: 'Mesajul gazdelor',
  },
};

export const suiteOf = (category) => SUITE[category];

export function occasionExample(suite, template, lang) {
  const copy = EXAMPLE[lang];
  const locale = localeOf(lang);
  const data = makeInviteData(template, undefined, lang);
  const card = renderInvite(template, data, { locale });
  let before = '';
  let after = '';
  if (suite === 'birthday') {
    const subEvents = copy.moments.map((name, i) => ({ id: `part-${i}`, name, time: ['14:00', '14:30', '15:30'][i] }));
    after = `<section class="occasion-timeline"><h2>${copy.schedule}</h2><ol>
      ${renderSchedule({ subEvents }, locale)}</ol></section>`;
  } else if (suite === 'baby-shower') {
    before = `<section class="occasion-floral-detail">
      <h2>${copy.flowers}</h2><p>${escapeHtml(formatWhen(data.date, data.time, locale))}</p>
      <p>${escapeHtml(data.venue)}<br />${escapeHtml(data.address)}</p>
    </section>`;
    after = `<section class="occasion-floral-detail">
      <h2>${copy.greeting}</h2><p>${escapeHtml(data.message)}</p>
    </section>`;
  } else if (suite === 'brunch') {
    const menu = copy.meals.map((name, i) => ({ id: `meal-${i}`, name }));
    after = `<section class="occasion-menu"><h2>${copy.menu}</h2><ul>
      ${menuLabels({ menu }, lang)
        .map(({ name }) => `<li>${escapeHtml(name)}</li>`)
        .join('')}</ul></section>`;
  } else if (suite === 'housewarming') {
    const registry = [
      { title: 'MyRegistry', url: 'https://www.myregistry.com/us/en/create/housewarming-registry/' },
      { title: 'Giftster', url: 'https://www.giftster.com/welcome/' },
    ];
    const map = mapLink(data);
    after = `<div class="occasion-address">
      <section><h2>${copy.venue}</h2><p>${escapeHtml(data.venue)}<br />${escapeHtml(data.address)}</p>
        ${
          map
            ? `<a class="btn btn-ghost" href="${escapeHtml(map)}" target="_blank" rel="noopener noreferrer">
          ${copy.directions}</a>`
            : ''
        }</section>
      <section class="occasion-registry"><h2>${copy.registry}</h2><ul>
        ${guestRegistry({ registry })
          .map(
            ({ title, url }) =>
              `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a></li>`,
          )
          .join('')}
      </ul></section></div>`;
  }
  const layout = before ? ' occasion-example--floral' : after ? ' occasion-example--paired' : '';
  return `<div class="occasion-example${layout}">
    ${before}
    <div class="preview-stage occasion-envelope">
      <div class="preview-card" data-occasion-template="${template.id}">${card}</div>
    </div>
    ${after}
  </div>`;
}
