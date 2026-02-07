// ---------------------------------------------------------------------------
// Config & State
// ---------------------------------------------------------------------------

const API_BASE = 'http://localhost:8000';

let currentProjectId = null;
let currentProject = null;
let currentShots = [];
let currentCameras = [];
let currentLenses = [];
let editingShotId = null;
let currentTakes = {}; // map: { [shotId]: [ takeObj, ... ] }
let selectedShotId = null;

// ---------------------------------------------------------------------------
// LocalStorage
// ---------------------------------------------------------------------------

function saveProjectToStorage(projectId) {
    localStorage.setItem('lastProjectId', projectId);
}

function getLastProjectId() {
    return localStorage.getItem('lastProjectId');
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (data) options.body = JSON.stringify(data);

    const response = await fetch(`${API_BASE}${endpoint}`, options);
    if (!response.ok) {
        const error = await response.json();
        throw error;
    }
    return response.json();
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve camera/lens names from select elements and collect shot form data. */
function collectShotFormData(prefix = '') {
    const p = prefix;
    const cameraSelect = document.getElementById(`${p}CameraSelect`);
    const lensSelect = document.getElementById(`${p}LensSelect`);
    const selectedCameraId = cameraSelect.value ? parseInt(cameraSelect.value) : null;
    const selectedLensId = lensSelect.value ? parseInt(lensSelect.value) : null;

    const cameraModel = selectedCameraId
        ? (currentCameras.find(c => c.id === selectedCameraId)?.model_name ?? null)
        : null;
    const lensModel = selectedLensId
        ? (currentLenses.find(l => l.id === selectedLensId)?.model_name ?? null)
        : null;

    const val = id => document.getElementById(id).value;
    const focalLength = val(`${p}FocalLengthInput`);
    const tStop = val(`${p}TStopInput`);
    const cameraHeight = val(`${p}CameraHeightInput`);
    const distance = val(`${p}DistanceInput`);
    const type = (() => {
        const el = document.getElementById(`${p}TypeSelect`);
        return el ? el.value : 'shot';
    })();

    return {
        sequence: val(`${p}SequenceInput`),
        shot_number: parseInt(val(`${p}ShotNumberInput`)),
        description: val(`${p}DescriptionInput`),
        camera_model: cameraModel,
        lens_model: lensModel,
        focal_length: focalLength ? parseFloat(focalLength) : null,
        t_stop: tStop ? parseFloat(tStop) : null,
        camera_height: cameraHeight ? parseFloat(cameraHeight) : null,
        distance_to_subject: distance ? parseFloat(distance) : null,
        chromeball_recorded: document.getElementById(`${p}ChromeballCheck`).checked,
        greyball_recorded: document.getElementById(`${p}GreyballCheck`).checked,
        notes: val(`${p}NotesInput`),
        shot_type: type,
    };
}

/**
 * Show/hide shot form fields depending on the shot type.
 * prefix examples: 'modal', 'edit', 'inline' (or '' for top-level ids)
 */
function setShotFormVisibility(prefix = '', type = 'shot') {
    const p = prefix || '';
    // Fields that are only relevant for full "shot" type
    // Fields that are only relevant for full "shot" type (note: Notes should remain visible for lensgrid)
    const conditionalIds = [
        `${p}TStopInput`,
        `${p}CameraHeightInput`,
        `${p}DistanceInput`,
        `${p}ChromeballCheck`,
        `${p}GreyballCheck`
    ];

    const showFull = type !== 'lensgrid';
    conditionalIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const group = el.closest('.form-group') || el.parentElement;
        if (group) group.style.display = showFull ? '' : 'none';
    });

    // Sequence / Shot number / Description should be hidden for lensgrid
    const seqIds = [`${p}SequenceInput`, `${p}ShotNumberInput`];
    const descId = `${p}DescriptionInput`;
    if (type === 'lensgrid') {
        seqIds.concat([descId]).forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            const row = el.closest('.form-row') || el.closest('.form-group') || el.parentElement;
            if (row) row.style.display = 'none';
        });
    } else {
        seqIds.concat([descId]).forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            const row = el.closest('.form-row') || el.closest('.form-group') || el.parentElement;
            if (row) row.style.display = '';
        });
    }

    // Ensure camera/lens/focal remain visible for lensgrid
    const alwaysVisible = [`${p}CameraSelect`, `${p}LensSelect`, `${p}FocalLengthInput`];
    alwaysVisible.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const group = el.closest('.form-group') || el.parentElement;
        if (group) group.style.display = '';
    });
}

/** Build the HTML for a single shot card. */
function buildShotCardHTML(shot) {
    return `
        <div class="shot-header">
            <h3>${shot.sequence}-${shot.shot_number}</h3>
            <button class="btn btn-sm btn-secondary" data-shot-id="${shot.id}">Edit</button>
        </div>
        <p class="shot-description">${shot.description || '(no description)'}</p>
        <div class="shot-details">
            <span>📷 ${shot.camera_model || 'No camera'}</span>
            <span>🔍 ${shot.lens_model || 'No lens'}</span>
            ${shot.focal_length ? `<span>📏 ${shot.focal_length}mm</span>` : ''}
        </div>
        ${shot.notes ? `<p class="shot-notes">📝 ${shot.notes}</p>` : ''}
    `;
}

