// Renders the occasion's example invitation and the parts that its design highlights.
import { renderSuite, tableStyle } from '../public/js/envelope.js';
import { UI } from '../public/js/i18n.js';
import { guestRegistry, makeInviteData, mapLink, menuLabels } from '../public/js/invite.js';
import { displayDate, escapeHtml, formatTime } from '../public/js/templates.js';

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
    sample: 'Sample invitation',
    schedule: 'Sample party schedule',
    moments: ['Guests arrive', 'Party games', 'Cake and candles'],
    menu: 'Sample brunch menu',
    meals: ['Quiche and salad', 'Vegetarian tart', 'Pancakes and fruit'],
    directions: 'Get directions',
    registry: 'Example registry services',
    greeting: 'From the hosts',
  },
  ro: {
    sample: 'Exemplu de invitație',
    schedule: 'Exemplu de program',
    moments: ['Sosirea invitaților', 'Jocuri', 'Tort și lumânări'],
    menu: 'Exemplu de meniu de brunch',
    meals: ['Quiche și salată', 'Tartă vegetariană', 'Clătite și fructe'],
    directions: 'Vezi traseul',
    registry: 'Exemple de servicii pentru liste de cadouri',
    greeting: 'Mesajul gazdelor',
  },
};

// The example of an occasion page: its first template as a suite that plays the opening, beside the event details and
// the part that hosts of the occasion ask about most.
export function occasionExample(template, lang) {
  const copy = EXAMPLE[lang];
  const suite = SUITE[template.category];
  const data = makeInviteData(template, undefined, lang);
  const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
  let part = '';
  if (suite === 'birthday') {
    const locale = lang === 'ro' ? 'ro-RO' : 'en-US';
    part = `<h3>${copy.schedule}</h3>${list(
      copy.moments.map((name, i) => `<b>${formatTime(['14:00', '14:30', '15:30'][i], locale)}</b> ${escapeHtml(name)}`),
    )}`;
  } else if (suite === 'baby-shower' && data.message) {
    part = `<h3>${copy.greeting}</h3><p>${escapeHtml(data.message)}</p>`;
  } else if (suite === 'brunch') {
    const menu = copy.meals.map((name, i) => ({ id: `meal-${i}`, name }));
    part = `<h3>${copy.menu}</h3>${list(menuLabels({ menu }, lang).map(({ name }) => escapeHtml(name)))}`;
  } else if (suite === 'housewarming') {
    const registry = [
      { title: 'MyRegistry', url: 'https://www.myregistry.com/us/en/create/housewarming-registry/' },
      { title: 'Giftster', url: 'https://www.giftster.com/welcome/' },
    ];
    part = `<h3>${copy.registry}</h3>${list(
      guestRegistry({ registry }).map(
        ({ title, url }) =>
          `<a class="textLink" href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`,
      ),
    )}`;
  }
  const map = suite === 'housewarming' ? mapLink(data) : null;
  return `<div class="example">
    <button type="button" class="sheet ${template.color}" data-act="sample" data-value="${template.id}" aria-label="${UI[lang].gallery.opening}: ${template.name}" style="${escapeHtml(tableStyle(template))}">${renderSuite(template, data, { sample: true, lang })}</button>
    <div class="exampleDetails">
      <p class="kicker">${copy.sample}</p>
      <h2>${escapeHtml(data.title)}</h2>
      <p>${escapeHtml(displayDate(data, lang))}<br />${escapeHtml([data.venue, data.address].filter(Boolean).join(', '))}</p>
      ${map ? `<a class="textLink" href="${escapeHtml(map)}" target="_blank" rel="noopener noreferrer">${copy.directions}</a>` : ''}
      ${part}
    </div>
  </div>`;
}
