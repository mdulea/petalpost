// The tracker has Overview, Guests, Seating, Messages, Wishes and Settings tabs. Each [role=tab] button in
// #trackerTabs names its tab in data-tab and uses aria-controls to link to the panel that holds the sections. The page
// address keeps the open tab in its tab parameter, so a reload opens the same tab; the Overview tab has no parameter.
// A tab whose sections the invitation's mode hides is hidden, and the Overview tab opens in its place.

const DEFAULT_TAB = 'overview';

const tabs = () => /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('#trackerTabs [role="tab"]')]);
const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
const shownTabs = () => tabs().filter((tab) => !tab.hidden);

// Scrolls the row of tabs, which is wider than a phone, until all of tab shows. The page itself does not move.
function reveal(tab) {
  const row = tab.parentElement;
  const { left, right } = tab.getBoundingClientRect();
  const edge = row.getBoundingClientRect();
  if (left < edge.left || right > edge.right) row.scrollLeft += left - edge.left - (edge.width - (right - left)) / 2;
}

// Opens the tab named name, or the Overview tab when that tab is missing or hidden, and records it in the page
// address. Returns the open tab.
export function openTab(name) {
  const all = tabs();
  const target =
    all.find((tab) => tab.dataset.tab === name && !tab.hidden) ?? all.find((tab) => tab.dataset.tab === DEFAULT_TAB);
  const changed = target.getAttribute('aria-selected') !== 'true';
  for (const tab of all) {
    const open = tab === target;
    tab.setAttribute('aria-selected', String(open));
    tab.tabIndex = open ? 0 : -1;
    panelOf(tab).hidden = !open;
  }
  const url = new URL(location.href);
  if (target.dataset.tab === DEFAULT_TAB) url.searchParams.delete('tab');
  else url.searchParams.set('tab', target.dataset.tab);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  reveal(target);
  if (changed) panelOf(target).dispatchEvent(new Event('tracker:tab-open'));
  return target;
}

// Binds the tab buttons, with the arrow, Home and End keys moving between the shown tabs, and opens the tab that the
// page address names.
export function initTabs() {
  const list = document.getElementById('trackerTabs');
  list.addEventListener('click', (event) => {
    const tab = /** @type {HTMLElement} */ (event.target).closest('[role="tab"]');
    if (tab instanceof HTMLElement) openTab(tab.dataset.tab);
  });
  list.addEventListener('keydown', (event) => {
    const shown = shownTabs();
    const at = shown.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    const next = {
      ArrowRight: shown[(at + 1) % shown.length],
      ArrowLeft: shown[(at - 1 + shown.length) % shown.length],
      Home: shown[0],
      End: shown[shown.length - 1],
    }[event.key];
    if (!next) return;
    event.preventDefault();
    openTab(next.dataset.tab).focus();
  });
  openTab(new URLSearchParams(location.search).get('tab'));
}

// Hides each tab whose sections are all hidden after a load, and keeps the open tab unless it is hidden.
export function showTabs() {
  for (const tab of tabs()) {
    tab.hidden = [...panelOf(tab).querySelectorAll('section')].every((section) => section.hidden);
  }
  const open = openTab(tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')?.dataset.tab);
  // The site's fonts widen the tabs when they arrive after this.
  document.fonts.ready.then(() => {
    if (open.getAttribute('aria-selected') === 'true') reveal(open);
  });
}
