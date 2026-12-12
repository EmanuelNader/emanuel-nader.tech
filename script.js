// ==========================================================================
// STATE & INIT
// ==========================================================================
let zIndexCounter = 100;
const XP_SOUNDS = {
  startup: 'assets/sounds/xp-startup.mp3',
  shutdown: 'assets/sounds/xp-shutdown.mp3',
};
const xpAudio = {
  startup: null,
  shutdown: null,
};
const projectApi = window.PortfolioProjects;
const projectUi = window.PortfolioProjectsUi;
const profileApi = window.PortfolioProfile;
const profileUi = window.PortfolioProfileUi;
let projectNavigator = projectApi ? projectApi.createProjectNavigator(projectApi.PROJECTS) : null;
let selectedProjectId = projectApi ? projectApi.PROJECTS[0]?.id || null : null;
let activeProjectId = null;
let selectedHobbyId = profileApi?.HOBBIES[0]?.id || null;
let activeHobbyId = null;
let activeHobbyPhotoIndex = 0;

document.addEventListener('DOMContentLoaded', () => {
  // The icon assets carry the visual affordance; labels keep every caption
  // control explicit for assistive technology without rendering text glyphs.
  document.querySelectorAll('.win-btn').forEach((button) => {
    const label = button.classList.contains('win-close')
      ? 'Close'
      : button.classList.contains('win-max')
        ? 'Maximize'
        : 'Minimize';
    button.textContent = '';
    button.setAttribute('aria-label', label);
  });

  // Start clock
  updateClock();
  setInterval(updateClock, 1000);
  preloadXpSounds();
  initializeDesktop(xpAudio);

  // Desktop icon selection handling
  const icons = document.querySelectorAll('.desktop-icon');
  icons.forEach(icon => {
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      icons.forEach(i => i.classList.remove('selected'));
      icon.classList.add('selected');
    });
  });

  // Single-tap open on phones / narrow viewports (dblclick stays for desktop mouse)
  document.querySelectorAll('.desktop-icon[data-window]').forEach(icon => {
    icon.addEventListener('click', (e) => {
      if (!isTouchFriendlyViewport()) return;
      e.stopPropagation();
      openWindow(icon.dataset.window);
    });
  });

  // Deselect icons when clicking empty desktop
  document.getElementById('desktop').addEventListener('click', () => {
    icons.forEach(i => i.classList.remove('selected'));
    // Also close start menu if open
    hideStartMenu();
  });

  // Setup window focus listeners
  document.querySelectorAll('.xp-window').forEach(win => {
    win.addEventListener('mousedown', () => bringToFront(win.id));
    win.querySelector('.win-titlebar').addEventListener('dblclick', event => {
      if (!event.target.closest('button') && !isTouchFriendlyViewport()) maximizeWindow(win.id);
    });
  });

  const userCard = document.getElementById('user-card');
  if (userCard) {
    userCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        doLogin();
      }
    });
  }

  const runInput = document.getElementById('run-input');
  if (runInput) {
    runInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeRun();
      } else if (e.key === 'Escape') {
        hideRunDialog();
      }
    });
  }

  initializeExplorer();
  initializeProjectsExperience();
  initializeProfileExperience();
  initializeWindowResizeHandles();
  window.addEventListener('hashchange', openSharedWindow);
  openSharedWindow();
});

