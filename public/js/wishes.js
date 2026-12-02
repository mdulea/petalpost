// Renders the illustrated tree and readable wish cards for either a guest or the tracker.
const SVG = 'http://www.w3.org/2000/svg';

function drawTree(wishes) {
  const tree = document.createElementNS(SVG, 'svg');
  tree.setAttribute('viewBox', '0 0 360 184');
  tree.setAttribute('aria-hidden', 'true');
  const branches = document.createElementNS(SVG, 'path');
  branches.setAttribute(
    'd',
    'M180 169 Q176 111 191 33 M180 128 Q153 94 102 66 M181 111 Q207 87 259 56 M184 89 Q165 55 139 40 M181 146 Q211 118 278 107 M179 142 Q144 123 90 105 M194 99 Q217 63 226 41',
  );
  tree.append(branches);
  for (const [index, wish] of wishes.entries()) {
    const angle = index * 2.4;
    const distance = Math.sqrt((index + 0.5) / wishes.length);
    const x = 180 + Math.cos(angle) * distance * 120;
    const y = 81 + Math.sin(angle) * distance * 58;
    const leaf = document.createElementNS(SVG, 'ellipse');
    leaf.setAttribute('cx', String(x));
    leaf.setAttribute('cy', String(y));
    leaf.setAttribute('rx', '9');
    leaf.setAttribute('ry', '4.5');
    leaf.setAttribute('transform', `rotate(${(angle * 180) / Math.PI}, ${x}, ${y})`);
    if (wish.hidden) leaf.classList.add('wish-hidden');
    tree.append(leaf);
  }
  return tree;
}

// Each leaf has a corresponding text card. appendAction can add tracker controls to the card.
export function renderWishes(display, wishes, empty, formatTime, appendAction = undefined) {
  display.querySelector('.wish-tree').replaceChildren(drawTree(wishes));
  const message = display.querySelector('.wish-empty');
  message.textContent = empty;
  message.hidden = wishes.length > 0;
  const list = display.querySelector('.wish-list');
  list.replaceChildren(
    ...wishes.map((wish) => {
      const card = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = wish.name;
      const time = document.createElement('time');
      time.dateTime = wish.createdAt;
      time.textContent = formatTime(wish.createdAt);
      const text = document.createElement('p');
      text.textContent = wish.text;
      card.append(name, time, text);
      appendAction?.(card, wish);
      return card;
    }),
  );
  display.hidden = false;
}
