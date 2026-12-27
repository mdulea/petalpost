import { expect, newBrowser, newHost, openGuest, openTracker, publish, test } from './browser-setup.js';

const DANGER = 'rgb(161, 22, 50)';

const contrastOf = (locator, property, { onParent = false } = {}) =>
  locator.evaluate(
    (element, { property, onParent }) => {
      const channels = (color) => {
        const parts = color.match(/^rgba?\(([^)]+)\)$/)?.[1].split(/[\s,/]+/);
        if (!parts) throw new Error(`Cannot read the color ${color}`);
        const [r, g, b, alpha = 1] = parts.map(Number);
        return { rgb: [r, g, b], alpha };
      };
      const luminance = (rgb) => {
        const [r, g, b] = rgb
          .map((value) => value / 255)
          .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const layers = [];
      for (let node = onParent ? element.parentElement : element; node; node = node.parentElement) {
        const { backgroundColor, backgroundImage } = getComputedStyle(node);
        if (backgroundImage !== 'none') throw new Error(`Cannot measure contrast over ${backgroundImage}`);
        const layer = channels(backgroundColor);
        layers.push(layer);
        if (layer.alpha === 1) break;
      }
      const background = layers.reduceRight(
        (below, { rgb, alpha }) => below.map((value, i) => rgb[i] * alpha + value * (1 - alpha)),
        [255, 255, 255],
      );
      const foreground = channels(getComputedStyle(element).getPropertyValue(property)).rgb;
      const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (high + 0.05) / (low + 0.05);
    },
    { property, onParent },
  );

async function expectDangerText(locator) {
  await expect(locator).toBeVisible();
  await expect(locator).toHaveCSS('color', DANGER);
  expect(await contrastOf(locator, 'color')).toBeGreaterThanOrEqual(4.5);
}

for (const [lang, template, nameError, settings, passwordError] of [
  ['en', 'birthday', 'Enter your name.', 'account-settings.html', 'The password is wrong.'],
  ['ro', 'botez-porumbel', 'Scrie-ți numele.', 'ro/setari-cont.html', 'Parola nu este corectă.'],
]) {
  test(`in ${lang}, an invalid entry and destructive actions share one readable danger color`, async ({ browser }) => {
    const host = await newHost(browser);
    const { invitation, manage } = await publish(host.page, 'Zoe turns 30', { lang, template });

    const guest = await newBrowser(browser);
    await openGuest(guest.page, invitation, 'openReply');
    await guest.page.click('#sendReply');
    await expectDangerText(guest.page.getByText(nameError, { exact: true }));
    const name = guest.page.locator('#guestName');
    await expect(name).toBeFocused();
    await name.blur();
    await expect(name).toHaveCSS('border-top-color', DANGER);
    expect(await contrastOf(name, 'border-top-color')).toBeGreaterThanOrEqual(3);
    expect(await contrastOf(name, 'border-top-color', { onParent: true })).toBeGreaterThanOrEqual(3);

    await openTracker(host.page, manage);
    await host.page.click('#tab-settings');
    await expectDangerText(host.page.locator('#endEvent'));
    await expectDangerText(host.page.locator('#deleteEvent'));

    await host.page.goto(settings);
    const deleteAccount = host.page.locator('#deleteForm button[type="submit"]');
    await expect(deleteAccount).toBeEnabled();
    await expectDangerText(deleteAccount);
    await host.page.fill('#deletePassword', 'not the password');
    host.page.once('dialog', (dialog) => dialog.accept());
    await deleteAccount.click();
    const refused = host.page.locator('#deleteForm .status');
    await expect(refused).toHaveText(passwordError);
    await expectDangerText(refused);
    expect([...host.problems, ...guest.problems]).toEqual([]);
  });
}