/** Render a list of shots into a container, attaching edit handlers. */
function renderShotList(container, shots) {
    container.innerHTML = '';

    if (shots.length === 0) {
        container.innerHTML = '<p class="empty-message">No shots yet. Click "+ Add Shot" to create one.</p>';
        return;
    }

    shots.forEach(shot => {
        const card = document.createElement('div');
        card.className = 'shot-card';
        card.innerHTML = buildShotCardHTML(shot);
        card.querySelector('button').addEventListener('click', () => openShotDetail(shot.id));
        container.appendChild(card);
    });
}

/** Populate a camera <select> element, optionally pre-selecting by model name. */
function populateCameraSelect(selectId, selectedModelName = null) {
    const select = document.getElementById(selectId);
    select.innerHTML = '<option value="">Select camera...</option>';
    currentCameras.forEach(camera => {
        const option = document.createElement('option');
        option.value = camera.id;
        option.textContent = camera.model_name;
        if (selectedModelName && camera.model_name === selectedModelName) {
            option.selected = true;
        }
        select.appendChild(option);
    });
}

/** Populate a lens <select> element, optionally pre-selecting by model name. */
function populateLensSelect(selectId, selectedModelName = null) {
    const select = document.getElementById(selectId);
    select.innerHTML = '<option value="">Select lens...</option>';
    currentLenses.forEach(lens => {
        const option = document.createElement('option');
        option.value = lens.id;
        let label = lens.model_name;
        if (lens.lens_type === 'prime') {
            label += ` (${lens.focal_length}mm)`;
        } else if (lens.lens_type === 'zoom') {
            label += ` (${lens.focal_length_min}-${lens.focal_length_max}mm)`;
        }
        option.textContent = label;
        if (selectedModelName && lens.model_name === selectedModelName) {
            option.selected = true;
        }
        select.appendChild(option);
    });
}

