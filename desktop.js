function initializeDesktop(audio) {
  const storageKey = 'emanuel-portfolio.desktop.v1';
  const desktop = document.getElementById('desktop');
  const menu = document.getElementById('desktop-menu');
  const dialog = document.getElementById('display-properties');
  const preview = document.getElementById('wallpaper-preview');
  const theme = document.getElementById('theme-choice');
  const background = document.getElementById('background-choice');
  const speaker = document.getElementById('speaker');

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
    } catch {
      // Preferences still work for this visit when storage is disabled.
    }
    return {};
  }

  const settings = readSettings();

  function save(changes) {
    Object.assign(settings, changes);
    try {
      // Keep unrelated choices made in other tabs since this one opened.
      localStorage.setItem(storageKey, JSON.stringify({ ...readSettings(), ...changes }));
    } catch {
      // Storage can be blocked or full.
    }
  }

  function updateSound() {
    const muted = settings.muted === true;
    speaker.setAttribute('aria-pressed', String(muted));
    speaker.title = muted ? 'Unmute system sounds' : 'Mute system sounds';
    for (const sound of Object.values(audio)) sound.muted = muted;
  }

  speaker.addEventListener('click', () => {
    save({ muted: !settings.muted });
    updateSound();
  });
  updateSound();

  function applyDisplay() {
    document.body.dataset.theme = settings.theme || 'blue';
    desktop.dataset.background = settings.background || 'bliss';
  }
  applyDisplay();

  function updatePreview() {
    preview.dataset.theme = theme.value;
    preview.dataset.background = background.value;
  }

  function commitDisplay() {
    const changes = {};
    if (theme.value !== document.body.dataset.theme) changes.theme = theme.value;
    if (background.value !== desktop.dataset.background) changes.background = background.value;
    save(changes);
    applyDisplay();
  }

  dialog.addEventListener('change', updatePreview);
  dialog.addEventListener('submit', event => {
    if (event.submitter?.value === 'ok') commitDisplay();
  });
  document.getElementById('apply-display').addEventListener('click', commitDisplay);
  document.querySelectorAll('[data-display]').forEach(button => {
    button.addEventListener('click', () => {
      menu.hidePopover();
      hideStartMenu();
      theme.value = document.body.dataset.theme;
      background.value = desktop.dataset.background;
      updatePreview();
      dialog.showModal();
      background.focus();
    });
  });

  const grid = document.getElementById('desktop-icons');
  grid.addEventListener('contextmenu', event => {
    if (event.target !== grid) return;
    event.preventDefault();
    hideStartMenu();
    menu.showPopover();
    menu.style.left = Math.min(event.clientX, innerWidth - menu.offsetWidth) + 'px';
    menu.style.top = Math.min(event.clientY, innerHeight - menu.offsetHeight) + 'px';
    menu.querySelector('button').focus();
  });

  const icons = Array.from(grid.children);
  let positions = Array.isArray(settings.positions) ? settings.positions : [];
  const cellWidth = 90;
  const cellHeight = 84;
  let rows = 1;
  let columns = 1;

  function layout() {
    if (!grid.clientWidth || innerWidth <= 640) return;
    rows = Math.max(1, Math.floor(grid.clientHeight / cellHeight));
    columns = Math.max(1, Math.floor(grid.clientWidth / cellWidth));
    // Reserve all pins that still fit before relocating any off-screen icons.
    const occupied = new Set();
    const slots = icons.map((icon, index) => {
      const saved = positions[index];
      if (!Number.isInteger(saved?.column) || !Number.isInteger(saved?.row)) return null;
      if (saved.column < 0 || saved.column >= columns || saved.row < 0 || saved.row >= rows) return null;
      const slot = saved.column * rows + saved.row;
      if (occupied.has(slot)) return null;
      occupied.add(slot);
      return slot;
    });

    let free = 0;
    icons.forEach((icon, index) => {
      let slot = slots[index];
      if (slot === null) {
        while (occupied.has(free)) free++;
        slot = free++;
      }
      icon.style.left = 8 + Math.floor(slot / rows) * cellWidth + 'px';
      icon.style.top = 8 + (slot % rows) * cellHeight + 'px';
    });
  }

  function arrangeIcons() {
    positions = [];
    save({ positions: [] });
    layout();
    menu.hidePopover();
    hideStartMenu();
  }

  document.getElementById('arrange-icons').addEventListener('click', arrangeIcons);
  document.getElementById('arrange-start').addEventListener('click', arrangeIcons);
  new ResizeObserver(layout).observe(grid);

  function cell(icon) {
    return {
      column: Math.min(columns - 1, Math.round((icon.offsetLeft - 8) / cellWidth)),
      row: Math.min(rows - 1, Math.round((icon.offsetTop - 8) / cellHeight))
    };
  }

  icons.forEach((icon, index) => {
    icon.tabIndex = 0;
    icon.setAttribute('role', 'button');
    icon.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (icon.dataset.window) openWindow(icon.dataset.window);
      else icon.click();
    });

    let drag = null;
    let moved = false;
    icon.addEventListener('pointerdown', event => {
      moved = false;
      if (event.button !== 0 || isTouchFriendlyViewport()) return;
      icon.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY, left: icon.offsetLeft, top: icon.offsetTop };
    });
    icon.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      icon.classList.add('moving');
      icon.style.left = Math.max(8, Math.min(grid.clientWidth - cellWidth, drag.left + dx)) + 'px';
      icon.style.top = Math.max(8, Math.min(grid.clientHeight - cellHeight, drag.top + dy)) + 'px';
    });
    icon.addEventListener('pointerup', () => {
      if (drag && moved) {
        positions = icons.map(cell);
        const target = positions[index];
        const displaced = positions.findIndex((other, i) =>
          i !== index && other.row === target.row && other.column === target.column);
        if (displaced >= 0) {
          positions[displaced] = {
            column: (drag.left - 8) / cellWidth,
            row: (drag.top - 8) / cellHeight
          };
        }
        save({ positions });
      }
    });
    icon.addEventListener('lostpointercapture', () => {
      drag = null;
      icon.classList.remove('moving');
      layout();
    });
    icon.addEventListener('click', event => {
      if (moved && event.detail) event.stopImmediatePropagation();
    }, true);
  });
}
