const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = 'http://127.0.0.1:4173/';

test('shared project links open the requested case study directly', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });
  try {
    await page.goto(`${BASE_URL}#projects/trackbench`);
    assert.equal(await page.locator('#login-screen').isVisible(), false);
    assert.equal(await page.locator('#win-projects').isVisible(), true);
    assert.equal(await page.locator('.project-outcome').isVisible(), true);
    assert.match(await page.locator('#win-projects .win-title').textContent(), /trackbench/);
    assert.equal(new URL(page.url()).hash, '#projects/trackbench');
  } finally {
    await browser.close();
  }
});

test('desktop Start button fills the taskbar height and extends to authentic Luna width', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });
  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      document.getElementById('login-screen').classList.add('hidden');
      document.getElementById('desktop').classList.remove('hidden');
    });

    const geometry = await page.evaluate(() => {
      const taskbar = document.getElementById('taskbar').getBoundingClientRect();
      const desktop = document.getElementById('desktop').getBoundingClientRect();
      const startButton = document.querySelector('.start-btn').getBoundingClientRect();
      const startImage = document.querySelector('.start-btn img');
      return {
        taskbarHeight: taskbar.height,
        desktopBottom: desktop.bottom,
        taskbarTop: taskbar.top,
        startLeft: startButton.left,
        startButtonHeight: startButton.height,
        startWidth: startButton.width,
        startImageSrc: startImage?.getAttribute('src') || '',
      };
    });

    assert.equal(geometry.taskbarHeight, 40);
    assert.equal(geometry.desktopBottom, geometry.taskbarTop);
    assert.equal(geometry.startLeft, 0);
    assert.equal(geometry.startButtonHeight, 40);
    assert.match(geometry.startImageSrc, /start\.png/);
    assert.ok(Math.abs(geometry.startWidth - (40 * 97) / 30) < 2);
  } finally {
    await browser.close();
  }
});

test('opening About after a maximized Resume does not shrink Resume to 100px', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });
  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      window.doLogin();
    });
    await page.locator('#win-about:not(.hidden)').waitFor();

    const sizes = await page.evaluate(() => {
      window.openWindow('resume');
      window.openWindow('about');
      window.openWindow('resume');
      const resume = document.getElementById('win-resume').getBoundingClientRect();
      const desktop = document.getElementById('desktop').getBoundingClientRect();
      return {
        resumeWidth: resume.width,
        resumeHeight: resume.height,
        desktopWidth: desktop.width,
        desktopHeight: desktop.height,
        maximized: document.getElementById('win-resume').dataset.maximized,
      };
    });

    assert.equal(sizes.maximized, 'true');
    assert.ok(sizes.resumeWidth >= sizes.desktopWidth - 4, `resume width ${sizes.resumeWidth} vs desktop ${sizes.desktopWidth}`);
    assert.ok(sizes.resumeHeight >= sizes.desktopHeight - 4, `resume height ${sizes.resumeHeight} vs desktop ${sizes.desktopHeight}`);
  } finally {
    await browser.close();
  }
});

test('desktop preferences persist and title bars toggle maximization', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 768 } });
  try {
    await page.goto(BASE_URL + '#about');
    const about = page.locator('#win-about');
    const initial = await about.boundingBox();
    await about.locator('.win-titlebar').dblclick();
    assert.equal((await about.boundingBox()).width, 1280);
    await about.locator('.win-titlebar').dblclick();
    assert.deepEqual(await about.boundingBox(), initial);

    await page.mouse.click(1100, 650, { button: 'right' });
    await page.getByRole('button', { name: 'Properties', exact: true }).click();
    await page.getByLabel('Color scheme').selectOption('olive');
    await page.getByLabel('Desktop background').selectOption('coast');
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await page.locator('#speaker').click();
    const icon = page.locator('.desktop-icon[data-window="about"]');
    const start = await icon.boundingBox();
    await page.mouse.move(start.x + 25, start.y + 15);
    await page.mouse.down();
    await page.mouse.move(1260, 710, { steps: 6 });
    await page.mouse.up();
    const end = await icon.boundingBox();
    assert.ok(end.x > 1100 && end.y > 560, 'drop snaps to the last usable cell');
    await page.reload();
    assert.deepEqual(await icon.boundingBox(), end);
    assert.match(await page.locator('#desktop').evaluate(el => getComputedStyle(el).backgroundImage), /exploration-personal/);
    assert.equal(await page.locator('body').getAttribute('data-theme'), 'olive');
    assert.equal(await page.locator('#speaker').getAttribute('aria-pressed'), 'true');
    await page.locator('#start-btn').click();
    await page.locator('#arrange-start').click();
    assert.deepEqual(await icon.boundingBox(), start);
  } finally {
    await browser.close();
  }
});