/** Toggle a modal's visibility. */
function toggleModal(modalId, show) {
    document.getElementById(modalId).style.display = show ? 'flex' : 'none';
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

async function loadProjects() {
    try {
        const projects = await apiCall('/projects/');
        const projectsList = document.getElementById('projectsList');
        projectsList.innerHTML = '';

        projects.forEach(project => {
            const div = document.createElement('div');
            div.className = 'project-item';
            div.innerHTML = `
                <div class="project-header">
                    <h4>${project.project_name}</h4>
                    <span class="project-id">ID: ${project.id}</span>
                </div>
                <p class="project-description">${project.description || '(no description)'}</p>
                <button class="btn btn-primary" data-project-id="${project.id}">Open Project</button>
            `;
            div.querySelector('button').addEventListener('click', () => openProject(project.id));
            projectsList.appendChild(div);
        });
    } catch (error) {
        console.error('Error loading projects:', error);
        alert('Failed to load projects');
    }
}

async function handleCreateProject(e) {
    e.preventDefault();
    const projectName = document.getElementById('projectNameInput').value.trim();
    const description = document.getElementById('projectDescInput').value;

    if (!projectName) {
        alert('Project name is required');
        return;
    }

    try {
        await apiCall('/projects/', 'POST', { project_name: projectName, description: description || '' });
        document.getElementById('projectForm').reset();
        loadProjects();
    } catch (error) {
        console.error('Error creating project:', error);
        alert('Failed to create project');
    }
}

async function openProject(projectId) {
    currentProjectId = projectId;
    saveProjectToStorage(projectId);

    try {
        currentProject = await apiCall(`/projects/${projectId}`);
        currentShots = currentProject.shots || [];

        await Promise.all([loadCameras(), loadLenses()]);

        document.getElementById('projectsView').style.display = 'none';
        document.getElementById('projectDetailView').style.display = 'block';
        document.getElementById('backBtn').style.display = 'inline-flex';
    document.getElementById('projectBreadcrumb').style.display = 'block';
    document.getElementById('projectName').textContent = currentProject.project_name;
    const headerStatsEl = document.getElementById('headerStats');
    if (headerStatsEl) headerStatsEl.style.display = 'flex';
    const addShotBtnEl = document.getElementById('addShotBtn');
    if (addShotBtnEl) addShotBtnEl.style.display = 'block';

        updateStats();
        renderShots();
        populateCameraSelect('modalCameraSelect');
        populateLensSelect('modalLensSelect');
        loadTakesFromStorage();
    } catch (error) {
        console.error('Error opening project:', error);
        alert('Failed to open project');
    }
}

function backToProjects() {
    currentProjectId = null;
    currentProject = null;

    document.getElementById('projectDetailView').style.display = 'none';
    document.getElementById('projectsView').style.display = 'block';
    document.getElementById('backBtn').style.display = 'none';
    document.getElementById('projectBreadcrumb').style.display = 'none';
    const headerStatsEl2 = document.getElementById('headerStats');
    if (headerStatsEl2) headerStatsEl2.style.display = 'none';

    loadProjects();
}

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------

async function loadShots() {
    if (!currentProjectId) return;
    try {
        currentShots = await apiCall(`/projects/${currentProjectId}/shots/`);
        renderShots();
    } catch (error) {
        console.error('Error loading shots:', error);
    }
}

function renderShots() {
    renderShotList(document.getElementById('shotsContainer'), currentShots);
    renderShotListSidebar();
    updateStats();
}

/** Render the list of shots into the sidebar (clickable list) */
function renderShotListSidebar() {
    const container = document.getElementById('shotsListSidebar');
    if (!container) return;
    container.innerHTML = '';

    if (currentShots.length === 0) {
        container.innerHTML = '<p class="empty-message">No shots yet.</p>';
        return;
    }

    currentShots.forEach(shot => {
        const item = document.createElement('div');
        item.className = 'shots-list-item';
        if (shot.id === selectedShotId) item.classList.add('selected');
        item.dataset.shotId = shot.id;

        // left content (title + sub)
        const left = document.createElement('div');
        left.style.flex = '1';
        left.style.cursor = 'pointer';
        const title = document.createElement('strong');
        title.textContent = `${shot.sequence}-${shot.shot_number}`;
        const sub = document.createElement('div');
        sub.className = 'shots-list-sub';
        sub.textContent = shot.description || '';
        left.appendChild(title);
        left.appendChild(sub);

        // click selects and shows takes
        left.addEventListener('click', () => {
            selectedShotId = shot.id;
            updateSidebarControls();
            renderTakesListForShot(shot.id);
        });

        // right small edit icon for shot preset
        const right = document.createElement('div');
        right.style.marginLeft = '0.5rem';
        const editIcon = document.createElement('button');
        editIcon.className = 'icon-btn edit-preset-icon';
        editIcon.title = 'Edit preset';
        editIcon.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
        `;
        // clicking pen should open shot edit modal and not trigger selection click
        editIcon.addEventListener('click', (e) => { e.stopPropagation(); selectedShotId = shot.id; updateSidebarControls(); openShotDetail(shot.id); });

        item.appendChild(left);
        right.appendChild(editIcon);
        item.appendChild(right);
        container.appendChild(item);
    });

    updateSidebarControls();
}

// --------------------
// Takes (client-side)
// --------------------

function takesStorageKey() {
    return `vfx_takes_project_${currentProjectId}`;
}

function loadTakesFromStorage() {
    if (!currentProjectId) return;
    try {
        const raw = localStorage.getItem(takesStorageKey());
        currentTakes = raw ? JSON.parse(raw) : {};
    } catch (err) {
        console.error('Failed to load takes from storage', err);
        currentTakes = {};
    }
}

function saveTakesToStorage() {
    if (!currentProjectId) return;
    try {
        localStorage.setItem(takesStorageKey(), JSON.stringify(currentTakes));
    } catch (err) {
        console.error('Failed to save takes to storage', err);
    }
}

function getTakesForShot(shotId) {
    return (currentTakes[shotId] || []).slice();
}

function addTakeForShot(shotId, take) {
    if (!currentTakes[shotId]) currentTakes[shotId] = [];
    currentTakes[shotId].push(take);
    saveTakesToStorage();
}

function renderTakesListForShot(shotId) {
    const shot = currentShots.find(s => s.id === shotId);
    const container = document.getElementById('shotsContainer');
    if (!container) return;

    container.innerHTML = '';

    // Header with shot title and create-take button
    const header = document.createElement('div');
    header.className = 'shots-header';
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';
    header.style.marginBottom = '1rem';
    header.innerHTML = `<h2>${shot.sequence}-${shot.shot_number} takes</h2>`;
    const createBtn = document.createElement('button');
    createBtn.className = 'btn btn-primary';
    createBtn.textContent = '+ Create Take (from preset)';
    createBtn.addEventListener('click', () => {
        createTakeFromShot(shotId);
        renderTakesListForShot(shotId);
    });
    header.appendChild(createBtn);
    container.appendChild(header);

    const takes = getTakesForShot(shotId);
    if (takes.length === 0) {
        container.appendChild(document.createElement('p')).textContent = 'No takes yet. Create one from the preset.';
        return;
    }

    const list = document.createElement('div');
    list.style.display = 'flex';
    list.style.flexDirection = 'column';
    list.style.gap = '0.5rem';

    takes.forEach((take, idx) => {
        const item = document.createElement('div');
        item.className = 'shots-list-item';
        item.style.display = 'flex';
        item.style.alignItems = 'center';

        const left = document.createElement('div');
        left.style.flex = '1';
        left.style.cursor = 'pointer';
        left.innerHTML = `<strong>Take ${take.number}</strong> <span style="color:var(--text-secondary); margin-left: .5rem;">${new Date(take.created_at).toLocaleString()}</span><div class="shots-list-sub">${take.notes || ''}</div>`;
        left.addEventListener('click', () => renderTakeDetailsInMain(shotId, take.id));

        item.appendChild(left);
        list.appendChild(item);
    });

    container.appendChild(list);
}

/** Update sidebar controls (show edit preset button and highlight) */
function updateSidebarControls() {
    // highlight selected shot in the list
    const items = document.querySelectorAll('.shots-list-item');
    items.forEach(it => {
        if (parseInt(it.dataset.shotId) === selectedShotId) it.classList.add('selected');
        else it.classList.remove('selected');
    });
}

function createTakeFromShot(shotId) {
    const shot = currentShots.find(s => s.id === shotId);
    if (!shot) return;
    const takes = getTakesForShot(shotId);
    // If there are previous takes, prefer copying the most recent take's settings
    const lastTake = takes.length ? takes[takes.length - 1] : null;
    // Determine next take number (use highest existing number + 1 to be safe)
    const highest = takes.reduce((acc, t) => Math.max(acc, t.number || 0), 0);
    const nextNumber = highest + 1 || 1;
    const id = `t_${Date.now()}`;
    const source = lastTake || shot; // copy from last take if present, else from shot preset
    const take = {
        id,
        number: nextNumber,
        created_at: new Date().toISOString(),
        // copy fields from source (last take or shot preset)
        sequence: source.sequence,
        shot_number: source.shot_number,
        description: source.description,
        shot_type: source.shot_type || 'shot',
        camera_model: source.camera_model,
        lens_model: source.lens_model,
        focal_length: source.focal_length,
        t_stop: source.t_stop,
        camera_height: source.camera_height,
        distance_to_subject: source.distance_to_subject,
        chromeball_recorded: source.chromeball_recorded,
        greyball_recorded: source.greyball_recorded,
        notes: '',
    };
    addTakeForShot(shotId, take);
    // Open the newly created take's detail view so the user can continue quickly
    renderTakeDetailsInMain(shotId, take.id);
}

function renderTakeDetailsInMain(shotId, takeId) {
    const takes = getTakesForShot(shotId);
    const take = takes.find(t => t.id === takeId);
    const container = document.getElementById('shotsContainer');
    if (!container) return;
    if (!take) { container.innerHTML = '<p class="empty-message">Take not found.</p>'; return; }

    // Render details similar to inline shot form but for the take and save to storage
    container.innerHTML = '';
    const form = document.createElement('form');
    form.className = 'inline-shot-form';

    form.innerHTML = `
        <div class="form-group">
            <label>Type</label>
            <select id="inlineTypeSelect">
                <option value="shot">Shot</option>
                <option value="lensgrid">Lensgrid</option>
            </select>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Sequence</label>
                <input type="text" id="inlineSequenceInput" value="${take.sequence}" readonly>
            </div>
            <div class="form-group">
                <label>Shot Number</label>
                <input type="number" id="inlineShotNumberInput" value="${take.shot_number}" readonly>
            </div>
        </div>
        <div class="form-group">
            <label>Description</label>
            <textarea id="inlineDescriptionInput" rows="2" readonly>${take.description || ''}</textarea>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Camera</label>
                <select id="inlineCameraSelect"></select>
            </div>
            <div class="form-group">
                <label>Lens</label>
                <select id="inlineLensSelect"></select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Focal Length (mm)</label>
                <input type="number" id="inlineFocalLengthInput" step="0.1" value="${take.focal_length || ''}">
            </div>
            <div class="form-group">
                <label>T-Stop</label>
                <input type="number" id="inlineTStopInput" step="0.1" value="${take.t_stop || ''}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Camera Height (m)</label>
                <input type="number" id="inlineCameraHeightInput" step="0.1" value="${take.camera_height || ''}">
            </div>
            <div class="form-group">
                <label>Distance to Subject (m)</label>
                <input type="number" id="inlineDistanceInput" step="0.1" value="${take.distance_to_subject || ''}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group checkbox">
                <label><input type="checkbox" id="inlineChromeballCheck" ${take.chromeball_recorded ? 'checked' : ''}> Chromeball Recorded</label>
            </div>
            <div class="form-group checkbox">
                <label><input type="checkbox" id="inlineGreyballCheck" ${take.greyball_recorded ? 'checked' : ''}> Greyball Recorded</label>
            </div>
        </div>
        <div class="form-group">
            <label>Notes</label>
            <textarea id="inlineNotesInput" rows="2">${take.notes || ''}</textarea>
        </div>
        <div class="modal-actions" style="border-top: none; padding-top: 0; margin-top: 0.5rem;">
            <button id="inlineShowAllTakesBtn" type="button" class="btn btn-secondary">Show all takes</button>
            <button id="inlineSaveBtn" type="submit" class="btn btn-primary">Save Take</button>
        </div>
    `;

    container.appendChild(form);

    populateCameraSelect('inlineCameraSelect', take.camera_model);
    populateLensSelect('inlineLensSelect', take.lens_model);
    const inlineLens = document.getElementById('inlineLensSelect');
    if (inlineLens) inlineLens.addEventListener('change', () => updateFocalLengthField(false, 'inlineLensSelect', 'inlineFocalLengthInput'));

    // Type select -> show/hide relevant fields
    const inlineType = document.getElementById('inlineTypeSelect');
    if (inlineType) {
        inlineType.value = take.shot_type || 'shot';
        inlineType.addEventListener('change', () => setShotFormVisibility('inline', inlineType.value));
        setShotFormVisibility('inline', inlineType.value);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        // update take in storage
        const updated = Object.assign({}, take, {
            camera_model: (function(){ const v = document.getElementById('inlineCameraSelect').value; const id = v?parseInt(v):null; return id? (currentCameras.find(c=>c.id===id)?.model_name ?? null):null; })(),
            lens_model: (function(){ const v = document.getElementById('inlineLensSelect').value; const id = v?parseInt(v):null; return id? (currentLenses.find(l=>l.id===id)?.model_name ?? null):null; })(),
            focal_length: (function(){ const v = document.getElementById('inlineFocalLengthInput').value; return v?parseFloat(v):null; })(),
            t_stop: (function(){ const v = document.getElementById('inlineTStopInput').value; return v?parseFloat(v):null; })(),
            camera_height: (function(){ const v = document.getElementById('inlineCameraHeightInput').value; return v?parseFloat(v):null; })(),
            distance_to_subject: (function(){ const v = document.getElementById('inlineDistanceInput').value; return v?parseFloat(v):null; })(),
            chromeball_recorded: document.getElementById('inlineChromeballCheck').checked,
            greyball_recorded: document.getElementById('inlineGreyballCheck').checked,
            notes: document.getElementById('inlineNotesInput').value,
            shot_type: (document.getElementById('inlineTypeSelect') ? document.getElementById('inlineTypeSelect').value : (take.shot_type || 'shot')),
        });
        // replace in currentTakes
        const arr = currentTakes[shotId] || [];
        const idx = arr.findIndex(t => t.id === takeId);
        if (idx !== -1) { arr[idx] = updated; currentTakes[shotId] = arr; saveTakesToStorage(); }
        renderTakeDetailsInMain(shotId, takeId);
    });

    const backBtn = document.getElementById('inlineShowAllTakesBtn');
    if (backBtn) backBtn.addEventListener('click', () => renderTakesListForShot(shotId));
}

/** Render a single shot's details in the main content area */
function renderShotDetailsInMain(shotId) {
    const shot = currentShots.find(s => s.id === shotId);
    const container = document.getElementById('shotsContainer');
    if (!container) return;

    if (!shot) {
        container.innerHTML = '<p class="empty-message">Shot not found.</p>';
        return;
    }

    // Render an inline editable form on the right side. Sequence, shot number
    // and description are locked (read-only); other fields are editable.
    container.innerHTML = '';
    const form = document.createElement('form');
    form.className = 'inline-shot-form';

    form.innerHTML = `
        <div class="form-group">
            <label>Type</label>
            <select id="inlineTypeSelect">
                <option value="shot">Shot</option>
                <option value="lensgrid">Lensgrid</option>
            </select>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Sequence</label>
                <input type="text" id="inlineSequenceInput" value="${shot.sequence}" readonly>
            </div>
            <div class="form-group">
                <label>Shot Number</label>
                <input type="number" id="inlineShotNumberInput" value="${shot.shot_number}" readonly>
            </div>
        </div>
        <div class="form-group">
            <label>Description</label>
            <textarea id="inlineDescriptionInput" rows="2" readonly>${shot.description || ''}</textarea>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Camera</label>
                <select id="inlineCameraSelect"></select>
            </div>
            <div class="form-group">
                <label>Lens</label>
                <select id="inlineLensSelect"></select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Focal Length (mm)</label>
                <input type="number" id="inlineFocalLengthInput" step="0.1" value="${shot.focal_length || ''}">
            </div>
            <div class="form-group">
                <label>T-Stop</label>
                <input type="number" id="inlineTStopInput" step="0.1" value="${shot.t_stop || ''}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Camera Height (m)</label>
                <input type="number" id="inlineCameraHeightInput" step="0.1" value="${shot.camera_height || ''}">
            </div>
            <div class="form-group">
                <label>Distance to Subject (m)</label>
                <input type="number" id="inlineDistanceInput" step="0.1" value="${shot.distance_to_subject || ''}">
            </div>
        </div>
        <div class="form-row">
            <div class="form-group checkbox">
                <label><input type="checkbox" id="inlineChromeballCheck" ${shot.chromeball_recorded ? 'checked' : ''}> Chromeball Recorded</label>
            </div>
            <div class="form-group checkbox">
                <label><input type="checkbox" id="inlineGreyballCheck" ${shot.greyball_recorded ? 'checked' : ''}> Greyball Recorded</label>
            </div>
        </div>
        <div class="form-group">
            <label>Notes</label>
            <textarea id="inlineNotesInput" rows="2">${shot.notes || ''}</textarea>
        </div>
        <div class="modal-actions" style="border-top: none; padding-top: 0; margin-top: 0.5rem;">
            <button id="inlineShowAllBtn" type="button" class="btn btn-secondary">Show takes</button>
            <button id="inlineSaveBtn" type="submit" class="btn btn-primary">Save</button>
        </div>
    `;

    container.appendChild(form);

    // Populate selects
    populateCameraSelect('inlineCameraSelect', shot.camera_model);
    populateLensSelect('inlineLensSelect', shot.lens_model);

    // Wire lens -> focal length logic for inline fields
    const inlineLens = document.getElementById('inlineLensSelect');
    if (inlineLens) inlineLens.addEventListener('change', () => updateFocalLengthField(false, 'inlineLensSelect', 'inlineFocalLengthInput'));

    // Type select -> show/hide relevant fields
    const inlineType = document.getElementById('inlineTypeSelect');
    if (inlineType) {
        inlineType.value = shot.shot_type || 'shot';
        inlineType.addEventListener('change', () => setShotFormVisibility('inline', inlineType.value));
        setShotFormVisibility('inline', inlineType.value);
    }

    // Save handler for inline form
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            sequence: document.getElementById('inlineSequenceInput').value,
            shot_number: parseInt(document.getElementById('inlineShotNumberInput').value),
            description: document.getElementById('inlineDescriptionInput').value,
            shot_type: (document.getElementById('inlineTypeSelect') ? document.getElementById('inlineTypeSelect').value : (shot.shot_type || 'shot')),
            camera_model: (function() {
                const v = document.getElementById('inlineCameraSelect').value;
                const id = v ? parseInt(v) : null;
                return id ? (currentCameras.find(c => c.id === id)?.model_name ?? null) : null;
            })(),
            lens_model: (function() {
                const v = document.getElementById('inlineLensSelect').value;
                const id = v ? parseInt(v) : null;
                return id ? (currentLenses.find(l => l.id === id)?.model_name ?? null) : null;
            })(),
            focal_length: (function(){ const v = document.getElementById('inlineFocalLengthInput').value; return v ? parseFloat(v) : null; })(),
            t_stop: (function(){ const v = document.getElementById('inlineTStopInput').value; return v ? parseFloat(v) : null; })(),
            camera_height: (function(){ const v = document.getElementById('inlineCameraHeightInput').value; return v ? parseFloat(v) : null; })(),
            distance_to_subject: (function(){ const v = document.getElementById('inlineDistanceInput').value; return v ? parseFloat(v) : null; })(),
            chromeball_recorded: document.getElementById('inlineChromeballCheck').checked,
            greyball_recorded: document.getElementById('inlineGreyballCheck').checked,
            notes: document.getElementById('inlineNotesInput').value,
        };

        try {
            await apiCall(`/shots/${shot.id}`, 'PUT', data);
            // reload shots and re-render details
            await loadShots();
            // find updated shot id may have same id
            renderShotDetailsInMain(shot.id);
        } catch (err) {
            console.error('Failed to save shot inline:', err);
            alert('Failed to save shot');
        }
    });

    // Show all shots button restores the list view
    const showAll = document.getElementById('inlineShowAllBtn');
    if (showAll) showAll.addEventListener('click', () => renderTakesListForShot(shot.id));
}

async function handleCreateShot(e) {
    e.preventDefault();
    if (!currentProjectId) { alert('No project selected'); return; }

    try {
        const shotData = collectShotFormData('modal');
        await apiCall(`/projects/${currentProjectId}/shots/`, 'POST', shotData);
        toggleModal('shotModal', false);
        document.getElementById('shotForm').reset();
        await loadShots();
    } catch (error) {
        console.error('Error creating shot:', error);
        alert('Failed to create shot');
    }
}

async function openShotDetail(shotId) {
    editingShotId = shotId;
    try {
        const shot = await apiCall(`/shots/${shotId}`);

        document.getElementById('editSequenceInput').value = shot.sequence;
        document.getElementById('editShotNumberInput').value = shot.shot_number;
        document.getElementById('editDescriptionInput').value = shot.description || '';
    if (document.getElementById('editTypeSelect')) document.getElementById('editTypeSelect').value = shot.shot_type || 'shot';
        document.getElementById('editTStopInput').value = shot.t_stop || '';
        document.getElementById('editCameraHeightInput').value = shot.camera_height || '';
        document.getElementById('editDistanceInput').value = shot.distance_to_subject || '';
        document.getElementById('editFocalLengthInput').value = shot.focal_length || '';
        document.getElementById('editChromeballCheck').checked = shot.chromeball_recorded || false;
        document.getElementById('editGreyballCheck').checked = shot.greyball_recorded || false;
        document.getElementById('editNotesInput').value = shot.notes || '';

            // adjust visible fields based on type
            setShotFormVisibility('edit', shot.shot_type || 'shot');

        populateCameraSelect('editCameraSelect', shot.camera_model);
        populateLensSelect('editLensSelect', shot.lens_model);

        document.getElementById('shotDetailTitle').textContent = `Shot ${shot.sequence}-${shot.shot_number}`;
        toggleModal('shotDetailModal', true);
    } catch (error) {
        console.error('Error loading shot:', error);
        alert('Failed to load shot');
    }
}

async function handleSaveShot(e) {
    e.preventDefault();
    if (!editingShotId) return;

    try {
        const shotData = collectShotFormData('edit');
        await apiCall(`/shots/${editingShotId}`, 'PUT', shotData);
        toggleModal('shotDetailModal', false);
        editingShotId = null;
        await loadShots();
    } catch (error) {
        console.error('Error updating shot:', error);
        alert('Failed to update shot');
    }
}

async function handleDeleteShot() {
    if (!editingShotId) return;
    if (!confirm('Are you sure you want to delete this shot?')) return;

    try {
        await apiCall(`/shots/${editingShotId}`, 'DELETE');
        toggleModal('shotDetailModal', false);
        editingShotId = null;
        await loadShots();
    } catch (error) {
        console.error('Error deleting shot:', error);
        alert('Failed to delete shot');
    }
}

function updateStats() {
    const totalEl = document.getElementById('totalShots');
    if (totalEl) totalEl.textContent = currentShots.length;
    const pendingEl = document.getElementById('pendingShots');
    if (pendingEl) pendingEl.textContent = currentShots.length;
    const completedEl = document.getElementById('completedShots');
    if (completedEl) completedEl.textContent = '0';
}

// ---------------------------------------------------------------------------
// Cameras
// ---------------------------------------------------------------------------

async function loadCameras() {
    if (!currentProjectId) return;
    try {
        currentCameras = await apiCall(`/projects/${currentProjectId}/cameras/`);
        renderCameras();
    } catch (error) {
        console.error('Error loading cameras:', error);
    }
}

function renderCameras() {
    const container = document.getElementById('camerasList');
    container.innerHTML = '';

    if (currentCameras.length === 0) {
        container.innerHTML = '<p class="empty-message">No cameras added yet.</p>';
        return;
    }

    currentCameras.forEach(camera => {
        const div = document.createElement('div');
        div.className = 'equipment-item';
        div.innerHTML = `
            <div class="equipment-info">
                <h4>${camera.model_name}</h4>
                ${camera.description ? `<p>${camera.description}</p>` : ''}
            </div>
            <button class="btn btn-sm btn-danger" data-camera-id="${camera.id}">Delete</button>
        `;
        div.querySelector('button').addEventListener('click', () => deleteCamera(camera.id));
        container.appendChild(div);
    });
}

async function handleCreateCamera(e) {
    e.preventDefault();
    const modelName = document.getElementById('cameraModelInput').value.trim();
    const description = document.getElementById('cameraDescInput').value;

    if (!modelName) { alert('Camera model name is required'); return; }

    try {
        await apiCall(`/projects/${currentProjectId}/cameras/`, 'POST', { model_name: modelName, description });
        toggleModal('cameraModal', false);
        document.getElementById('cameraForm').reset();
        await loadCameras();
        populateCameraSelect('modalCameraSelect');
    } catch (error) {
        console.error('Error creating camera:', error);
        alert('Failed to create camera');
    }
}

async function deleteCamera(cameraId) {
    if (!confirm('Delete this camera?')) return;
    try {
        await apiCall(`/cameras/${cameraId}`, 'DELETE');
        await loadCameras();
        populateCameraSelect('modalCameraSelect');
    } catch (error) {
        console.error('Error deleting camera:', error);
        alert('Failed to delete camera');
    }
}

// ---------------------------------------------------------------------------
// Lenses
// ---------------------------------------------------------------------------

async function loadLenses() {
    if (!currentProjectId) return;
    try {
        currentLenses = await apiCall(`/projects/${currentProjectId}/lenses/`);
        renderLenses();
    } catch (error) {
        console.error('Error loading lenses:', error);
    }
}

function renderLenses() {
    const container = document.getElementById('lensesList');
    container.innerHTML = '';

    if (currentLenses.length === 0) {
        container.innerHTML = '<p class="empty-message">No lenses added yet.</p>';
        return;
    }

    currentLenses.forEach(lens => {
        const div = document.createElement('div');
        div.className = 'equipment-item';

        let focalInfo = '';
        if (lens.lens_type === 'prime') focalInfo = `${lens.focal_length}mm`;
        else if (lens.lens_type === 'zoom') focalInfo = `${lens.focal_length_min}-${lens.focal_length_max}mm`;

        div.innerHTML = `
            <div class="equipment-info">
                <h4>${lens.model_name}</h4>
                <p>${lens.lens_type.toUpperCase()} ${focalInfo}</p>
                ${lens.description ? `<p>${lens.description}</p>` : ''}
            </div>
            <button class="btn btn-sm btn-danger" data-lens-id="${lens.id}">Delete</button>
        `;
        div.querySelector('button').addEventListener('click', () => deleteLens(lens.id));
        container.appendChild(div);
    });
}

async function handleCreateLens(e) {
    e.preventDefault();
    const modelName = document.getElementById('lensModelInput').value.trim();
    const lensType = document.querySelector('input[name="lensType"]:checked').value;
    const description = document.getElementById('lensDescInput').value;

    if (!modelName) { alert('Lens model name is required'); return; }

    const lensData = { model_name: modelName, lens_type: lensType, description };

    if (lensType === 'prime') {
        const focalLength = document.getElementById('primeFocalLengthInput').value;
        if (!focalLength) { alert('Focal length is required for prime lenses'); return; }
        lensData.focal_length = parseFloat(focalLength);
    } else if (lensType === 'zoom') {
        const minFocal = document.getElementById('minFocalLengthInput').value;
        const maxFocal = document.getElementById('maxFocalLengthInput').value;
        if (!minFocal || !maxFocal) { alert('Min and max focal lengths are required for zoom lenses'); return; }
        lensData.focal_length_min = parseFloat(minFocal);
        lensData.focal_length_max = parseFloat(maxFocal);
    }

    try {
        await apiCall(`/projects/${currentProjectId}/lenses/`, 'POST', lensData);
        toggleModal('lensModal', false);
        document.getElementById('lensForm').reset();
        await loadLenses();
        populateLensSelect('modalLensSelect');
    } catch (error) {
        console.error('Error creating lens:', error);
        alert('Failed to create lens');
    }
}

async function deleteLens(lensId) {
    if (!confirm('Delete this lens?')) return;
    try {
        await apiCall(`/lenses/${lensId}`, 'DELETE');
        await loadLenses();
        populateLensSelect('modalLensSelect');
    } catch (error) {
        console.error('Error deleting lens:', error);
        alert('Failed to delete lens');
    }
}

// ---------------------------------------------------------------------------
// Smart Focal Length
// ---------------------------------------------------------------------------

function updateFocalLengthField(isEditForm = false, lensSelectId = null, focalFieldId = null) {
    // Allow callers to pass custom element IDs for inline editors.
    const lensSelect = document.getElementById(lensSelectId || (isEditForm ? 'editLensSelect' : 'modalLensSelect'));
    const focalField = document.getElementById(focalFieldId || (isEditForm ? 'editFocalLengthInput' : 'modalFocalLengthInput'));
    if (!lensSelect || !focalField) return;

    const selectedLensId = parseInt(lensSelect.value);
    if (!selectedLensId) {
        focalField.readOnly = false;
        focalField.removeAttribute('min');
        focalField.removeAttribute('max');
        focalField.placeholder = '';
        return;
    }

    const lens = currentLenses.find(l => l.id === selectedLensId);
    if (!lens) return;

    if (lens.lens_type === 'prime') {
        focalField.value = lens.focal_length;
        focalField.readOnly = true;
    } else if (lens.lens_type === 'zoom') {
        focalField.readOnly = false;
        focalField.setAttribute('min', lens.focal_length_min);
        focalField.setAttribute('max', lens.focal_length_max);
        focalField.placeholder = `${lens.focal_length_min}-${lens.focal_length_max}mm`;
    }
}

// ---------------------------------------------------------------------------
// Tab Navigation & Lens Type Toggle
// ---------------------------------------------------------------------------

function setupTabNavigation() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.querySelector(`.tab-content[data-tab="${tabName}"]`).classList.add('active');
        });
    });
}

function setupLensTypeToggle() {
    const primeGroup = document.getElementById('primeFocalLengthGroup');
    const zoomGroup = document.getElementById('zoomFocalLengthGroup');

    document.querySelectorAll('input[name="lensType"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const isPrime = radio.value === 'prime';
            primeGroup.style.display = isPrime ? 'block' : 'none';
            zoomGroup.style.display = isPrime ? 'none' : 'grid';
        });
    });
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

function handleSearch(e) {
    const term = e.target.value.toLowerCase();
    const filtered = currentShots.filter(shot =>
        shot.sequence.toLowerCase().includes(term) ||
        shot.shot_number.toString().includes(term) ||
        (shot.description && shot.description.toLowerCase().includes(term))
    );

    const container = document.getElementById('shotsContainer');
    if (filtered.length === 0) {
        container.innerHTML = '<p class="empty-message">No shots match your search.</p>';
    } else {
        renderShotList(container, filtered);
    }
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    setupTabNavigation();
    setupLensTypeToggle();

    // Modal close & cancel buttons
    document.querySelectorAll('.modal-close, .btn-secondary[data-modal]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modalId = e.target.getAttribute('data-modal');
            if (modalId) toggleModal(modalId, false);
        });
    });

    // Form submissions
    document.getElementById('projectForm').addEventListener('submit', handleCreateProject);
    document.getElementById('shotForm').addEventListener('submit', handleCreateShot);
    document.getElementById('shotEditForm').addEventListener('submit', handleSaveShot);
    document.getElementById('cameraForm').addEventListener('submit', handleCreateCamera);
    document.getElementById('lensForm').addEventListener('submit', handleCreateLens);

    // Buttons
    const addShotBtn = document.getElementById('addShotBtn');
    if (addShotBtn) addShotBtn.addEventListener('click', () => toggleModal('shotModal', true));
    document.getElementById('addCameraBtn').addEventListener('click', () => toggleModal('cameraModal', true));
    document.getElementById('addLensBtn').addEventListener('click', () => toggleModal('lensModal', true));
    document.getElementById('deleteShotBtn').addEventListener('click', handleDeleteShot);
    document.getElementById('backBtn').addEventListener('click', backToProjects);

    // Lens select change → smart focal length
    const modalLens = document.getElementById('modalLensSelect');
    if (modalLens) modalLens.addEventListener('change', () => updateFocalLengthField(false, 'modalLensSelect', 'modalFocalLengthInput'));
    const editLens = document.getElementById('editLensSelect');
    if (editLens) editLens.addEventListener('change', () => updateFocalLengthField(true, 'editLensSelect', 'editFocalLengthInput'));

    // Shot Type selects -> show/hide relevant fields
    const modalType = document.getElementById('modalTypeSelect');
    if (modalType) {
        modalType.addEventListener('change', () => setShotFormVisibility('modal', modalType.value));
        setShotFormVisibility('modal', modalType.value);
    }
    const editType = document.getElementById('editTypeSelect');
    if (editType) {
        editType.addEventListener('change', () => setShotFormVisibility('edit', editType.value));
        // don't override when modal not open; still initialize for consistent DOM
        setShotFormVisibility('edit', editType.value);
    }

    // Search
    document.getElementById('searchInput').addEventListener('input', handleSearch);

    // Restore last project or show project list
    const lastProjectId = getLastProjectId();
    if (lastProjectId) {
        openProject(parseInt(lastProjectId));
    } else {
        loadProjects();
    }
});
