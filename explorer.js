const projectView = { view: 'list', sort: null, descending: false };

function sortProjectsBy(key) {
  projectView.descending = projectView.sort === key && !projectView.descending;
  projectView.sort = key;
  renderProjectList();
  document.querySelector(`#projects-content [data-sort="${key}"]`).focus();
}

function changeProjectView(view) {
  projectView.view = view;
  if (activeProjectId) closeProject();
  else renderProjectList();
}

function goToAddress() {
  const address = document.getElementById('projects-address');
  const input = address.value.trim().replaceAll('/', '\\').replace(/\\+$/, '').toLowerCase();
  const root = address.defaultValue.toLowerCase();
  const parent = [root, 'my projects', '#projects'].find(path => input.startsWith(path + '\\'));
  const folder = parent ? input.slice(parent.length + 1) : input;
  address.setCustomValidity('');
  if ([root, 'projects', 'my projects', '..', '#projects'].includes(input)) {
    closeProject();
    return;
  }
  const project = projectApi.PROJECTS.find(item =>
    item.name.toLowerCase() === folder || item.id === folder);
  if (project) {
    openProject(project.id);
  } else {
    address.setCustomValidity('Folder not found. Enter a project name or My Projects.');
    address.reportValidity();
  }
}

function initializeExplorer() {
  const address = document.getElementById('projects-address');
  address.addEventListener('focus', () => address.select());
  address.addEventListener('input', () => address.setCustomValidity(''));
  address.addEventListener('keydown', event => {
    if (event.key === 'Enter') goToAddress();
    if (event.key === 'Escape') {
      updateProjectChrome(projectApi.getProjectById(activeProjectId, projectApi.PROJECTS));
      address.blur();
    }
  });

  document.querySelectorAll('.win-menubar').forEach(bar => {
    const win = bar.closest('.xp-window');
    const projects = win.id === 'win-projects';
    const file = [];
    if (projects) file.push(['Open', () => openProject(selectedProjectId)]);
    if (win.id === 'win-resume') file.push(['Print…', printResume]);
    file.push(['Close', () => closeWindow(win.id)]);
    addMenu(bar, 'File', file);
    if (projects) {
      addMenu(bar, 'View', [
        ['Thumbnails', () => changeProjectView('thumbnails')],
        ['List', () => changeProjectView('list')],
        ['Details', () => changeProjectView('details')]
      ]);
    }
    addMenu(bar, 'Favorites', [
      ['My Projects', () => openWindow('projects')],
      ['Résumé', () => openWindow('resume')],
      ['Contact', () => openWindow('contact')]
    ]);
    addMenu(bar, 'Tools', [
      ['Search…', () => openWindow('search')],
      ['Run…', showRunDialog]
    ]);
    addMenu(bar, 'Help', [['About Emanuel Nader', () => openWindow('about')]]);
  });

  const input = document.getElementById('search-input');
  input.addEventListener('input', renderSearchResults);
  renderSearchResults();
}

function addMenu(bar, title, actions) {
  const trigger = document.createElement('button');
  const popup = document.createElement('div');
  popup.className = 'xp-popup';
  popup.popover = 'auto';
  trigger.type = 'button';
  trigger.textContent = title;
  trigger.popoverTargetElement = popup;
  for (const [label, action] of actions) {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    item.addEventListener('click', () => {
      popup.hidePopover();
      action();
    });
    popup.append(item);
  }
  bar.append(trigger, popup);
  popup.addEventListener('toggle', event => {
    if (event.newState !== 'open') return;
    const rect = trigger.getBoundingClientRect();
    popup.style.left = Math.min(rect.left, innerWidth - popup.offsetWidth) + 'px';
    popup.style.top = Math.min(rect.bottom, innerHeight - popup.offsetHeight) + 'px';
    popup.firstElementChild.focus();
  });
  popup.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowDown') (event.target.nextElementSibling || popup.firstElementChild).focus();
    if (event.key === 'ArrowUp') (event.target.previousElementSibling || popup.lastElementChild).focus();
  });
}

function renderSearchResults() {
  const query = document.getElementById('search-input').value.trim().toLowerCase();
  const results = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  results.replaceChildren();
  results.scrollTop = 0;

  function addResult(name, detail, open) {
    const button = document.createElement('button');
    const title = document.createElement('strong');
    title.textContent = name;
    button.type = 'button';
    button.append(title, detail);
    button.addEventListener('click', open);
    results.append(button);
  }

  for (const project of projectApi.PROJECTS) {
    const fields = [project.name, project.category, project.summary, project.outcomeHeadline, project.whatIBuilt, ...project.stack,
      project.role, ...project.impact, ...project.engineeringDetails];
    if (fields.some(field => field.toLowerCase().includes(query))) {
      addResult(project.name, 'My Projects · ' + project.stack.join(', '), () => {
        openWindow('projects');
        openProject(project.id);
        document.getElementById('projects-content').focus();
      });
    }
  }
  for (const item of profileApi.EXPERIENCE) {
    const fields = [item.company, item.role, ...item.bullets];
    if (fields.some(field => field.toLowerCase().includes(query))) {
      addResult(item.company, 'Experience · ' + item.role, () => {
        openWindow('experience');
        const tile = document.getElementById('experience-' + item.id);
        tile.focus();
        tile.scrollIntoView({ block: 'start' });
      });
    }
  }
  const count = results.childElementCount;
  status.textContent = count + (count === 1 ? ' match' : ' matches') + ' in My Projects and Experience';
  if (!count) results.textContent = 'No matches found. Try another company, project or technology.';
}
