// The tracker's tabs: Overview, Guests, Seating, Messages and Settings. Each [role=tab] button in #trackerTabs names
// its tab in data-tab and controls, through aria-controls, the tab panel that holds the tab's sections. The page
// address keeps the open tab in its tab parameter, so a reload opens the same tab; the Overview tab has no parameter.
// A tab whose sections the invitation's mode hides is hidden, and the Overview tab opens in its place.

const DEFAULT_TAB = 'overview';

const tabs = () => /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('#trackerTabs [role="tab"]')]);
const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
const shownTabs = () => tabs().filter((tab) => !tab.hidden);

// Opens the tab named name, or the Overview tab when that tab is missing or hidden, and records it in the page
// address. Returns the open tab.
export function openTab(name) {
  const all = tabs();
  const target =
    all.find((tab) => tab.dataset.tab === name && !tab.hidden) ?? all.find((tab) => tab.dataset.tab === DEFAULT_TAB);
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
  openTab(tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')?.dataset.tab);
}