test('Explorer supports alternate views, typed addresses and search across sections', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  try {
    await page.goto(BASE_URL + '#projects');
    const projects = page.locator('#win-projects');
    const trackbench = projects.locator('[data-project-id="trackbench"]');
    assert.match(await trackbench.innerText(), /53% fewer identity switches/);
    await trackbench.getByText('Open', { exact: true }).click();
    assert.equal(new URL(page.url()).hash, '#projects/trackbench');
    await projects.locator('#projects-up').click();
    const view = projects.getByRole('button', { name: 'View', exact: true });
    await view.click();
    await page.getByRole('button', { name: 'Thumbnails' }).click();
    assert.match(await projects.locator('[data-project-id="trackbench"] img').getAttribute('src'), /triage-bev/);
    await view.press('Enter');
    await page.locator('.xp-popup:popover-open button:focus').waitFor();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await projects.getByRole('button', { name: 'Project', exact: true }).click();
    assert.equal(await projects.locator('[data-project-id]').first().getAttribute('data-project-id'), 'autobook');
    const address = projects.getByLabel('Project location');
    await address.fill('ShortStack');
    await address.press('Enter');
    assert.equal(new URL(page.url()).hash, '#projects/shortstack');
    await page.locator('#start-btn').click();
    await page.locator('#start-menu').getByText('Search', { exact: true }).click();
    const results = page.locator('#search-results');
    await page.locator('#search-input').fill('C++');
    assert.match(await results.innerText(), /trackbench/);
    await page.locator('#search-input').fill('React');
    assert.match(await results.innerText(), /trackbench/);
    await results.getByText('Tesla', { exact: true }).click();
    assert.equal(await page.locator('#win-experience').isVisible(), true);
  } finally {
    await browser.close();
  }
});

test('phone visitors can read project outcomes and tap a folder to open it', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await page.goto(BASE_URL);
    await page.locator('#user-card').tap();
    await page.locator('.recent-work').getByText('trackbench').tap();
    assert.equal(new URL(page.url()).hash, '#projects/trackbench');
    await page.locator('#projects-up').tap();
    const folder = page.locator('[data-project-id="shortstack"]');
    assert.match(await folder.innerText(), /93% faster redirects/);
    await folder.tap();
    assert.equal(new URL(page.url()).hash, '#projects/shortstack');
    assert.equal(await page.getByLabel('Project location').inputValue(), 'My Projects\\ShortStack');
  } finally {
    await browser.close();
  }
});

test('résumé preview is visible in print media', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(BASE_URL + '#resume');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.resume-viewer img').isVisible(), true);
    assert.equal(await page.locator('#win-resume .win-toolbar').isVisible(), false);
  } finally {
    await browser.close();
  }
});

test('changing sound in another tab preserves the saved wallpaper', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(BASE_URL + '#about');
    const other = await page.context().newPage();
    await other.goto(BASE_URL + '#about');
    await page.locator('#start-btn').click();
    await page.locator('#start-menu [data-display]').click();
    await page.getByLabel('Desktop background').selectOption('bridge');
    await page.getByRole('button', { name: 'OK', exact: true }).click();
    await other.locator('#speaker').click();
    await page.reload();
    assert.match(await page.locator('#desktop').evaluate(el => getComputedStyle(el).backgroundImage), /golden-gate/);
    assert.equal(await page.locator('#speaker').getAttribute('aria-pressed'), 'true');
  } finally {
    await browser.close();
  }
});

test('browser Back returns to shared About after opening recent work', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(BASE_URL + '#about');
    await page.locator('.recent-work').getByText('trackbench').click();
    await page.goBack();
    assert.equal(new URL(page.url()).hash, '#projects');
    await page.goBack();
    assert.equal(new URL(page.url()).hash, '#about');
    await page.locator('#win-about.active').waitFor();
  } finally {
    await browser.close();
  }
});

test('keyboard focus follows a project opened from Search', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  try {
    await page.goto(BASE_URL + '#about');
    await page.locator('#start-btn').click();
    await page.locator('#start-menu').getByText('Search', { exact: true }).click();
    await page.locator('#search-input').fill('trackbench');
    await page.locator('#search-results button').first().press('Enter');
    assert.equal(new URL(page.url()).hash, '#projects/trackbench');
    assert.equal(await page.locator('#projects-content:focus-within').count(), 1);
  } finally {
    await browser.close();
  }
});

test('shrinking the desktop keeps valid icon positions reserved', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(BASE_URL + '#about');
    await page.locator('#win-about .win-close').click();
    const about = page.locator('.desktop-icon[data-window="about"]');
    const projects = page.locator('.desktop-icon[data-window="projects"]');
    const original = await about.boundingBox();
    await about.dragTo(page.locator('#desktop-icons'), { targetPosition: { x: 1200, y: 300 } });
    await projects.dragTo(page.locator('#desktop-icons'), { targetPosition: { x: 45, y: 40 } });
    assert.deepEqual(await projects.boundingBox(), original);
    await page.setViewportSize({ width: 900, height: 800 });
    await page.waitForFunction(() => document.querySelector('.desktop-icon').offsetLeft < innerWidth);
    assert.deepEqual(await projects.boundingBox(), original);
  } finally {
    await browser.close();
  }
});
