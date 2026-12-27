const DEFAULT_TAB = 'guests';

const tabs = () => [...document.querySelectorAll('#trackerTabs [role="tab"]')];
const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
const shownTabs = () => tabs().filter((tab) => !tab.hidden);

function reveal(tab) {
  const row = tab.parentElement;
  const { left, right } = tab.getBoundingClientRect();
  const edge = row.getBoundingClientRect();
  if (left < edge.left || right > edge.right) row.scrollLeft += left - edge.left - (edge.width - (right - left)) / 2;
}

export function openTab(name) {
  if (name === 'messages' || name === 'wishes') name = 'invitation';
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

export function initTabs() {
  const list = document.getElementById('trackerTabs');
  list.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const tab = event.target.closest('[role="tab"]');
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

export function showTabs() {
  for (const tab of tabs()) {
    tab.hidden = [...panelOf(tab).querySelectorAll('section')].every((section) => section.hidden);
  }
  const open = openTab(tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')?.dataset.tab);

  document.fonts.ready.then(() => {
    if (open.getAttribute('aria-selected') === 'true') reveal(open);
  });
}