function initializeProfileExperience() {
  renderAbout();
  renderExperience();
  renderContact();

  const hobbiesContent = document.getElementById('hobbies-content');
  if (hobbiesContent) {
    hobbiesContent.addEventListener('click', (event) => {
      const photoControl = event.target.closest('[data-hobby-photo-direction]');
      if (photoControl) {
        event.preventDefault();
        event.stopPropagation();
        navigateHobbyPhotos(Number(photoControl.dataset.hobbyPhotoDirection));
        return;
      }
      const button = event.target.closest('[data-hobby-id]');
      if (!button) return;
      if (isTouchFriendlyViewport() || activeHobbyId) openHobby(button.dataset.hobbyId);
      else selectHobby(button.dataset.hobbyId);
    });
    hobbiesContent.addEventListener('dblclick', (event) => {
      const button = event.target.closest('[data-hobby-id]');
      if (button) openHobby(button.dataset.hobbyId);
    });
    hobbiesContent.addEventListener('keydown', (event) => {
      const button = event.target.closest('[data-hobby-id]');
      if (!button) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        openHobby(button.dataset.hobbyId);
      } else if (event.key === ' ') {
        event.preventDefault();
        selectHobby(button.dataset.hobbyId);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (!document.querySelector('#win-hobbies.active') || event.target.closest('input, select, dialog, .xp-popup')) return;
    if (event.key === 'Escape' && activeHobbyId && !document.getElementById('win-hobbies')?.classList.contains('hidden')) closeHobby();
    if (!activeHobbyId || document.getElementById('win-hobbies')?.classList.contains('hidden')) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      navigateHobbyPhotos(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      navigateHobbyPhotos(1);
    }
  });
}

function renderAbout() { profileUi?.renderAbout(); }
function renderExperience() { profileUi?.renderExperience(); }
function renderContact() { profileUi?.renderContact(); }
function renderHobbies() {
  profileUi?.renderHobbies({ selectedId: selectedHobbyId, activeId: activeHobbyId, photoIndex: activeHobbyPhotoIndex });
  updateHobbyChrome();
}

function selectHobby(hobbyId) {
  if (!profileApi?.HOBBIES.some((item) => item.id === hobbyId)) return;
  selectedHobbyId = hobbyId;
  document.querySelectorAll('#hobbies-content [data-hobby-id]').forEach((button) => {
    const isSelected = button.dataset.hobbyId === hobbyId;
    button.classList.toggle('selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });
  updateHobbyChrome();
}

function openHobby(hobbyId) {
  if (!profileApi?.HOBBIES.some((item) => item.id === hobbyId)) return;
  selectedHobbyId = hobbyId;
  activeHobbyId = hobbyId;
  activeHobbyPhotoIndex = 0;
  renderHobbies();
  const content = document.getElementById('hobbies-content');
  if (content) content.scrollTop = 0;
  document.querySelector('#hobbies-content .hobby-thumb.selected')?.focus({ preventScroll: true });
}

function closeHobby() {
  activeHobbyId = null;
  activeHobbyPhotoIndex = 0;
  renderHobbies();
  const content = document.getElementById('hobbies-content');
  if (content) content.scrollTop = 0;
  document.querySelector(`#hobbies-content [data-hobby-id="${selectedHobbyId}"]`)?.focus({ preventScroll: true });
}

function navigateHobbies(direction) {
  if (!profileApi?.HOBBIES.length) return;
  const current = Math.max(0, profileApi.HOBBIES.findIndex((item) => item.id === activeHobbyId));
  const next = (current + direction + profileApi.HOBBIES.length) % profileApi.HOBBIES.length;
  openHobby(profileApi.HOBBIES[next].id);
}

function navigateHobbyPhotos(direction) {
  const active = profileApi?.HOBBIES.find((item) => item.id === activeHobbyId);
  const count = active?.photos?.length || 0;
  if (count < 2) return;

  activeHobbyPhotoIndex = (activeHobbyPhotoIndex + direction + count) % count;
  renderHobbies();
  const content = document.getElementById('hobbies-content');
  if (content) content.scrollTop = 0;
}

function updateHobbyChrome() {
  if (!profileApi) return;
  const selected = profileApi.HOBBIES.find((item) => item.id === selectedHobbyId) || profileApi.HOBBIES[0];
  const active = profileApi.HOBBIES.find((item) => item.id === activeHobbyId);
  const activePhotos = active?.photos?.length ? active.photos : active ? [active.image] : [];
  const activePhoto = activePhotos[activeHobbyPhotoIndex] || activePhotos[0];
  const sidebar = document.getElementById('hobbies-sidebar');
  const address = document.getElementById('hobbies-address');
  const status = document.getElementById('hobbies-status');
  if (sidebar && selected) sidebar.textContent = selected.detail;
  if (address) address.value = active ? address.defaultValue + '\\' + active.name : address.defaultValue;
  if (status) {
    const imageKind = activePhoto?.kind === 'personal photo' ? 'Personal photo' : activePhoto?.kind === 'supplied media' ? 'Supplied media' : 'Illustrative image';
    status.textContent = active ? `${activeHobbyPhotoIndex + 1} of ${activePhotos.length} pictures • ${active.name} • ${imageKind}` : `${profileApi.HOBBIES.length} folders • Mixed personal and supplied images`;
  }
  ['hobbies-back', 'hobbies-up'].forEach((id) => { const el = document.getElementById(id); if (el) el.disabled = !active; });
  ['hobbies-previous', 'hobbies-next'].forEach((id) => { const el = document.getElementById(id); if (el) el.hidden = !active; });
}

async function copyContactValue(value, label) {
  const live = document.getElementById('contact-live');
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(value);
    if (live) live.textContent = `${label} copied to the clipboard.`;
  } catch (_error) {
    if (live) live.textContent = `Could not copy ${label.toLowerCase()}. Please select it manually.`;
  }
}

// ==========================================================================
// CLOCK
// ==========================================================================
function updateClock() {
  const now = new Date();
  let hours = now.getHours();
  // We want AM/PM string, 12-hour format like classic XP
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // the hour '0' should be '12'
  const minutes = now.getMinutes().toString().padStart(2, '0');
  
  const timeStr = `${hours}:${minutes} ${ampm}`;
  
  // XP only has clock in the system tray, login screen has no clock in the reference image
  const trayClock = document.getElementById('systray-clock');
  if (trayClock && (trayClock.textContent !== timeStr || !trayClock.title)) {
    trayClock.textContent = timeStr;
    trayClock.title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
  }
}

// ==========================================================================
// LOGIN SCREEN TRANSITION
// ==========================================================================
function ensureXpAudio(name) {
  if (!XP_SOUNDS[name]) return null;
  if (!xpAudio[name]) {
    const audio = new Audio(XP_SOUNDS[name]);
    audio.preload = 'auto';
    xpAudio[name] = audio;
  }
  return xpAudio[name];
}

function preloadXpSounds() {
  Object.keys(XP_SOUNDS).forEach((name) => {
    const audio = ensureXpAudio(name);
    if (audio) {
      // Kick off buffering without playing.
      audio.load();
    }
  });
}

function playXpSound(name) {
  const audio = ensureXpAudio(name);
  if (!audio) return Promise.resolve();

  try {
    audio.pause();
    audio.currentTime = 0;
  } catch (_error) {
    // Ignoring seek errors on freshly created audio elements.
  }

  const playAttempt = audio.play();
  if (playAttempt && typeof playAttempt.catch === 'function') {
    return playAttempt.catch(() => {
      // Browsers may block autoplay until a user gesture; login/shutdown clicks count.
    });
  }
  return Promise.resolve();
}

function stopXpSounds() {
  Object.values(xpAudio).forEach((audio) => {
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch (_error) {
      // no-op
    }
  });
}

function showBlackScreen() {
  document.body.innerHTML = '<div style="background:#000;width:100vw;height:100vh;margin:0;"></div>';
  document.body.style.margin = '0';
  document.documentElement.style.background = '#000';
}

function doLogin() {
  const loginScreen = document.getElementById('login-screen');

  // Login click unlocks autoplay — play the classic XP startup chime.
  playXpSound('startup');

  loginScreen.style.transition = 'opacity 0.5s ease-out';
  loginScreen.style.opacity = '0';

  setTimeout(() => {
    if (!loginScreen.classList.contains('hidden')) showDesktop('about');
  }, 500);
}

function showDesktop(windowId) {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('desktop').classList.remove('hidden');
  openWindow(windowId);
}

function openSharedWindow() {
  const section = window.location.hash.slice(1).split('/')[0];
  if (['projects', 'resume', 'experience', 'skills', 'contact', 'hobbies', 'about'].includes(section)) {
    showDesktop(section);
  }
}

function dismissWelcomeAndOpen(windowId, projectId) {
  // Push the project route before closing About so Back can return to #about.
  openWindow(windowId);
  closeWindow('win-about');
  if (projectId) openProject(projectId);
}

// ==========================================================================
// START MENU
// ==========================================================================
function toggleStartMenu(e) {
  if (e) {
    e.stopPropagation();
  }
  const menu = document.getElementById('start-menu');
  const btn = document.getElementById('start-btn');
  if (menu.classList.contains('hidden')) {
    menu.classList.remove('hidden');
    btn.classList.add('active');
    bringToFront('start-menu');
  } else {
    hideStartMenu();
  }
}

function hideStartMenu() {
  document.getElementById('start-menu').classList.add('hidden');
  document.getElementById('start-btn').classList.remove('active');
}

function startMenuOpen(winId) {
  openWindow(winId);
  hideStartMenu();
}

function showRunDialog() {
  hideStartMenu();
  const overlay = document.getElementById('run-overlay');
  const input = document.getElementById('run-input');
  overlay.classList.remove('hidden');
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 0);
  }
}

function hideRunDialog() {
  document.getElementById('run-overlay').classList.add('hidden');
}

function executeRun() {
  const raw = (document.getElementById('run-input')?.value || '').trim().toLowerCase();
  const aliases = {
    about: 'about',
    'about me': 'about',
    'my computer': 'about',
    projects: 'projects',
    'my projects': 'projects',
    search: 'search',
    experience: 'experience',
    skills: 'skills',
    'control panel': 'skills',
    contact: 'contact',
    hobbies: 'hobbies',
    'my pictures': 'hobbies',
    resume: 'resume',
    'my documents': 'resume',
    github: null,
    linkedin: null
  };

  hideRunDialog();

  if (raw.includes('github')) {
    openExternal('https://github.com/EmanuelNader');
    return;
  }
  if (raw.includes('linkedin')) {
    openExternal('https://linkedin.com/in/emanuelnader');
    return;
  }

  const winId = aliases[raw];
  if (winId) {
    openWindow(winId);
    return;
  }

  // Partial match fallback
  const keys = Object.keys(aliases);
  const hit = keys.find(k => k.includes(raw) || raw.includes(k));
  if (hit && aliases[hit]) {
    openWindow(aliases[hit]);
  }
}

function doLogoff() {
  history.replaceState(null, '', location.pathname + location.search);
  window.location.reload();
}

function doShutdown() {
  hideStartMenu();
  document.getElementById('shutdown-overlay').classList.remove('hidden');
  document.body.classList.add('shutdown-active');
}

function hideShutdown() {
  document.getElementById('shutdown-overlay').classList.add('hidden');
  document.body.classList.remove('shutdown-active');
}

function doStandBy() {
  hideShutdown();
  showBlackScreen();
}

function doTurnOff() {
  hideShutdown();
  // Keep Audio objects alive in JS memory so the chime continues after the black screen.
  playXpSound('shutdown');
  showBlackScreen();
}

function doRestart() {
  hideShutdown();
  playXpSound('shutdown');
  const audio = ensureXpAudio('shutdown');
  const reload = doLogoff;
  if (audio) {
    audio.addEventListener('ended', reload, { once: true });
    setTimeout(reload, 4000);
  } else {
    reload();
  }
}

// ===========================================================================
// PROJECT EXPLORER
// ==========================================================================
function initializeProjectsExperience() {
  if (!projectApi || !projectUi) return;

  const validationErrors = projectApi.validateProjects(projectApi.PROJECTS);
  if (validationErrors.length) {
    console.error('Project data failed validation:', validationErrors);
  }

  renderProjectList();

  const content = document.getElementById('projects-content');
  const sidebar = document.getElementById('projects-sidebar');

  content.addEventListener('click', event => {
    const sortButton = event.target.closest('[data-sort]');
    if (sortButton) {
      sortProjectsBy(sortButton.dataset.sort);
      return;
    }
    const projectButton = event.target.closest('[data-project-id]');
    if (projectButton) {
      const projectId = projectButton.dataset.projectId;
      selectProject(projectId);
      if (isTouchFriendlyViewport() || event.target.closest('.project-entry-open')) openProject(projectId);
      return;
    }

    const thumbnail = event.target.closest('[data-screenshot-src]');
    if (thumbnail) selectProjectScreenshot(thumbnail);
  });

  content.addEventListener('dblclick', event => {
    const projectButton = event.target.closest('[data-project-id]');
    if (projectButton) openProject(projectButton.dataset.projectId);
  });

  content.addEventListener('keydown', event => {
    const projectButton = event.target.closest('[data-project-id]');
    if (!projectButton) {
      if (event.key === 'Escape' && activeProjectId) closeProject();
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      openProject(projectButton.dataset.projectId);
    } else if (event.key === ' ') {
      event.preventDefault();
      selectProject(projectButton.dataset.projectId);
    }
  });

  sidebar.addEventListener('click', event => {
    const action = event.target.closest('[data-project-action]')?.dataset.projectAction;
    if (action === 'back') closeProject();
    if (action === 'open' && selectedProjectId) openProject(selectedProjectId);
  });
}

function renderProjectList() {
  if (!projectApi || !projectUi) return;
  const content = document.getElementById('projects-content');
  const sidebar = document.getElementById('projects-sidebar');
  if (!content || !sidebar) return;

  activeProjectId = null;
  content.scrollTop = 0;
  content.innerHTML = projectUi.renderProjectListMarkup(projectApi.PROJECTS, selectedProjectId, projectView);
  const selectedProject = projectApi.getProjectById(selectedProjectId, projectApi.PROJECTS);
  sidebar.innerHTML = projectUi.renderProjectSidebarMarkup(selectedProject, 'list');
  updateProjectChrome(null);
}

function selectProject(projectId) {
  const project = projectApi?.getProjectById(projectId, projectApi.PROJECTS);
  if (!project || activeProjectId) return false;

  selectedProjectId = projectId;
  document.querySelectorAll('#projects-content [data-project-id]').forEach(button => {
    const selected = button.dataset.projectId === projectId;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  document.getElementById('projects-sidebar').innerHTML = projectUi.renderProjectSidebarMarkup(project, 'list');
  document.getElementById('projects-status').textContent = `${project.name} selected — double-click to open`;
  return true;
}

function openProject(projectId, options = {}) {
  const project = projectApi?.getProjectById(projectId, projectApi.PROJECTS);
  if (!project || !projectNavigator.open(projectId)) return false;

  selectedProjectId = projectId;
  activeProjectId = projectId;
  renderProjectDetail(project);

  if (!options.skipRoute && window.location.hash !== projectApi.projectRouteFor(projectId)) {
    window.history.pushState({ projectId }, '', projectApi.projectRouteFor(projectId));
  }
  return true;
}

function closeProject(options = {}) {
  if (!projectApi || !projectNavigator) return;

  if (activeProjectId) projectNavigator.close();
  renderProjectList();

  if (!options.skipRoute && window.location.hash !== projectApi.projectRouteFor()) {
    window.history.pushState({ projectId: null }, '', projectApi.projectRouteFor());
  }
  document.getElementById('projects-content')?.focus();
}

function navigateProjects(direction) {
  if (!projectNavigator) return;
  const projectId = projectNavigator.navigate(direction);

  if (projectId) {
    const project = projectApi.getProjectById(projectId, projectApi.PROJECTS);
    selectedProjectId = projectId;
    activeProjectId = projectId;
    renderProjectDetail(project);
  } else {
    renderProjectList();
  }

  window.history.replaceState({ projectId }, '', projectApi.projectRouteFor(projectId));
  document.getElementById('projects-content')?.focus();
}

function syncProjectRoute() {
  if (!projectApi || !projectUi) return;
  const route = projectApi.parseProjectRoute(window.location.hash, projectApi.PROJECTS);
  const canonicalHash = projectApi.canonicalProjectRoute(window.location.hash, projectApi.PROJECTS);
  if (window.location.hash !== canonicalHash) {
    window.history.replaceState({ projectId: route.projectId }, '', canonicalHash);
  }

  if (route.view === 'detail') {
    if (projectNavigator.current() !== route.projectId) projectNavigator.open(route.projectId);
    openProject(route.projectId, { skipRoute: true });
  } else {
    if (projectNavigator.current() !== null) projectNavigator.close();
    renderProjectList();
  }
}

function renderProjectDetail(project) {
  const content = document.getElementById('projects-content');
  const sidebar = document.getElementById('projects-sidebar');
  if (!content || !sidebar) return;

  content.innerHTML = projectUi.renderProjectDetailMarkup(project);
  sidebar.innerHTML = projectUi.renderProjectSidebarMarkup(project, 'detail');
  updateProjectChrome(project);
  content.scrollTop = 0;
}

function updateProjectChrome(project) {
  const projectWindow = document.getElementById('win-projects');
  const title = project ? `${project.name} — My Projects` : 'My Projects';
  const titleElement = projectWindow?.querySelector('.win-title');
  const addressElement = document.getElementById('projects-address');
  const statusElement = document.getElementById('projects-status');
  if (titleElement) titleElement.textContent = title;
  if (addressElement) {
    const root = isTouchFriendlyViewport() ? 'My Projects' : addressElement.defaultValue;
    addressElement.value = project ? root + '\\' + project.name : root;
    addressElement.setCustomValidity('');
    addressElement.scrollLeft = addressElement.scrollWidth;
  }
  if (statusElement) statusElement.textContent = project ? `1 object — ${project.name}` : `${projectApi.PROJECTS.length} objects`;

  const backButton = document.getElementById('projects-back');
  const forwardButton = document.getElementById('projects-forward');
  const upButton = document.getElementById('projects-up');
  if (backButton) backButton.disabled = !projectNavigator?.canGoBack();
  if (forwardButton) forwardButton.disabled = !projectNavigator?.canGoForward();
  if (upButton) upButton.disabled = !project;

  const taskbarTitle = document.querySelector('#tb-btn-win-projects .taskbar-win-title');
  if (taskbarTitle) taskbarTitle.textContent = title;
}

function selectProjectScreenshot(thumbnail) {
  const hero = document.querySelector('#projects-content .project-hero-image');
  const caption = document.querySelector('#projects-content .project-gallery-caption');
  if (!hero) return;

  hero.src = thumbnail.dataset.screenshotSrc;
  hero.alt = thumbnail.dataset.screenshotAlt;
  if (caption) caption.textContent = thumbnail.dataset.screenshotCaption;
  document.querySelectorAll('#projects-content .project-thumbnail').forEach(button => {
    const selected = button === thumbnail;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function printResume() {
  openWindow('resume');
  window.print();
}

// ===========================================================================
// WINDOW MANAGEMENT
// ==========================================================================
function isTouchFriendlyViewport() {
  return window.matchMedia('(max-width: 640px), (pointer: coarse)').matches;
}

function isMaximized(win) {
  return win?.dataset.maximized === 'true';
}

function parseStyleSize(value, fallback) {
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  if (String(value).trim().endsWith('%')) return fallback;
  return parsed;
}

function getPageZoom() {
  return parseFloat(window.getComputedStyle(document.body).zoom) || 1;
}

function saveRestoreRect(win) {
  if (!win || isMaximized(win)) return;
  const computed = window.getComputedStyle(win);
  const width = parseStyleSize(win.style.width, win.offsetWidth || parseStyleSize(computed.width, 760));
  const height = parseStyleSize(win.style.height, win.offsetHeight || parseStyleSize(computed.height, 520));
  win.dataset.origLeft = win.style.left || computed.left || '100px';
  win.dataset.origTop = win.style.top || computed.top || '40px';
  win.dataset.origWidth = `${Math.max(280, width)}px`;
  win.dataset.origHeight = `${Math.max(200, height)}px`;
}

function applyMaximizedLayout(win) {
  win.style.left = '0px';
  win.style.top = '0px';
  win.style.width = '100%';
  win.style.height = '100%';
  win.dataset.maximized = 'true';
}

function restoreWindow(win) {
  win.style.left = win.dataset.origLeft || '100px';
  win.style.top = win.dataset.origTop || '100px';
  win.style.width = win.dataset.origWidth || '600px';
  win.style.height = win.dataset.origHeight || '400px';
  win.dataset.maximized = 'false';
  clampWindowToDesktop(win);
}

function clampWindowToDesktop(win) {
  if (isTouchFriendlyViewport() || isMaximized(win)) return;
  const desk = document.getElementById('desktop');
  if (!desk || !win) return;
  const deskRect = desk.getBoundingClientRect();
  const pageZoom = getPageZoom();
  const desktopWidth = deskRect.width / pageZoom;
  const desktopHeight = deskRect.height / pageZoom;
  const maxW = Math.max(280, desktopWidth - 8);
  const maxH = Math.max(200, desktopHeight - 8);
  const style = win.style;
  const w = Math.min(Math.max(280, parseStyleSize(style.width, win.offsetWidth)), maxW);
  const h = Math.min(Math.max(200, parseStyleSize(style.height, win.offsetHeight)), maxH);
  style.width = w + 'px';
  style.height = h + 'px';
  let left = parseFloat(style.left) || 0;
  let top = parseFloat(style.top) || 0;
  left = Math.min(Math.max(0, left), Math.max(0, desktopWidth - w));
  top = Math.min(Math.max(0, top), Math.max(0, desktopHeight - h));
  style.left = left + 'px';
  style.top = top + 'px';
}

function openWindow(id) {
  const winId = `win-${id}`;
  const win = document.getElementById(winId);
  if (!win) {
    console.warn(`Window ${winId} not found`);
    return;
  }
  
  if (id === 'about' && !win.dataset.positioned && !isTouchFriendlyViewport()) {
    const desktop = document.getElementById('desktop');
    const inset = desktop.clientHeight < 756 ? 184 : 96;
    win.style.width = Math.min(740, desktop.clientWidth - inset - 8) + 'px';
    win.dataset.positioned = 'true';
  }
  if (id === 'hobbies' && !document.getElementById('hobbies-content').childElementCount) {
    renderHobbies();
  }
  if (win.classList.contains('hidden')) {
    win.classList.remove('hidden');
    createTaskbarButton(winId, id);
  }

  if (isTouchFriendlyViewport()) {
    applyMaximizedLayout(win);
  } else if (win.dataset.openMode === 'maximized') {
    if (!isMaximized(win)) {
      saveRestoreRect(win);
      applyMaximizedLayout(win);
    }
  } else if (!isMaximized(win)) {
    clampWindowToDesktop(win);
  }

  bringToFront(winId);
  hideStartMenu();

  if (id === 'search') {
    const input = document.getElementById('search-input');
    input.focus();
    input.select();
  }

  if (id === 'projects' && projectApi) {
    if (!window.location.hash.startsWith('#projects')) {
      window.history.pushState({ projectId: null }, '', projectApi.projectRouteFor());
    }
    syncProjectRoute();
  }
}

function closeWindow(winId) {
  const win = document.getElementById(winId);
  if (!win) return;
  win.classList.add('hidden');

  if (winId === 'win-' + location.hash.slice(1).split('/')[0]) {
    history.replaceState(null, '', location.pathname + location.search);
  }
  
  // Remove from taskbar
  const tbBtn = document.getElementById(`tb-btn-${winId}`);
  if (tbBtn) tbBtn.remove();
}

function minimizeWindow(winId) {
  const win = document.getElementById(winId);
  if (!win) return;
  win.classList.add('hidden');
  
  const tbBtn = document.getElementById(`tb-btn-${winId}`);
  if (tbBtn) tbBtn.classList.remove('active');
}

function maximizeWindow(winId) {
  const win = document.getElementById(winId);
  if (!win) return;

  if (isMaximized(win)) {
    restoreWindow(win);
  } else {
    saveRestoreRect(win);
    applyMaximizedLayout(win);
  }
  bringToFront(winId);
}

function bringToFront(winId) {
  // Start menu stacks above windows but must not clear the focused window's
  // taskbar "pressed" tab — real XP keeps that tab inset while Start is open.
  if (winId === 'start-menu') {
    const sm = document.getElementById('start-menu');
    if (sm && !sm.classList.contains('hidden')) {
      zIndexCounter++;
      sm.style.zIndex = zIndexCounter;
    }
    return;
  }

  document.querySelectorAll('.xp-window').forEach(w => {
    w.classList.remove('active');
  });
  document.querySelectorAll('.taskbar-win-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  const win = document.getElementById(winId);
  if (win) {
    zIndexCounter++;
    win.style.zIndex = zIndexCounter;
    win.classList.add('active');
    win.classList.remove('hidden');
  }

  const tbBtn = document.getElementById(`tb-btn-${winId}`);
  if (tbBtn) tbBtn.classList.add('active');
}

// ==========================================================================
// WINDOW DRAGGING + RESIZE
// ==========================================================================
let isDragging = false;
let currentDragWin = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
let isResizing = false;
let currentResizeWin = null;
let resizeStartX = 0;
let resizeStartY = 0;
let resizeStartW = 0;
let resizeStartH = 0;

function initializeWindowResizeHandles() {
  document.querySelectorAll('.xp-window').forEach((win) => {
    if (win.querySelector('.win-resize-grip')) return;
    const grip = document.createElement('div');
    grip.className = 'win-resize-grip';
    grip.title = 'Resize';
    grip.setAttribute('aria-hidden', 'true');
    grip.addEventListener('mousedown', (event) => startResize(event, win.id));
    win.appendChild(grip);
  });
}

function startDrag(e, winId) {
  // Prevent dragging if maximizing/minimizing/closing buttons clicked
  if (e.button !== 0 || e.target.closest('button')) return;
  if (e.target.closest('.win-resize-grip')) return;
  
  const win = document.getElementById(winId);
  if (win.dataset.maximized === 'true') return; // Cannot drag maximized windows
  
  isDragging = true;
  currentDragWin = win;
  
  // Calculate offset of click relative to window's current position
  const rect = win.getBoundingClientRect();
  dragOffsetX = e.clientX - rect.left;
  dragOffsetY = e.clientY - rect.top;
  
  bringToFront(winId);
  e.preventDefault();
}

function startResize(e, winId) {
  if (e.button != null && e.button !== 0) return;
  const win = document.getElementById(winId);
  if (!win || isMaximized(win) || isTouchFriendlyViewport()) return;

  e.preventDefault();
  e.stopPropagation();
  isResizing = true;
  currentResizeWin = win;
  const zoom = getPageZoom();
  resizeStartX = e.clientX;
  resizeStartY = e.clientY;
  resizeStartW = parseStyleSize(win.style.width, win.offsetWidth / zoom);
  resizeStartH = parseStyleSize(win.style.height, win.offsetHeight / zoom);
  document.documentElement.classList.add('resizing');
  bringToFront(winId);
}

document.addEventListener('mousemove', (e) => {
  if (isResizing && currentResizeWin) {
    const zoom = getPageZoom();
    currentResizeWin.style.width = `${resizeStartW + (e.clientX - resizeStartX) / zoom}px`;
    currentResizeWin.style.height = `${resizeStartH + (e.clientY - resizeStartY) / zoom}px`;
    clampWindowToDesktop(currentResizeWin);
    return;
  }

  if (!isDragging || !currentDragWin) return;
  
  // New position
  let newX = e.clientX - dragOffsetX;
  let newY = e.clientY - dragOffsetY;
  
  // Ensure titlebar remains accessible (at least partially visible)
  if (newY < 0) newY = 0;
  
  currentDragWin.style.left = `${newX}px`;
  currentDragWin.style.top = `${newY}px`;
});

document.addEventListener('mouseup', () => {
  isDragging = false;
  currentDragWin = null;
  isResizing = false;
  currentResizeWin = null;
  document.documentElement.classList.remove('resizing');
});

// ==========================================================================
// TASKBAR BUTTONS
// ==========================================================================
function createTaskbarButton(winId, type) {
  const tbContainer = document.getElementById('taskbar-windows');
  
  // Check if exists
  if (document.getElementById(`tb-btn-${winId}`)) return;
  
  const titleMap = {
    'about': 'About Emanuel Nader',
    'projects': 'My Projects',
    'search': 'Search Results',
    'experience': 'Experience',
    'skills': 'Skills',
    'contact': 'Contact',
    'hobbies': 'Hobbies',
    'resume': 'Resume.pdf'
  };
  
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = `tb-btn-${winId}`;
  btn.className = 'taskbar-win-btn active';
  btn.innerHTML = `<span class="tb-icon icon-${type}" aria-hidden="true"></span><span class="taskbar-win-title">${titleMap[type]}</span>`;
  
  btn.addEventListener('click', () => {
    const win = document.getElementById(winId);
    if (!win) return;
    
    // Toggle active/minimize logic
    if (win.classList.contains('active') && !win.classList.contains('hidden')) {
      minimizeWindow(winId);
    } else {
      bringToFront(winId);
    }
  });
  
  tbContainer.appendChild(btn);
}

// ==========================================================================
// UTILS
// ==========================================================================
function openExternal(url) {
  window.open(url, '_blank');
}
