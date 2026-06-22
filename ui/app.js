/**
 * Complieaze - Evidence File Manager SPA Engine
 * Fully integrated with FastAPI SharePoint RCM Excel Workspace.
 */

// Inject dynamic CSS shimmer and premium spreadsheet styles
const styleBlock = document.createElement('style');
styleBlock.textContent = `
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: .4; }
  }
  .animate-pulse {
    animation: pulse 1.6s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
  .hidden {
    display: none !important;
  }
  
  /* Spreadsheet Grid Styling */
  .rcm-table-container {
    max-height: calc(100vh - 250px);
    overflow-y: auto;
    overflow-x: auto;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    background: #ffffff;
    box-shadow: var(--shadow-sm);
    margin-bottom: 20px;
    position: relative;
    /* Zoom the whole grid out for a less-crowded, Excel-like view. */
    zoom: 0.8;
  }
  .rcm-table-container table {
    width: max-content;
    min-width: 100%;
    border-collapse: collapse;
    font-size: 0.78rem;
  }
  .rcm-table-container th {
    position: sticky;
    top: 0;
    background: #f8fafc;
    z-index: 10;
    border-bottom: 2px solid var(--border-color);
    color: var(--text-muted);
    font-weight: 700;
    text-transform: uppercase;
    font-size: 0.66rem;
    letter-spacing: 0.02em;
    padding: 7px 10px;
    text-align: left;
    white-space: nowrap;
  }
  .rcm-table-container td {
    padding: 7px 10px;
    border-bottom: 1px solid var(--border-light);
    color: var(--text-main);
    vertical-align: top;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 260px;
  }
  .rcm-table-container tr:hover {
    background-color: #f8fafc;
  }
  .rcm-table-container th.wide-column,
  .rcm-table-container td.wide-column {
    min-width: 300px;
    max-width: 430px;
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
  }
  .rcm-row-highlight {
    font-weight: 700;
    color: var(--primary-color);
    background: #f0fdfa;
    width: 60px;
    min-width: 60px;
    text-align: center;
    position: sticky;
    left: 0;
    z-index: 5;
    border-right: 1px solid var(--border-color);
  }
  .evidence-cell {
    width: 280px;
    min-width: 280px;
    white-space: normal;
    overflow: visible;
    position: sticky;
    right: 0;
    z-index: 6;
    box-shadow: -4px 0 8px -4px rgba(0,0,0,0.15);
    border-left: 2px solid var(--border-color) !important;
  }
  th.evidence-cell {
    background: #f8fafc !important;
    z-index: 12 !important;
  }
  td.evidence-cell {
    background: #ffffff !important;
  }
  tr:hover td.evidence-cell {
    background: #f8fafc !important;
  }
  /* AI validation result columns — frozen on the right next to Evidence.
     Their right offsets are set inline at render time so they collapse
     correctly when the columns are not yet present. */
  .ai-status-cell {
    width: 150px;
    min-width: 150px;
    white-space: normal;
    position: sticky;
    z-index: 6;
    border-left: 1px solid var(--border-light);
  }
  .ai-remarks-cell {
    width: 260px;
    min-width: 260px;
    white-space: normal;
    position: sticky;
    z-index: 6;
    border-left: 1px solid var(--border-light);
  }
  th.ai-status-cell,
  th.ai-remarks-cell {
    background: #f8fafc !important;
    z-index: 12 !important;
  }
  td.ai-status-cell,
  td.ai-remarks-cell {
    background: #ffffff !important;
  }
  tr:hover td.ai-status-cell,
  tr:hover td.ai-remarks-cell {
    background: #f8fafc !important;
  }
  .evidence-tip-banner {
    background-color: #e6f7f4;
    border: 1px solid var(--primary-border);
    border-radius: var(--radius-md);
    color: var(--primary-color);
    padding: 6px 14px;
    font-size: 0.7rem;
    font-weight: 500;
    margin-top: 10px;
    line-height: 1.35;
  }
  .in-cell-btn {
    padding: 6px 12px;
    font-size: 0.74rem;
    font-weight: 600;
    border-radius: 4px;
    cursor: pointer;
    border: 1px solid transparent;
    transition: var(--transition-fast);
  }
  .btn-upload-cell {
    background-color: var(--primary-color);
    color: #ffffff;
  }
  .btn-upload-cell:hover {
    background-color: var(--primary-hover);
  }
  .btn-cell-secondary {
    background-color: #ffffff;
    border-color: var(--border-color);
    color: var(--text-main);
    padding: 4px 8px;
    font-size: 0.72rem;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
  .btn-cell-secondary:hover {
    background-color: var(--border-light);
  }
  .btn-cell-danger {
    background-color: #ffffff;
    border-color: var(--status-notstarted);
    color: var(--status-notstarted);
    padding: 4px 8px;
    font-size: 0.72rem;
  }
  .btn-cell-danger:hover {
    background-color: var(--status-notstarted-bg);
  }
  
  /* Validator View styles */
  .validator-brand-header {
    background-color: #0f172a;
    color: #ffffff;
    padding: 16px 28px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-radius: var(--radius-md) var(--radius-md) 0 0;
    font-family: 'Inter', sans-serif;
  }
  .val-brand-left {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .val-logo-box {
    background-color: var(--primary-color);
    color: #ffffff;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
  }
  .val-brand-title {
    font-weight: 700;
    font-size: 1.1rem;
    letter-spacing: -0.01em;
  }
  .val-pill {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    padding: 2px 10px;
    font-size: 0.72rem;
    font-weight: 500;
    color: rgba(255, 255, 255, 0.85);
  }
  .val-user-right {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .val-user-info {
    text-align: right;
  }
  .val-username {
    font-weight: 600;
    font-size: 0.82rem;
    color: #ffffff;
  }
  .val-userrole {
    font-size: 0.7rem;
    color: #60a5fa;
  }
  .val-avatar {
    background-color: #2563eb;
    color: #ffffff;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.85rem;
  }
  .val-logout-btn {
    background: none;
    border: none;
    color: rgba(255, 255, 255, 0.6);
    font-size: 1.1rem;
    cursor: pointer;
    padding: 4px;
    transition: var(--transition-fast);
  }
  .val-logout-btn:hover {
    color: #ffffff;
  }
  
  .validator-control-center {
    background-color: #ffffff;
    border: 1px solid var(--border-color);
    border-top: none;
    padding: 28px;
    border-radius: 0 0 var(--radius-md) var(--radius-md);
    box-shadow: var(--shadow-sm);
  }
  .val-hero-card {
    background: #f8fafc;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    padding: 24px;
    margin-bottom: 24px;
  }
  .val-hero-title {
    font-size: 1.4rem;
    font-weight: 700;
    color: #1e2937;
    margin-bottom: 6px;
  }
  .val-hero-subtitle {
    font-size: 0.85rem;
    color: var(--text-muted);
    line-height: 1.5;
  }
  
  .val-tabs-row {
    display: flex;
    border-bottom: 1px solid var(--border-color);
    margin-bottom: 24px;
    gap: 24px;
  }
  .val-tab {
    padding: 10px 4px;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-muted);
    background: none;
    border: none;
    cursor: pointer;
    position: relative;
  }
  .val-tab.active {
    color: #2563eb;
  }
  .val-tab.active::after {
    content: '';
    position: absolute;
    bottom: -1px;
    left: 0;
    width: 100%;
    height: 2px;
    background-color: #2563eb;
  }
  
  .val-table-header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }
  .val-table-title {
    font-size: 1rem;
    font-weight: 700;
    color: #1e2937;
  }
  .val-search-input {
    background: #f1f5f9;
    border: 1px solid var(--border-color);
    border-radius: 6px;
    padding: 8px 14px;
    font-size: 0.82rem;
    color: var(--text-main);
    width: 240px;
    outline: none;
  }
  
  .val-report-link {
    color: #2563eb;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    font-size: 0.82rem;
  }
  .val-report-link:hover {
    text-decoration: underline;
  }
  
  /* High-fidelity Figma Table Styles */
  .val-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 16px;
    font-family: 'Inter', sans-serif;
  }
  .val-table th {
    color: #2563eb !important; /* Figma corporate blue headers */
    font-weight: 600;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 14px 16px;
    border-bottom: 2px solid #e2e8f0;
    text-align: left;
    background: #ffffff !important;
  }
  .val-table td {
    padding: 16px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 0.85rem;
    color: #334155;
  }
  .val-table tr:hover {
    background-color: #f8fafc;
  }
  .val-badge {
    display: inline-flex;
    align-items: center;
    border-radius: 9999px;
    padding: 4px 10px;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .val-badge-completed {
    background-color: #d1fae5;
    color: #065f46;
  }
  .val-badge-inprogress {
    background-color: #fef3c7;
    color: #92400e;
  }
`;
document.head.appendChild(styleBlock);

// ----------------------------------------------------
// 1. Centralized Application State
// ----------------------------------------------------
const state = {
  activeView: 'dashboard', // 'dashboard', 'rcms', 'rcm-viewer', 'details', 'admin'
  selectedAuditId: '',
  selectedControlId: '', // Represents RCM name in the new workflow
  selectedFileId: '',
  currentUserEmail: 'rajan@company.com',

  // Inline Row context
  activeUploadRow: null,
  activeReplaceFileId: null,
  selectedControlStatus: '',

  // Dynamic Lists
  audits: [],
  rcms: [],
  sheetRows: [],
  sheetHeaders: [],
  validationResults: {},     // row_number -> validation result object
  validationSummary: null,   // aggregate counts from last run
  validatedAt: null,         // ISO timestamp of last run
  aiConfigured: true,        // whether backend AI provider is configured
  validationRunning: false,  // spinner state while a run is in flight
  activityLogs: [],
  officers: [],
  adminMetrics: {},

  // Queues
  filesToUpload: [],
  modalType: '',
  rcmsSortAsc: true
};

// ----------------------------------------------------
// 2. Global Event Listeners & Bootstrapping
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  initDOM();
  await refreshUserSelector();
  navigateTo('dashboard');
});

function initDOM() {
  // Tabs Bar navigators
  document.querySelectorAll('.tab-item').forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');
      const tabName = e.target.getAttribute('data-tab');
      if (tabName === 'my-files') {
        navigateTo('dashboard');
      } else {
        showToast(`Tab "${e.target.textContent}" selected.`);
      }
    });
  });

  // Sidebar creation trigger button
  document.getElementById('sidebar-new-audit-btn').addEventListener('click', () => {
    openCreateModal('audit');
  });

  // Sidebar Admin trigger button
  document.getElementById('sidebar-admin-btn').addEventListener('click', () => {
    navigateTo('admin');
  });

  // Modal close listeners
  document.getElementById('close-upload-modal').addEventListener('click', closeUploadModal);
  document.getElementById('btn-cancel-upload').addEventListener('click', closeUploadModal);
  document.getElementById('close-create-modal').addEventListener('click', closeCreateModal);
  document.getElementById('btn-cancel-create').addEventListener('click', closeCreateModal);

  // Submit modal form
  document.getElementById('btn-submit-create').addEventListener('click', submitCreateItem);

  // Drag & Drop HTML5 Zone
  const fileInput = document.getElementById('file-input');
  const zone = document.getElementById('drag-drop-zone');

  zone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileSelection);

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('dragover');
  });
  zone.addEventListener('dragleave', () => {
    zone.classList.remove('dragover');
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleDroppedFiles(e.dataTransfer.files);
    }
  });

  // Upload trigger
  document.getElementById('btn-submit-upload').addEventListener('click', performAxiosUploads);

  // Active User switcher hook
  const userSelector = document.getElementById('header-user-selector');
  if (userSelector) {
    userSelector.value = state.currentUserEmail;
    userSelector.addEventListener('change', (e) => {
      state.currentUserEmail = e.target.value;
      showToast(`Switched active user to ${state.currentUserEmail}`);
      navigateTo('dashboard');
    });
  }

  // Add User header button listener
  const addUserBtn = document.getElementById('header-add-user-btn');
  if (addUserBtn) {
    addUserBtn.addEventListener('click', openUserModal);
  }

  // Add User modal close buttons
  const closeUserBtn = document.getElementById('close-user-modal');
  if (closeUserBtn) closeUserBtn.addEventListener('click', closeUserModal);
  
  const cancelUserBtn = document.getElementById('btn-cancel-user');
  if (cancelUserBtn) cancelUserBtn.addEventListener('click', closeUserModal);

  // Add User modal submit button
  const submitUserBtn = document.getElementById('btn-submit-user');
  if (submitUserBtn) submitUserBtn.addEventListener('click', submitCreateUser);

  // Map RCM LOB Modal close/cancel triggers
  const closeMapRcmBtn = document.getElementById('close-map-rcm-modal');
  if (closeMapRcmBtn) closeMapRcmBtn.addEventListener('click', closeMapRcmLobModal);

  const cancelMapRcmBtn = document.getElementById('btn-cancel-map-rcm');
  if (cancelMapRcmBtn) cancelMapRcmBtn.addEventListener('click', closeMapRcmLobModal);

  const submitMapRcmBtn = document.getElementById('btn-submit-map-rcm');
  if (submitMapRcmBtn) submitMapRcmBtn.addEventListener('click', submitMapRcmLob);

  const lobSelect = document.getElementById('lob-select');
  if (lobSelect) {
    lobSelect.addEventListener('change', populateRcmTemplates);
  }

  // Upload Custom RCM Modal close/cancel triggers
  const closeUploadCustomRcmBtn = document.getElementById('close-upload-custom-rcm-modal');
  if (closeUploadCustomRcmBtn) closeUploadCustomRcmBtn.addEventListener('click', closeUploadCustomRcmModal);

  const cancelUploadCustomRcmBtn = document.getElementById('btn-cancel-upload-custom-rcm');
  if (cancelUploadCustomRcmBtn) cancelUploadCustomRcmBtn.addEventListener('click', closeUploadCustomRcmModal);

  const submitUploadCustomRcmBtn = document.getElementById('btn-submit-upload-custom-rcm');
  if (submitUploadCustomRcmBtn) submitUploadCustomRcmBtn.addEventListener('click', submitUploadCustomRcm);
}

// ----------------------------------------------------
// 3. Navigation & API Traversal Orchestrator
// ----------------------------------------------------
async function navigateTo(view, params = {}) {
  state.activeView = view;
  if (params.auditId !== undefined) state.selectedAuditId = params.auditId;
  if (params.controlId !== undefined) state.selectedControlId = params.controlId;
  if (params.fileId !== undefined) state.selectedFileId = params.fileId;

  renderSidebar();

  const container = document.getElementById('view-container');
  
  // Hide Browse Context header and sub-navigation tabs on full-panel validator view to strictly match Figma layout
  const contextHeader = document.querySelector('.context-header');
  const navTabsBar = document.querySelector('.nav-tabs-bar');
  if (view === 'validator') {
    if (contextHeader) contextHeader.classList.add('hidden');
    if (navTabsBar) navTabsBar.classList.add('hidden');
  } else {
    if (contextHeader) contextHeader.classList.remove('hidden');
    if (navTabsBar) navTabsBar.classList.remove('hidden');
  }
  
  try {
    if (view === 'dashboard') {
      showSkeleton('cards');
      const res = await axios.get(`/audits?user_email=${state.currentUserEmail}`);
      state.audits = res.data;
      renderDashboard(container);
    } 
    else if (view === 'rcms') {
      showSkeleton('table');
      // Fetches 3 mapped Excel RCMs inside the selected audit on SharePoint
      const res = await axios.get(`/audit/${state.selectedAuditId}/rcms?user_email=${state.currentUserEmail}`);
      state.rcms = res.data;
      renderRcmList(container);
    } 
    else if (view === 'rcm-viewer') {
      showSkeleton('table');
      // Downloads and parses selected RCM sheet rows in real-time
      const res = await axios.get(`/rcm/${state.selectedControlId}/sheet?audit_id=${state.selectedAuditId}&user_email=${state.currentUserEmail}`);
      state.sheetRows = res.data.rows;
      state.sheetHeaders = res.data.headers || [];
      state.selectedControlStatus = res.data.status || 'Not Started';
      renderExcelTableViewer(container);
    }
    else if (view === 'admin') {
      showSkeleton('table');
      const [metricsRes, officersRes, logsRes] = await Promise.all([
        axios.get('/admin/metrics'),
        axios.get('/admin/officers'),
        axios.get('/admin/activity-logs')
      ]);
      state.adminMetrics = metricsRes.data;
      state.officers = officersRes.data;
      state.activityLogs = logsRes.data;
      renderAdminDashboard(container);
    }
    else if (view === 'validator') {
      showSkeleton('table');
      // Load the RCM rows and any previously saved validation results together.
      const [sheetRes, valRes] = await Promise.all([
        axios.get(`/rcm/${state.selectedControlId}/sheet?audit_id=${state.selectedAuditId}&user_email=${state.currentUserEmail}`),
        axios.get(`/rcm/${state.selectedControlId}/validation-results?audit_id=${state.selectedAuditId}&user_email=${state.currentUserEmail}`)
      ]);
      state.sheetRows = sheetRes.data.rows;
      state.sheetHeaders = sheetRes.data.headers || [];
      applyValidationPayload(valRes.data);
      renderValidatorDashboard(container);
    }
  } catch (error) {
    console.error("API loading failed. Loading offline fallback.", error);
    showToast("Server Connection Warning: Operating in fallback cache mode.");
    
    // Offline rendering
    if (view === 'dashboard') renderDashboard(container);
    else if (view === 'rcms') renderRcmList(container);
    else if (view === 'rcm-viewer') {
      const currentRcm = state.rcms.find(r => r.rcm_id === state.selectedControlId);
      if (currentRcm) {
        state.selectedControlStatus = currentRcm.status;
      }
      renderExcelTableViewer(container);
    }
    else if (view === 'admin') renderAdminDashboard(container);
    else if (view === 'validator') {
      // Keep whatever sheetRows we already have; render with no AI results.
      applyValidationPayload({ summary: null, results: [], validated_at: null, ai_configured: state.aiConfigured });
      renderValidatorDashboard(container);
    }
  }
}

function renderSidebar() {
  const list = document.getElementById('sidebar-audit-list');
  list.innerHTML = '';

  state.audits.forEach(audit => {
    const li = document.createElement('li');
    li.className = `audit-item ${state.selectedAuditId === audit.audit_name && state.activeView !== 'admin' && state.activeView !== 'dashboard' ? 'active' : ''}`;
    li.textContent = audit.audit_name;
    li.addEventListener('click', () => {
      navigateTo('rcms', { auditId: audit.audit_name });
    });
    list.appendChild(li);
  });
}

// ----------------------------------------------------
// 4. Skeleton Loading Screens
// ----------------------------------------------------
function showSkeleton(type) {
  const container = document.getElementById('view-container');
  container.innerHTML = '';
  
  if (type === 'cards') {
    container.innerHTML = `
      <div class="view-header animate-pulse">
        <div style="width: 320px; height: 32px; background: #e5e7eb; border-radius: 6px; margin-bottom: 8px;"></div>
        <div style="width: 540px; height: 16px; background: #f3f4f6; border-radius: 4px;"></div>
      </div>
      <div class="audit-cards-grid">
        ${[1, 2, 3, 4].map(() => `
          <div class="audit-card" style="background: #ffffff; border: 1px solid #e5e7eb; pointer-events: none;">
            <div style="width: 75%; height: 20px; background: #e5e7eb; border-radius: 4px; margin-bottom: 24px;" class="animate-pulse"></div>
            <div style="width: 90%; height: 14px; background: #f3f4f6; border-radius: 4px; margin-bottom: 8px;" class="animate-pulse"></div>
            <div style="width: 50%; height: 12px; background: #f9fafb; border-radius: 4px;" class="animate-pulse"></div>
          </div>
        `).join('')}
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="view-header animate-pulse" style="margin-bottom: 30px;">
        <div style="width: 280px; height: 28px; background: #e5e7eb; border-radius: 6px; margin-bottom: 8px;"></div>
        <div style="width: 140px; height: 14px; background: #f3f4f6; border-radius: 4px;"></div>
      </div>
      <div class="table-container animate-pulse">
        <div style="height: 48px; background: #f3f4f6; border-bottom: 2px solid #e5e7eb; margin-bottom: 12px; border-radius: var(--radius-sm);"></div>
        ${[1, 2, 3, 4].map(() => `
          <div style="height: 52px; background: #ffffff; border-bottom: 1px solid #f3f4f6; margin-bottom: 6px; display: flex; align-items: center; padding: 0 16px; border-radius: 4px;">
            <div style="width: 45%; height: 16px; background: #f3f4f6; border-radius: 4px; margin-right: 20px;"></div>
            <div style="width: 15%; height: 16px; background: #f3f4f6; border-radius: 4px; margin-right: 20px;"></div>
            <div style="width: 25%; height: 16px; background: #f3f4f6; border-radius: 4px; margin-right: 20px;"></div>
            <div style="width: 15%; height: 16px; background: #e5e7eb; border-radius: 4px;"></div>
          </div>
        `).join('')}
      </div>
    `;
  }
}

// ----------------------------------------------------
// 5. View Render Modules
// ----------------------------------------------------

// VIEW 1: Dashboard deck (Screen 1)
function renderDashboard(container) {
  container.innerHTML = '';
  
  const header = document.createElement('div');
  header.className = 'view-header';
  header.innerHTML = `
    <div class="view-title-container">
      <h2 class="view-title">Evidence File Manager</h2>
      <p class="view-subtitle">Manage evidence files for your audits — provision folders, upload, and resolve URLs live on SharePoint.</p>
    </div>
    <button id="dashboard-new-audit-btn" class="btn btn-primary">
      <span class="icon-plus">+</span> New Audit Session
    </button>
  `;
  container.appendChild(header);

  header.querySelector('#dashboard-new-audit-btn').addEventListener('click', () => {
    openCreateModal('audit');
  });

  const grid = document.createElement('div');
  grid.className = 'audit-cards-grid';

  if (state.audits.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; padding: 40px; text-align: center; color: var(--text-muted)">No active audit sessions configuration. Click "+ New Audit Session" to start.</div>`;
  } else {
    state.audits.forEach(audit => {
      const card = document.createElement('div');
      card.className = `audit-card ${audit.theme}`;
      card.innerHTML = `
        <h4 class="audit-card-title">${audit.audit_name}</h4>
        <div class="audit-card-meta">
          <span class="audit-card-counts">${audit.controls_count !== undefined ? audit.controls_count : 0} RCMs • ${audit.files_count || 0} evidence files</span>
          <span class="audit-card-updated">Officer: ${audit.assigned_officer}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        navigateTo('rcms', { auditId: audit.audit_name });
      });
      grid.appendChild(card);
    });
  }
  container.appendChild(grid);

  // Statistics Summary bar
  const totalAudits = state.audits.length;
  const totalFiles = state.audits.reduce((acc, a) => acc + (a.files_count || 0), 0);
  const totalStorageGb = ((totalFiles * 15.1) / 1024).toFixed(2);

  const stats = document.createElement('div');
  stats.className = 'stats-summary-bar';
  stats.innerHTML = `
    <div class="stat-item">
      <span class="stat-label">Total Sessions</span>
      <span class="stat-value color-green">${totalAudits}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Total Files</span>
      <span class="stat-value color-teal">${totalFiles}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Storage Used</span>
      <span class="stat-value color-orange">${totalStorageGb} GB</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Active Officer</span>
      <span class="stat-value color-red" style="font-size: 0.95rem; font-weight:600; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; margin-top:10px;">${state.currentUserEmail}</span>
    </div>
  `;
  container.appendChild(stats);
}

// VIEW 2: Mapped RCM List View (Wireframe Screen 2)
function renderRcmList(container) {
  container.innerHTML = '';

  const breadcrumbs = document.createElement('div');
  breadcrumbs.className = 'breadcrumbs-bar';
  breadcrumbs.innerHTML = `
    <span class="breadcrumb-link" id="bc-my-files">My Files</span>
    <span class="breadcrumb-separator">/</span>
    <span class="breadcrumb-active">${state.selectedAuditId}</span>
  `;
  container.appendChild(breadcrumbs);

  breadcrumbs.querySelector('#bc-my-files').addEventListener('click', () => navigateTo('dashboard'));

  const actionHeader = document.createElement('div');
  actionHeader.className = 'view-header';
  actionHeader.innerHTML = `
    <div class="view-title-container">
      <h2 class="view-title">${state.selectedAuditId}</h2>
      <p class="view-subtitle">${state.rcms.length} RCMs mapped • ${state.rcms.reduce((acc, r) => acc + r.files_count, 0)} evidence files</p>
    </div>
    <div class="actions-right" style="display: flex; gap: 8px;">
      <button id="btn-new-rcm" class="btn btn-primary"><span class="icon-plus">+</span> Map RCM</button>
      <button id="btn-upload-custom-rcm" class="btn btn-primary" style="background-color: var(--status-inprogress); border: none;"><span class="icon-plus">+</span> Upload RCM</button>
      <button id="btn-sort-rcms" class="btn btn-secondary">Sort ▤</button>
    </div>
  `;
  container.appendChild(actionHeader);

  actionHeader.querySelector('#btn-new-rcm').addEventListener('click', () => {
    openMapRcmLobModal();
  });

  actionHeader.querySelector('#btn-upload-custom-rcm').addEventListener('click', () => {
    openUploadCustomRcmModal();
  });
  
  // Sort Controls Action
  actionHeader.querySelector('#btn-sort-rcms').addEventListener('click', () => {
    state.rcmsSortAsc = !state.rcmsSortAsc;
    state.rcms.sort((a, b) => {
      return state.rcmsSortAsc ? a.rcm_id.localeCompare(b.rcm_id) : b.rcm_id.localeCompare(a.rcm_id);
    });
    showToast(`Sorted RCMs ${state.rcmsSortAsc ? "ascending" : "descending"}`);
    renderRcmList(container);
  });

  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'table-container';

  let rowsHtml = '';
  state.rcms.forEach(rcm => {
    let badgeClass = 'badge-pending';
    if (rcm.status === 'Complete') badgeClass = 'badge-complete';
    if (rcm.status === 'In Progress') badgeClass = 'badge-in-progress';
    if (rcm.status === 'Not Started') badgeClass = 'badge-not-started';
    if (rcm.status === 'Submitted') badgeClass = 'badge-submitted';

    // Validation now runs automatically on upload, so the manual "Validate"
    // trigger is replaced with a "View Results" link to the validator view.
    const validateBtnHtml = `
      <button class="in-cell-btn btn-cell-secondary btn-validate-rcm"
              data-id="${rcm.rcm_id}">
        View Results
      </button>
    `;

    rowsHtml += `
      <tr>
        <td><a class="table-link rcm-link" data-id="${rcm.rcm_id}">📊 ${rcm.rcm_id}</a></td>
        <td>${rcm.controls_count}</td>
        <td>${rcm.files_count} files</td>
        <td>${rcm.last_modified}</td>
        <td><span class="badge ${badgeClass}">${rcm.status}</span></td>
        <td>${validateBtnHtml}</td>
      </tr>
    `;
  });

  tableWrapper.innerHTML = `
    <table class="custom-table">
      <thead>
        <tr>
          <th>RCM Name</th>
          <th>Controls</th>
          <th>Evidence Files</th>
          <th>Last Modified</th>
          <th>Status</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  // Clicking an RCM name routes directly to the Excel Viewer
  tableWrapper.querySelectorAll('.rcm-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const rcmId = e.target.getAttribute('data-id');
      navigateTo('rcm-viewer', { controlId: rcmId });
    });
  });

  // Clicking the Validate button routes to the figma validator view
  tableWrapper.querySelectorAll('.btn-validate-rcm').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation(); // Avoid triggering any navigation
      const rcmId = e.currentTarget.getAttribute('data-id');
      navigateTo('validator', { controlId: rcmId });
    });
  });

  container.appendChild(tableWrapper);

  // Add the Tip Banner matching screenshot
  const tipBanner = document.createElement('div');
  tipBanner.className = 'evidence-tip-banner';
  tipBanner.innerHTML = `
    Tip: Click "+ Map RCM" to link an RCM to this audit. One audit can have multiple RCMs mapped to it. 
    Click any RCM name to view and manage its evidence files.
  `;
  container.appendChild(tipBanner);
}

// VIEW 3: Interactive RCM Excel Table Viewer (Wireframe Screen 3)
function renderExcelTableViewer(container) {
  container.innerHTML = '';

  const currentRcm = state.rcms.find(r => r.rcm_id === state.selectedControlId);
  const isSubmitted = (state.selectedControlStatus === 'Submitted') || (currentRcm ? currentRcm.status === 'Submitted' : false);

  const breadcrumbs = document.createElement('div');
  breadcrumbs.className = 'breadcrumbs-bar';
  breadcrumbs.innerHTML = `
    <span class="breadcrumb-link" id="bc-my-files">My Files</span>
    <span class="breadcrumb-separator">/</span>
    <span class="breadcrumb-link" id="bc-audit">${state.selectedAuditId}</span>
    <span class="breadcrumb-separator">/</span>
    <span class="breadcrumb-active">${state.selectedControlId}</span>
  `;
  container.appendChild(breadcrumbs);

  breadcrumbs.querySelector('#bc-my-files').addEventListener('click', () => navigateTo('dashboard'));
  breadcrumbs.querySelector('#bc-audit').addEventListener('click', () => navigateTo('rcms'));

  const fileHeader = document.createElement('div');
  fileHeader.className = 'view-header';
  
  fileHeader.innerHTML = `
    <div class="view-title-container">
      <h2 class="view-title">${state.selectedControlId}.xlsx</h2>
      <p class="view-subtitle">${state.sheetRows.length} active controls mapped directly in SharePoint RCM spreadsheet</p>
    </div>
  `;
  container.appendChild(fileHeader);

  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'rcm-table-container';

  const isWideColumn = (headerName) => {
    const lowercase = headerName.toLowerCase();
    return lowercase.includes('description') || 
           lowercase.includes('procedure') || 
           lowercase.includes('evidence') || 
           lowercase.includes('objective') || 
           lowercase.includes('steps') || 
           lowercase.includes('note') || 
           lowercase.includes('remark');
  };

  // Only these three columns are editable (AO/AP/AQ). The header text can carry
  // newlines (e.g. "Test Procedure\nCategory"), so normalise whitespace first.
  const EDITABLE_COLUMNS = new Set([
    'test procedure category',
    'test procedure',
    'suggestive test performed',
  ]);
  const isEditableColumn = (headerName) =>
    EDITABLE_COLUMNS.has(String(headerName).replace(/\s+/g, ' ').trim().toLowerCase());

  const normHeader = (h) => String(h).replace(/\s+/g, ' ').trim().toLowerCase();

  const headers = state.sheetHeaders.length > 0 ? state.sheetHeaders : ["Row", "Test Procedure", "Suggestive Test Performed", "Evidence"];

  // Freeze the AI result columns on the right, stacked next to Evidence.
  // Order (left → right): Evidence | AI Status | AI Remarks. Offsets collapse
  // when a column is absent so Evidence still pins to the true right edge.
  const AI_REMARKS_W = 260, AI_STATUS_W = 150;
  const hasAiStatus = headers.some(h => normHeader(h) === 'ai validation status');
  const hasAiRemarks = headers.some(h => normHeader(h) === 'ai validation remarks');
  const remarksRight = 0;
  const statusRight = hasAiRemarks ? AI_REMARKS_W : 0;
  const evidenceRight = statusRight + (hasAiStatus ? AI_STATUS_W : 0);

  let headerColsHtml = '';
  headers.forEach(header => {
    let extraClass = '';
    let extraStyle = '';
    
    const nh = normHeader(header);
    if (header === 'Row') {
      extraStyle = 'width: 60px; min-width: 60px; text-align:center; position: sticky; left: 0; z-index: 12; background: #f8fafc; border-right: 1px solid var(--border-color);';
    } else if (header === 'Evidence') {
      extraClass = 'evidence-cell';
      extraStyle = `width: 280px; min-width: 280px; right: ${evidenceRight}px;`;
    } else if (nh === 'ai validation status') {
      extraClass = 'ai-status-cell';
      extraStyle = `right: ${statusRight}px;`;
    } else if (nh === 'ai validation remarks') {
      extraClass = 'ai-remarks-cell';
      extraStyle = `right: ${remarksRight}px;`;
    } else if (isWideColumn(header)) {
      extraClass = 'wide-column';
    }

    headerColsHtml += `<th class="${extraClass}" style="${extraStyle}">${header.replace(/\n/g, ' ')}</th>`;
  });

  let rowsHtml = '';
  state.sheetRows.forEach(row => {
    const rowNum = row.excel_row;
    let rowCellsHtml = '';
    
    headers.forEach(header => {
      if (header === 'Row') {
        rowCellsHtml += `<td class="rcm-row-highlight">${rowNum}</td>`;
      } else if (header === 'Evidence') {
        let evidenceCellHtml = '';
        
        let files = row.evidence_files || [];
        if (files.length === 0 && row.evidence_url) {
          files = [{
            name: row.evidence_file_name || 'Document',
            url: row.evidence_url,
            id: row.sharepoint_file_id || ''
          }];
        }

        if (files.length > 0) {
          let filesListHtml = '';
          files.forEach(file => {
            const fileName = file.name || 'Document';
            const fileId = file.id || '';
            const replaceButtonHtml = isSubmitted ? '' : `<button class="in-cell-btn btn-cell-secondary inline-replace-btn" data-row="${rowNum}" data-file-id="${fileId}" style="padding: 2px 6px; font-size: 0.68rem;">Replace</button>`;
            const deleteButtonHtml = isSubmitted ? '' : `<button class="in-cell-btn btn-cell-danger inline-delete-btn" data-row="${rowNum}" data-file-id="${fileId}" style="padding: 2px 6px; font-size: 0.68rem;">Delete</button>`;
            
            filesListHtml += `
              <div class="evidence-file-item" style="border-bottom: 1px dashed var(--border-color); padding: 4px 0; margin-bottom: 4px;">
                <span class="evidence-file-title" title="${fileName}" style="font-size:0.7rem; color:var(--text-main); display:block; max-width:240px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; margin-bottom:4px; font-weight: 500;">📄 ${fileName}</span>
                <div style="display: flex; gap: 6px;">
                  <a href="${file.url}" target="_blank" class="in-cell-btn btn-cell-secondary" style="padding: 2px 6px; font-size: 0.68rem;">View</a>
                  ${replaceButtonHtml}
                  ${deleteButtonHtml}
                </div>
              </div>
            `;
          });

          const addAnotherButtonHtml = isSubmitted ? '' : `
            <button class="in-cell-btn btn-upload-cell inline-upload-btn" data-row="${rowNum}" style="margin-top: 6px; width: 100%; text-align: center; font-size: 0.72rem; padding: 4px 8px;">+ Add Another File</button>
          `;

          evidenceCellHtml = `
            <div class="evidence-cell-status">
              <span style="color: var(--status-complete); font-weight: 700; font-size: 0.78rem; display: block; margin-bottom: 6px;">Evidence Uploaded (${files.length}) ✅</span>
              <div class="evidence-files-list">
                ${filesListHtml}
              </div>
              ${addAnotherButtonHtml}
            </div>
          `;
        } else {
          if (isSubmitted) {
            evidenceCellHtml = `<span style="color: var(--text-muted); font-size: 0.75rem; font-style: italic;">No evidence uploaded</span>`;
          } else {
            evidenceCellHtml = `
              <button class="in-cell-btn btn-upload-cell inline-upload-btn" data-row="${rowNum}">[ Upload Evidence ]</button>
            `;
          }
        }
        
        rowCellsHtml += `<td class="evidence-cell" style="right: ${evidenceRight}px;">${evidenceCellHtml}</td>`;
      } else {
        const cellValue = row[header] !== undefined ? row[header] : '';
        const nhc = normHeader(header);
        let cellClass = isWideColumn(header) ? 'wide-column' : '';
        let cellStyle = '';
        if (nhc === 'ai validation status') {
          cellClass = 'ai-status-cell'; cellStyle = `right: ${statusRight}px;`;
        } else if (nhc === 'ai validation remarks') {
          cellClass = 'ai-remarks-cell'; cellStyle = `right: ${remarksRight}px;`;
        }
        const editButtonHtml = (isSubmitted || !isEditableColumn(header)) ? '' : `
          <button class="in-cell-btn btn-cell-secondary inline-edit-cell-btn" data-row="${rowNum}" data-column="${header}" style="margin-top: 4px; padding: 1px 4px; font-size: 0.62rem; display: inline-flex; align-items: center; gap: 2px; border-radius: 3px;">✏️ Edit</button>
        `;
        const cellContentHtml = `
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <span class="cell-text-value" id="cell-value-${rowNum}-${header.replace(/\s+/g, '-')}" style="white-space: normal; word-break: break-word;">${cellValue || '—'}</span>
            ${editButtonHtml}
          </div>
        `;
        rowCellsHtml += `<td class="${cellClass}" style="${cellStyle}">${cellContentHtml}</td>`;
      }
    });

    rowsHtml += `
      <tr>
        ${rowCellsHtml}
      </tr>
    `;
  });

  tableWrapper.innerHTML = `
    <table>
      <thead>
        <tr>
          ${headerColsHtml}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  // Bind Upload button triggers (only if not submitted)
  if (!isSubmitted) {
    tableWrapper.querySelectorAll('.inline-upload-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const rowNum = parseInt(e.currentTarget.getAttribute('data-row'));
        state.activeUploadRow = rowNum;
        state.activeReplaceFileId = null;
        openUploadModal();
      });
    });

    // Bind Replace button triggers
    tableWrapper.querySelectorAll('.inline-replace-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const rowNum = parseInt(e.currentTarget.getAttribute('data-row'));
        const fileId = e.currentTarget.getAttribute('data-file-id');
        state.activeUploadRow = rowNum;
        state.activeReplaceFileId = fileId;
        openUploadModal();
      });
    });

    // Bind Delete cell triggers
    tableWrapper.querySelectorAll('.inline-delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const rowNum = parseInt(e.currentTarget.getAttribute('data-row'));
        const fileId = e.currentTarget.getAttribute('data-file-id');
        
        let confirmMsg = `Are you sure you want to delete evidence for Excel Row ${rowNum}?`;
        if (fileId) {
          confirmMsg = `Are you sure you want to delete this specific evidence file?`;
        }
        
        if (confirm(confirmMsg)) {
          showToast("Deleting evidence file...");
          try {
            let deleteUrl = `/delete-rcm-evidence?audit_id=${state.selectedAuditId}&rcm_id=${state.selectedControlId}&row_number=${rowNum}&user_email=${state.currentUserEmail}`;
            if (fileId) {
              deleteUrl += `&sharepoint_file_id=${fileId}`;
            }
            await axios.delete(deleteUrl);
            showToast("Evidence file deleted successfully.");
            navigateTo('rcm-viewer');
          } catch (err) {
            console.error("Failed to delete evidence.", err);
            showToast("Failed to delete evidence.");
          }
        }
      });
    });

    // Bind Edit Cell triggers
    tableWrapper.querySelectorAll('.inline-edit-cell-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const rowNum = parseInt(e.currentTarget.getAttribute('data-row'));
        const columnName = e.currentTarget.getAttribute('data-column');
        const cellSpan = tableWrapper.querySelector(`#cell-value-${rowNum}-${columnName.replace(/\s+/g, '-')}`);
        const currentValue = cellSpan ? cellSpan.textContent : '';
        openEditCellModal(rowNum, columnName, currentValue === '—' ? '' : currentValue);
      });
    });
  }

  container.appendChild(tableWrapper);

  // Add the Tip Banner matching screenshot
  const tipBanner = document.createElement('div');
  tipBanner.className = 'evidence-tip-banner';
  tipBanner.style.marginTop = '10px';
  tipBanner.innerHTML = `Tip: Upload evidence against any row — it validates automatically and writes the result columns.`;
  container.appendChild(tipBanner);

  // Add the Submit RCM Actions Bar
  const bottomBar = document.createElement('div');
  bottomBar.style.display = 'flex';
  bottomBar.style.justifyContent = 'flex-end';
  bottomBar.style.marginTop = '24px';
  bottomBar.style.gap = '16px';
  
  if (isSubmitted) {
    bottomBar.innerHTML = `
      <div style="background-color: var(--status-complete); color: white; font-weight: 700; padding: 12px 28px; font-size: 0.92rem; border-radius: var(--radius-sm); display: flex; align-items: center; gap: 8px;">
        <span>✓ Submitted</span>
      </div>
    `;
  } else {
    bottomBar.innerHTML = `
      <button id="btn-submit-rcm" class="btn btn-primary" style="background-color: var(--status-complete); font-weight: 700; padding: 12px 28px; font-size: 0.92rem;">Submit RCM</button>
    `;
  }
  container.appendChild(bottomBar);

  if (!isSubmitted) {
    bottomBar.querySelector('#btn-submit-rcm').addEventListener('click', async () => {
      try {
        showToast("Submitting RCM workbook...");
        const formData = new FormData();
        formData.append("audit_id", state.selectedAuditId);
        formData.append("rcm_id", state.selectedControlId);
        formData.append("user_email", state.currentUserEmail);

        await axios.post("/submit-rcm", formData);
        showToast("RCM workbook submitted successfully!");
        navigateTo('rcms');
      } catch (err) {
        console.error("Submission failed.", err);
        showToast("Submission failed. Check connection.");
      }
    });
  }
}

// Escape user/AI-supplied text before injecting it into innerHTML.
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Normalize a /validate or /validation-results payload into state.
function applyValidationPayload(data) {
  state.validationSummary = (data && data.summary) || null;
  state.validatedAt = (data && data.validated_at) || null;
  state.aiConfigured = !data || data.ai_configured !== false;
  const map = {};
  ((data && data.results) || []).forEach(r => { map[r.row_number] = r; });
  state.validationResults = map;
}

// Trigger a real AI validation run for the active RCM.
async function runValidation() {
  if (state.validationRunning) return;
  if (!state.aiConfigured) {
    showToast('AI validation is not configured on the backend (.env).');
    return;
  }
  state.validationRunning = true;
  renderValidatorDashboard(document.getElementById('view-container'));
  try {
    const res = await axios.post(
      `/rcm/${state.selectedControlId}/validate?audit_id=${state.selectedAuditId}&user_email=${state.currentUserEmail}`
    );
    applyValidationPayload({
      summary: res.data.summary,
      results: res.data.results,
      validated_at: new Date().toISOString(),
      ai_configured: true
    });
    showToast('Evidence validation complete.');
  } catch (err) {
    const detail = (err && err.response && err.response.data && err.response.data.detail)
      || 'Validation failed. Check the backend logs.';
    showToast(detail);
  } finally {
    state.validationRunning = false;
    renderValidatorDashboard(document.getElementById('view-container'));
  }
}

// VIEW: Audit Evidence Validator Panel (Figma Design)
function renderValidatorDashboard(container) {
  container.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'validator-brand-header';
  header.innerHTML = `
    <div class="val-brand-left">
      <div class="val-logo-box">✦</div>
      <span class="val-brand-title">Audit Evidence Validator</span>
      <span class="val-pill">Enterprise Edition</span>
    </div>
    <div class="val-user-right">
      <div class="val-user-info">
        <div class="val-username">Sarah Jenkins</div>
        <div class="val-userrole">Role: Admin ›</div>
      </div>
      <div class="val-avatar">SJ</div>
      <button class="val-logout-btn" id="val-btn-back">
        <span style="font-size: 1.2rem; font-weight: 700;">←</span>
      </button>
    </div>
  `;
  container.appendChild(header);

  // Bind exit button back to RCMs list
  header.querySelector('#val-btn-back').addEventListener('click', () => {
    navigateTo('rcms');
  });

  const body = document.createElement('div');
  body.className = 'validator-control-center';

  // Real metrics come from the last validation run (state.validationSummary);
  // coverage metrics (uploaded files) are computed from the loaded rows.
  const summary = state.validationSummary;
  const validCount = summary ? summary.valid : 0;
  const notValidCount = summary ? summary.not_valid : 0;
  const partiallyValidCount = summary ? summary.partially_valid : 0;
  const totalCount = summary ? summary.total_evaluated : 0;
  let totalUploadedFiles = 0;
  let rowsWithEvidence = 0;
  const totalRows = state.sheetRows.length;

  state.sheetRows.forEach(row => {
    let files = row.evidence_files || [];
    if (files.length === 0 && row.evidence_url) {
      files = [{
        name: row.evidence_file_name || 'Document',
        url: row.evidence_url,
        id: row.sharepoint_file_id || ''
      }];
    }
    if (files.length > 0) {
      totalUploadedFiles += files.length;
      rowsWithEvidence++;
    }
  });

  // Table header headers setup
  const isWideColumn = (headerName) => {
    const lowercase = headerName.toLowerCase();
    return lowercase.includes('description') || 
           lowercase.includes('procedure') || 
           lowercase.includes('evidence') || 
           lowercase.includes('objective') || 
           lowercase.includes('steps') || 
           lowercase.includes('note') || 
           lowercase.includes('remark');
  };

  const baseHeaders = state.sheetHeaders.length > 0 ? state.sheetHeaders : ["Row", "Test Procedure", "Suggestive Test Performed", "Evidence"];
  const validatorHeaders = [...baseHeaders, "Validation Status", "Remarks"];

  let headerColsHtml = '';
  validatorHeaders.forEach(header => {
    let extraClass = '';
    let extraStyle = '';
    
    if (header === 'Row') {
      extraStyle = 'width: 60px; min-width: 60px; text-align:center; position: sticky; left: 0; z-index: 12; background: #f8fafc; border-right: 1px solid var(--border-color);';
    } else if (header === 'Evidence') {
      extraClass = 'evidence-cell';
      extraStyle = 'width: 280px; min-width: 280px;';
    } else if (header === 'Validation Status') {
      extraStyle = 'width: 150px; min-width: 150px; position: sticky; right: 280px; z-index: 12; background: #f8fafc; border-left: 2px solid var(--border-color); text-align: center;';
    } else if (header === 'Remarks') {
      extraStyle = 'width: 280px; min-width: 280px; position: sticky; right: 0; z-index: 12; background: #f8fafc; border-left: 1px solid var(--border-color);';
    } else if (isWideColumn(header)) {
      extraClass = 'wide-column';
    }
    
    headerColsHtml += `<th class="${extraClass}" style="${extraStyle}">${header.replace(/\n/g, ' ')}</th>`;
  });

  let rowsHtml = '';
  state.sheetRows.forEach(row => {
    const rowNum = row.excel_row;
    let rowCellsHtml = '';
    
    let files = row.evidence_files || [];
    if (files.length === 0 && row.evidence_url) {
      files = [{
        name: row.evidence_file_name || 'Document',
        url: row.evidence_url,
        id: row.sharepoint_file_id || ''
      }];
    }

    // Real validation result for this row (if a run has been performed).
    const result = state.validationResults[rowNum] || null;
    const valStatus = result ? result.label : '';
    let remarks = '';
    if (result) {
      remarks = result.remarks || '';
    } else if (files.length > 0) {
      remarks = 'Not yet validated';
    }

    validatorHeaders.forEach(header => {
      if (header === 'Row') {
        rowCellsHtml += `<td class="rcm-row-highlight">${rowNum}</td>`;
      } else if (header === 'Evidence') {
        let evidenceCellHtml = '';
        if (files.length > 0) {
          let filesListHtml = '';
          files.forEach(file => {
            const fileName = file.name || 'Document';
            filesListHtml += `
              <div class="evidence-file-item" style="border-bottom: 1px dashed var(--border-color); padding: 4px 0; margin-bottom: 4px;">
                <span class="evidence-file-title" title="${fileName}" style="font-size:0.7rem; color:var(--text-main); display:block; max-width:240px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; margin-bottom:4px; font-weight: 500;">📄 ${fileName}</span>
                <a href="${file.url}" target="_blank" class="in-cell-btn btn-cell-secondary" style="padding: 2px 6px; font-size: 0.68rem; width: fit-content; display: inline-block;">View</a>
              </div>
            `;
          });

          evidenceCellHtml = `
            <div class="evidence-cell-status">
              <span style="color: var(--status-complete); font-weight: 700; font-size: 0.78rem; display: block; margin-bottom: 6px;">Evidence Uploaded (${files.length}) ✅</span>
              <div class="evidence-files-list">
                ${filesListHtml}
              </div>
            </div>
          `;
        } else {
          evidenceCellHtml = `<span style="color: var(--text-muted); font-size: 0.75rem; font-style: italic;">No evidence uploaded</span>`;
        }
        rowCellsHtml += `<td class="evidence-cell">${evidenceCellHtml}</td>`;
      } else if (header === 'Validation Status') {
        let badgeHtml = '—';
        const badgeStyles = {
          'Valid': 'background-color:#dcfce7; color:#15803d; border:1px solid #bbf7d0;',
          'Not Valid': 'background-color:#fee2e2; color:#b91c1c; border:1px solid #fecaca;',
          'Partially Valid': 'background-color:#fef9c3; color:#a16207; border:1px solid #fef08a;',
          'Skipped': 'background-color:#f1f5f9; color:#64748b; border:1px solid #e2e8f0;',
          'Error': 'background-color:#fef2f2; color:#991b1b; border:1px solid #fecaca;'
        };
        if (badgeStyles[valStatus]) {
          const scoreHtml = (result && typeof result.score === 'number')
            ? `<div style="font-size:0.65rem; color:var(--text-muted); margin-top:4px;">score ${result.score.toFixed(2)}</div>`
            : '';
          badgeHtml = `<span style="display:inline-block; font-size:0.7rem; font-weight:700; ${badgeStyles[valStatus]} padding:4px 8px; border-radius:12px;">${valStatus}</span>${scoreHtml}`;
        }
        rowCellsHtml += `<td style="position: sticky; right: 280px; z-index: 10; background: #ffffff; border-left: 2px solid var(--border-color); text-align: center;">${badgeHtml}</td>`;
      } else if (header === 'Remarks') {
        const safeRemarks = escapeHtml(remarks);
        const hasDetail = result && result.detail;
        const toggleHtml = hasDetail
          ? `<a href="#" class="val-detail-toggle" data-row="${rowNum}" style="display:inline-block; margin-top:6px; font-size:0.68rem; font-weight:600; color:var(--primary-color);">Show AI details ▸</a>`
          : '';
        rowCellsHtml += `<td style="position: sticky; right: 0; z-index: 10; background: #ffffff; border-left: 1px solid var(--border-color); font-size: 0.72rem; color: var(--text-muted); line-height: 1.3;" title="${safeRemarks}">${safeRemarks || '—'}${toggleHtml}</td>`;
      } else {
        const cellValue = row[header] !== undefined ? row[header] : '';
        const extraClass = isWideColumn(header) ? 'wide-column' : '';
        rowCellsHtml += `<td class="${extraClass}" title="${cellValue}">${cellValue || '—'}</td>`;
      }
    });

    rowsHtml += `
      <tr>
        ${rowCellsHtml}
      </tr>
    `;

    // Hidden detail row with the full AI breakdown, toggled from "Show AI details".
    if (result && result.detail) {
      const d = result.detail;
      const findings = (d.key_findings || []).map(f => `<li>${escapeHtml(f)}</li>`).join('');
      rowsHtml += `
        <tr class="val-detail-row" data-row="${rowNum}" style="display:none;">
          <td colspan="${validatorHeaders.length}" style="background:#f8fafc; padding:16px 20px; border-bottom:2px solid var(--border-color);">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; font-size:0.75rem; color:var(--text-main);">
              <div style="grid-column:1 / -1;">
                <strong style="color:var(--text-main);">Key Findings</strong>
                <ul style="margin:6px 0 0 18px; color:var(--text-muted);">${findings || '<li>—</li>'}</ul>
              </div>
              <div><strong style="color:#15803d;">Matched Elements</strong><p style="margin:4px 0 0; color:var(--text-muted);">${escapeHtml(d.matched_elements) || '—'}</p></div>
              <div><strong style="color:#b91c1c;">Missing Elements</strong><p style="margin:4px 0 0; color:var(--text-muted);">${escapeHtml(d.missing_elements) || '—'}</p></div>
              <div style="grid-column:1 / -1;"><strong style="color:#a16207;">Extra Elements</strong><p style="margin:4px 0 0; color:var(--text-muted);">${escapeHtml(d.extra_elements) || '—'}</p></div>
            </div>
          </td>
        </tr>
      `;
    }
  });

  // Run-validation control state.
  const lastRunHtml = state.validatedAt
    ? `<span style="font-size:0.78rem; color:var(--text-muted);">Last validated: ${new Date(state.validatedAt).toLocaleString()}</span>`
    : `<span style="font-size:0.78rem; color:var(--text-muted);">Not yet validated</span>`;
  const aiWarnHtml = !state.aiConfigured
    ? `<span style="font-size:0.78rem; color:#b45309; font-weight:600;">⚠ AI provider not configured in backend .env</span>`
    : '';
  const runBtnLabel = state.validationRunning
    ? `<span class="val-spinner" style="display:inline-block; width:14px; height:14px; border:2px solid #ffffff; border-top-color:transparent; border-radius:50%; animation:val-spin 0.7s linear infinite; vertical-align:middle; margin-right:8px;"></span>Validating…`
    : (state.validatedAt ? 'Re-run Validation' : 'Run Validation');
  const runBtnDisabled = (state.validationRunning || !state.aiConfigured) ? 'disabled' : '';
  const runBtnStyle = `padding:10px 20px; font-size:0.85rem; font-weight:700; color:#fff; background:var(--primary-color); border:none; border-radius:var(--radius-md); cursor:${runBtnDisabled ? 'not-allowed' : 'pointer'}; opacity:${runBtnDisabled ? '0.6' : '1'};`;

  body.innerHTML = `
    <style>@keyframes val-spin { to { transform: rotate(360deg); } }</style>
    <!-- Admin Hero Panel -->
    <div class="val-hero-card" style="margin-bottom: 24px; display:flex; justify-content:space-between; align-items:center; gap:24px;">
      <div>
        <h3 class="val-hero-title">Compliance Evidence Validator</h3>
        <p class="val-hero-subtitle">AI-powered validation comparing each row's "Suggestive Test Performed" against the actual content of its SharePoint evidence files.</p>
      </div>
      <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px; flex-shrink:0;">
        <button id="btn-run-validation" style="${runBtnStyle}" ${runBtnDisabled}>${runBtnLabel}</button>
        ${aiWarnHtml || lastRunHtml}
      </div>
    </div>

    <!-- Dynamic Metrics Aggregations Summary Deck -->
    <div class="validator-metrics-deck" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 32px;">
      <div class="metric-card" style="background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 20px; box-shadow: var(--shadow-sm);">
        <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase;">Total Evaluated Rows</span>
        <h4 style="font-size: 2.2rem; font-weight: 800; color: var(--text-main); margin-top: 8px;">${totalCount}</h4>
      </div>
      <div class="metric-card" style="background: #ffffff; border: 1px solid #bbf7d0; border-radius: var(--radius-md); padding: 20px; box-shadow: var(--shadow-sm); border-left: 5px solid #15803d;">
        <span style="font-size: 0.8rem; font-weight: 600; color: #15803d; text-transform: uppercase;">Valid Evidences</span>
        <h4 style="font-size: 2.2rem; font-weight: 800; color: #15803d; margin-top: 8px;">${validCount}</h4>
      </div>
      <div class="metric-card" style="background: #ffffff; border: 1px solid #fecaca; border-radius: var(--radius-md); padding: 20px; box-shadow: var(--shadow-sm); border-left: 5px solid #b91c1c;">
        <span style="font-size: 0.8rem; font-weight: 600; color: #b91c1c; text-transform: uppercase;">Not Valid Evidences</span>
        <h4 style="font-size: 2.2rem; font-weight: 800; color: #b91c1c; margin-top: 8px;">${notValidCount}</h4>
      </div>
      <div class="metric-card" style="background: #ffffff; border: 1px solid #fef08a; border-radius: var(--radius-md); padding: 20px; box-shadow: var(--shadow-sm); border-left: 5px solid #a16207;">
        <span style="font-size: 0.8rem; font-weight: 600; color: #a16207; text-transform: uppercase;">Partially Valid</span>
        <h4 style="font-size: 2.2rem; font-weight: 800; color: #a16207; margin-top: 8px;">${partiallyValidCount}</h4>
      </div>
    </div>

    <!-- Mapped RCMs Table Aggregations -->
    <div class="val-table-header-row" style="margin-bottom: 16px; border-bottom: 2px solid var(--border-color); padding-bottom: 8px;">
      <h4 class="val-table-title" style="font-size: 1.1rem; font-weight: 700; color: var(--text-main);">RCM Compliance Audit Workbook: ${state.selectedControlId}.xlsx</h4>
    </div>

    <!-- Coverage Summary Card -->
    <div style="background-color: #f8fafc; border: 1px solid var(--border-color); padding: 14px 20px; border-radius: var(--radius-md); margin-bottom: 20px; display: flex; gap: 40px; align-items: center; box-shadow: var(--shadow-sm);">
      <div>
        <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; display: block; margin-bottom: 4px;">Total Uploaded Documents</span>
        <strong style="font-size: 1.25rem; color: var(--primary-color);">${totalUploadedFiles} file${totalUploadedFiles !== 1 ? 's' : ''}</strong>
      </div>
      <div style="width: 1px; height: 32px; background-color: var(--border-color);"></div>
      <div>
        <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; display: block; margin-bottom: 4px;">Cell Coverage Summary</span>
        <strong style="font-size: 1.25rem; color: var(--text-main);">${rowsWithEvidence} out of ${totalRows} control row${totalRows !== 1 ? 's' : ''} have evidence files (${Math.round((rowsWithEvidence / totalRows) * 100) || 0}%)</strong>
      </div>
    </div>

    <!-- Spreadsheet Validation Grid -->
    <div class="rcm-table-container" style="max-height: 520px; overflow: auto; border: 1px solid var(--border-color); border-radius: var(--radius-md);">
      <table>
        <thead>
          <tr>
            ${headerColsHtml}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
  container.appendChild(body);

  // Bind the Run/Re-run Validation button.
  const runBtn = body.querySelector('#btn-run-validation');
  if (runBtn) {
    runBtn.addEventListener('click', () => runValidation());
  }

  // Bind "Show AI details" toggles to expand/collapse the per-row detail rows.
  body.querySelectorAll('.val-detail-toggle').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const rowNum = link.getAttribute('data-row');
      const detailRow = body.querySelector(`.val-detail-row[data-row="${rowNum}"]`);
      if (!detailRow) return;
      const isHidden = detailRow.style.display === 'none';
      detailRow.style.display = isHidden ? 'table-row' : 'none';
      link.innerHTML = isHidden ? 'Hide AI details ▾' : 'Show AI details ▸';
    });
  });
}

// VIEW 4: Admin Dashboard Panel (Prompt 6)
function renderAdminDashboard(container) {
  container.innerHTML = '';
  
  const pageHeader = document.createElement('div');
  pageHeader.className = 'view-header';
  pageHeader.innerHTML = `
    <div class="view-title-container">
      <h2 class="view-title">Admin Evidence Dashboard</h2>
      <p class="view-subtitle">Monitor global compliance metrics, trace uploads, and inspect activities live.</p>
    </div>
  `;
  container.appendChild(pageHeader);

  // Metrics Deck
  const m = state.adminMetrics;
  const metricsGrid = document.createElement('div');
  metricsGrid.className = 'stats-summary-bar';
  metricsGrid.style.marginBottom = '32px';
  metricsGrid.innerHTML = `
    <div class="stat-item">
      <span class="stat-label">Total Officers</span>
      <span class="stat-value color-green">${m.total_officers || 0}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Active Audits</span>
      <span class="stat-value color-teal">${m.total_audits || 0}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Tracked Files</span>
      <span class="stat-value color-orange">${m.total_files || 0}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">Total Storage</span>
      <span class="stat-value color-red">${m.storage_used_gb || 0} GB</span>
    </div>
  `;
  container.appendChild(metricsGrid);

  // Split Panel
  const splitGrid = document.createElement('div');
  splitGrid.style.display = 'grid';
  splitGrid.style.gridTemplateColumns = '320px 1fr';
  splitGrid.style.gap = '28px';
  
  // Left side: Officers List
  let officersRows = '';
  state.officers.forEach(o => {
    officersRows += `
      <div class="officer-card-item" data-email="${o.email}" data-name="${o.name}" style="background: #ffffff; border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding:14px; margin-bottom:8px; cursor:pointer; transition: var(--transition-fast);">
        <h4 style="font-size: 0.9rem; font-weight:700; color:var(--text-main);">${o.name}</h4>
        <p style="font-size:0.75rem; color:var(--text-muted); margin-bottom:4px;">${o.email}</p>
        <span style="font-size:0.68rem; background: var(--primary-light); color:var(--primary-color); padding:2px 6px; border-radius:4px; font-weight:600;">${o.role}</span>
      </div>
    `;
  });

  const leftPanel = document.createElement('div');
  leftPanel.innerHTML = `
    <h3 class="section-subtitle" style="margin-bottom:12px; font-size:0.9rem; font-weight:700; text-transform:uppercase; color:var(--text-muted);">Compliance Officers</h3>
    <div class="officers-scroller" style="max-height: 480px; overflow-y:auto;">
      ${officersRows}
    </div>
  `;
  splitGrid.appendChild(leftPanel);

  // Right side: Activity Logs
  let logRows = '';
  state.activityLogs.forEach(log => {
    logRows += `
      <tr>
        <td style="font-size:0.75rem; color:var(--text-muted);">${new Date(log.timestamp).toLocaleTimeString()}</td>
        <td><span style="font-size:0.7rem; font-weight:700; background:#f3f4f6; color:var(--text-main); padding:2px 6px; border-radius:4px;">${log.action}</span></td>
        <td style="font-size:0.8rem; font-weight:500;">${log.details}</td>
        <td style="font-size:0.75rem; color:var(--primary-color); font-weight:600;">${log.user_email}</td>
      </tr>
    `;
  });

  const rightPanel = document.createElement('div');
  rightPanel.className = 'table-container';
  rightPanel.innerHTML = `
    <h3 class="section-subtitle" style="margin-bottom:12px; font-size:0.9rem; font-weight:700; text-transform:uppercase; color:var(--text-muted);">Audit Activity Logs</h3>
    <table class="custom-table" style="font-size: 0.85rem;">
      <thead>
        <tr>
          <th>Time</th>
          <th>Action</th>
          <th>Log Description</th>
          <th>Officer</th>
        </tr>
      </thead>
      <tbody>
        ${logRows}
      </tbody>
    </table>
  `;
  splitGrid.appendChild(rightPanel);
  container.appendChild(splitGrid);

  // Add click listener to officer cards
  setTimeout(() => {
    container.querySelectorAll('.officer-card-item').forEach(card => {
      card.addEventListener('click', async (e) => {
        const item = e.currentTarget;
        const email = item.getAttribute('data-email');
        const name = item.getAttribute('data-name');
        
        try {
          showToast(`Loading folders for ${name}...`);
          state.currentUserEmail = email;
          navigateTo('dashboard');
        } catch (err) {
          showToast("Failed to load officer audits.");
        }
      });
      card.addEventListener('mouseover', (e) => {
        e.currentTarget.style.borderColor = 'var(--primary-color)';
      });
      card.addEventListener('mouseleave', (e) => {
        e.currentTarget.style.borderColor = 'var(--border-color)';
      });
    });
  }, 50);
}

// ----------------------------------------------------
// 6. Success & Error Toast Handler
// ----------------------------------------------------
let toastTimeout;
function showToast(message) {
  const container = document.getElementById('toast-notification');
  const textElem = container.querySelector('.toast-text');
  const iconElem = container.querySelector('.toast-icon');

  textElem.textContent = message;

  if (message.includes('copied') || message.includes('success') || message.includes('Success') || message.includes('completed') || message.includes('cleared')) {
    iconElem.textContent = '✓';
    iconElem.style.background = 'var(--status-complete)';
  } else if (message.includes('failed') || message.includes('Warning') || message.includes('failed') || message.includes('Failed')) {
    iconElem.textContent = 'ℹ';
    iconElem.style.background = 'var(--status-inprogress)';
  } else {
    iconElem.textContent = 'ℹ';
    iconElem.style.background = 'var(--primary-color)';
  }

  container.classList.remove('hidden');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    container.classList.add('hidden');
  }, 3000);
}

// ----------------------------------------------------
// 7. Dynamic Modal Form Actions
// ----------------------------------------------------
function openCreateModal(type) {
  state.modalType = type;
  const modal = document.getElementById('create-modal');
  const title = document.getElementById('create-modal-title');
  const label = document.getElementById('create-modal-label');
  const input = document.getElementById('create-item-name');
  const statusGroup = document.getElementById('status-group');

  input.value = '';
  modal.classList.remove('hidden');

  if (type === 'audit') {
    title.textContent = 'Create Audit Session';
    label.textContent = 'Audit Session Name';
    input.placeholder = 'e.g., FY2026-Q1-Compliance-Audit';
    statusGroup.classList.add('hidden');
  } else if (type === 'control') {
    title.textContent = 'Map RCM Excel File';
    label.textContent = 'RCM Workbook Name';
    input.placeholder = 'e.g., RCM-Access-Controls-Q2';
    statusGroup.classList.add('hidden');
  }
}

function closeCreateModal() {
  document.getElementById('create-modal').classList.add('hidden');
}

async function submitCreateItem() {
  const input = document.getElementById('create-item-name');
  const nameVal = input.value.trim();

  if (!nameVal) {
    alert("Please enter a name.");
    return;
  }

  closeCreateModal();
  showToast("Provisioning folder in SharePoint...");

  if (state.modalType === 'audit') {
    const formData = new FormData();
    formData.append("audit_name", nameVal);
    formData.append("description", "Evaluation generated from Complieaze portal.");
    formData.append("assigned_officer", state.currentUserEmail);
    formData.append("auto_create_controls", false);

    try {
      await axios.post("/create-audit", formData);
      showToast(`Audit session "${nameVal}" created successfully.`);
    } catch (apiErr) {
      console.warn("Backend offline. Creating audit session locally.", apiErr);
      const themes = ["card-green", "card-blue", "card-yellow", "card-plain"];
      const selectedTheme = themes[state.audits.length % themes.length];
      state.audits.push({
        id: nameVal,
        audit_name: nameVal,
        description: "Evaluation generated from Complieaze portal.",
        assigned_officer: state.currentUserEmail,
        controls_count: 3,
        files_count: 0,
        theme: selectedTheme
      });
      showToast(`Audit session "${nameVal}" created locally.`);
    }
    navigateTo('dashboard');

  } else if (state.modalType === 'control') {
    // Creates a custom RCM folder on SharePoint and copies template sheet
    const formData = new FormData();
    formData.append("audit_id", state.selectedAuditId);
    formData.append("control_name", nameVal);
    formData.append("user_email", state.currentUserEmail);

    try {
      await axios.post("/create-control-folder", formData);
      showToast(`RCM folder "${nameVal}" provisioned.`);
    } catch (apiErr) {
      console.warn("Backend offline. Mapping RCM locally.", apiErr);
      state.rcms.push({
        rcm_id: nameVal,
        controls_count: 10,
        files_count: 0,
        last_modified: "Just now",
        status: "Not Started"
      });
      showToast(`RCM folder "${nameVal}" mapped locally.`);
    }
    navigateTo('rcms');
  }
}

// ----------------------------------------------------
// 8. Upload Modal & Streaming Progress Hook (Prompt 4)
// ----------------------------------------------------
function openUploadModal() {
  state.filesToUpload = [];
  document.getElementById('uploading-files-list').innerHTML = '';
  document.getElementById('selected-files-section').classList.add('hidden');
  document.getElementById('btn-submit-upload').disabled = true;

  // Count existing files for the active row to enforce the 5 document limit per cell/row
  const activeRowData = state.sheetRows.find(r => r.excel_row === state.activeUploadRow);
  let existingFiles = [];
  if (activeRowData) {
    existingFiles = activeRowData.evidence_files || [];
    if (existingFiles.length === 0 && activeRowData.evidence_url) {
      existingFiles = [{
        name: activeRowData.evidence_file_name || 'Document',
        url: activeRowData.evidence_url,
        id: activeRowData.sharepoint_file_id || ''
      }];
    }
  }

  const existingCount = existingFiles.length;
  const isReplace = !!state.activeReplaceFileId;
  const remaining = 5 - existingCount;

  // Add/Update limit info header in the upload modal body
  let infoElem = document.getElementById('upload-modal-limit-info');
  if (!infoElem) {
    infoElem = document.createElement('div');
    infoElem.id = 'upload-modal-limit-info';
    infoElem.style.fontSize = '0.85rem';
    infoElem.style.fontWeight = '600';
    infoElem.style.padding = '10px 14px';
    infoElem.style.borderRadius = 'var(--radius-sm)';
    infoElem.style.marginBottom = '16px';
    infoElem.style.lineHeight = '1.4';
    
    const body = document.querySelector('#upload-modal .modal-body');
    const zone = document.getElementById('drag-drop-zone');
    body.insertBefore(infoElem, zone);
  }

  if (isReplace) {
    infoElem.style.backgroundColor = 'var(--status-inprogress-bg)';
    infoElem.style.color = 'var(--status-inprogress)';
    infoElem.style.border = '1px solid var(--status-inprogress)';
    infoElem.innerHTML = `<strong>Mode: Replace Evidence</strong><br>Replacing an existing file. This will keep the net count at ${existingCount}/5 documents.`;
  } else {
    if (remaining <= 0) {
      infoElem.style.backgroundColor = 'var(--status-notstarted-bg)';
      infoElem.style.color = 'var(--status-notstarted)';
      infoElem.style.border = '1px solid var(--status-notstarted)';
      infoElem.innerHTML = `<strong>Upload Limit Reached (5/5)</strong><br>This control cell already has 5 documents uploaded. You cannot upload any more.`;
    } else {
      infoElem.style.backgroundColor = '#f0fdf4';
      infoElem.style.color = '#15803d';
      infoElem.style.border = '1px solid #bbf7d0';
      infoElem.innerHTML = `<strong>Document Limit Info</strong><br>Currently uploaded: <strong>${existingCount}/5</strong>. You can upload up to <strong>${remaining}</strong> more document${remaining > 1 ? 's' : ''}.`;
    }
  }

  // Deactivate drag-drop zone if we are at limit and not replacing
  const dragDropZone = document.getElementById('drag-drop-zone');
  if (remaining <= 0 && !isReplace) {
    dragDropZone.style.pointerEvents = 'none';
    dragDropZone.style.opacity = '0.5';
    dragDropZone.querySelector('.zone-text').textContent = 'Upload limit of 5 documents reached';
  } else {
    dragDropZone.style.pointerEvents = 'auto';
    dragDropZone.style.opacity = '1';
    dragDropZone.querySelector('.zone-text').textContent = 'Drag & drop files here or click to browse';
  }

  document.getElementById('upload-modal').classList.remove('hidden');
}

function closeUploadModal() {
  document.getElementById('upload-modal').classList.add('hidden');
}

function handleFileSelection(e) {
  if (e.target.files.length > 0) {
    handleDroppedFiles(e.target.files);
  }
}

function handleDroppedFiles(fileList) {
  // Count existing files for the active row to enforce the 5 document limit per cell/row
  const activeRowData = state.sheetRows.find(r => r.excel_row === state.activeUploadRow);
  let existingFiles = [];
  if (activeRowData) {
    existingFiles = activeRowData.evidence_files || [];
    if (existingFiles.length === 0 && activeRowData.evidence_url) {
      existingFiles = [{
        name: activeRowData.evidence_file_name || 'Document',
        url: activeRowData.evidence_url,
        id: activeRowData.sharepoint_file_id || ''
      }];
    }
  }

  const existingCount = existingFiles.length;
  const isReplace = !!state.activeReplaceFileId;
  const remaining = 5 - existingCount;

  if (isReplace) {
    if (fileList.length > 1) {
      alert("You can only upload 1 file when replacing an existing document.");
      return;
    }
  } else {
    if (fileList.length > remaining) {
      alert(`Limit exceeded! You can only upload up to ${remaining} more document${remaining > 1 ? 's' : ''} (Current: ${existingCount}/5 documents).`);
      return;
    }
  }

  state.filesToUpload = Array.from(fileList).map(file => ({
    rawFile: file,
    name: file.name,
    size: (file.size / 1000000).toFixed(1) + ' MB',
    sizeBytes: file.size,
    progress: 0,
    type: file.name.split('.').pop().toUpperCase()
  }));

  const container = document.getElementById('uploading-files-list');
  container.innerHTML = '';

  state.filesToUpload.forEach((file, index) => {
    const row = document.createElement('div');
    row.className = 'upload-file-row';
    row.id = `upload-file-${index}`;
    row.innerHTML = `
      <span class="upload-file-name" title="${file.name}">📄 ${file.name}</span>
      <span class="upload-file-size">${file.size}</span>
      <div class="upload-progress-container">
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" id="progress-fill-${index}"></div>
        </div>
        <span class="progress-percent" id="progress-text-${index}">0%</span>
      </div>
    `;
    container.appendChild(row);
  });

  document.getElementById('selected-files-section').classList.remove('hidden');
  document.getElementById('btn-submit-upload').disabled = false;
}

// Streaming uploads using active Axios progress triggers and writing to Excel cell
async function performAxiosUploads() {
  const btnSubmit = document.getElementById('btn-submit-upload');
  const btnCancel = document.getElementById('btn-cancel-upload');

  btnSubmit.disabled = true;
  btnCancel.disabled = true;

  showToast(`Uploading evidence to Row ${state.activeUploadRow} in SharePoint...`);

  let completedCount = 0;

  for (let index = 0; index < state.filesToUpload.length; index++) {
    const file = state.filesToUpload[index];
    const progressFill = document.getElementById(`progress-fill-${index}`);
    const progressText = document.getElementById(`progress-text-${index}`);

    try {
      const formData = new FormData();
      formData.append("file", file.rawFile);
      formData.append("audit_id", state.selectedAuditId);
      formData.append("rcm_id", state.selectedControlId);
      formData.append("row_number", state.activeUploadRow);
      formData.append("control_id", state.selectedControlId);
      formData.append("user_email", state.currentUserEmail);
      if (state.activeReplaceFileId) {
        formData.append("replace_file_id", state.activeReplaceFileId);
      }

      // Perform streaming multi-part request to write evidence directly into RCM Excel cell
      await axios.post("/upload-rcm-evidence", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          if (progressFill) progressFill.style.width = percent + '%';
          if (progressText) progressText.textContent = percent + '%';
        }
      });

      completedCount++;
    } catch (err) {
      console.error(`Upload failed for file: ${file.name}`, err);
      if (progressText) {
        progressText.textContent = "Failed";
        progressText.style.color = "var(--status-notstarted)";
      }
      showToast(`Upload failed for "${file.name}".`);
    }
  }

  // Restore triggers
  btnSubmit.disabled = false;
  btnCancel.disabled = false;

  state.activeReplaceFileId = null;

  if (completedCount === state.filesToUpload.length) {
    showToast(`Successfully uploaded evidence and populated RCM cell!`);
    closeUploadModal();
    navigateTo('rcm-viewer');
  } else {
    showToast(`Upload completed with warnings.`);
    closeUploadModal();
    navigateTo('rcm-viewer');
  }
}

function openEditCellModal(rowNum, columnName, currentValue) {
  let modal = document.getElementById('edit-cell-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'edit-cell-modal';
    modal.className = 'modal-overlay hidden';
    modal.style.zIndex = '9999';
    modal.innerHTML = `
      <div class="modal-card modal-card-sm" style="max-width: 480px;">
        <div class="modal-header">
          <h3 class="modal-title" id="edit-cell-modal-title">Edit Cell</h3>
          <button id="close-edit-cell-modal" class="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label" for="edit-cell-textarea" style="font-weight:600; margin-bottom:8px; display:block;"><span id="edit-cell-column-label"></span> (Excel Row <span id="edit-cell-row-label"></span>)</label>
            <textarea id="edit-cell-textarea" class="form-input" style="height: 140px; font-family: inherit; font-size: 0.85rem; padding: 12px; resize: vertical; line-height: 1.4; border-radius: var(--radius-sm); border: 1px solid var(--border-color); width: 100%; box-sizing: border-box;"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button id="btn-cancel-edit-cell" class="btn btn-secondary">Cancel</button>
          <button id="btn-submit-edit-cell" class="btn btn-primary">Save Changes</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#close-edit-cell-modal').addEventListener('click', () => modal.classList.add('hidden'));
    modal.querySelector('#btn-cancel-edit-cell').addEventListener('click', () => modal.classList.add('hidden'));
    modal.querySelector('#btn-submit-edit-cell').addEventListener('click', async () => {
      const value = modal.querySelector('#edit-cell-textarea').value;
      const row = state.activeEditCellRow;
      const col = state.activeEditCellColumn;
      modal.classList.add('hidden');
      showToast(`Updating cell in SharePoint...`);
      try {
        const formData = new FormData();
        formData.append("audit_id", state.selectedAuditId);
        formData.append("rcm_id", state.selectedControlId);
        formData.append("row_number", row);
        formData.append("value", value);
        formData.append("column_name", col);
        formData.append("user_email", state.currentUserEmail);
        
        await axios.post("/update-rcm-cell", formData);
        showToast("Cell updated successfully!");
        navigateTo('rcm-viewer');
      } catch (err) {
        showToast("Failed to update cell.");
      }
    });
  }

  state.activeEditCellRow = rowNum;
  state.activeEditCellColumn = columnName;
  modal.querySelector('#edit-cell-modal-title').textContent = `Edit ${columnName}`;
  modal.querySelector('#edit-cell-column-label').textContent = columnName;
  modal.querySelector('#edit-cell-row-label').textContent = rowNum;
  modal.querySelector('#edit-cell-textarea').value = currentValue;
  modal.classList.remove('hidden');
}

async function refreshUserSelector() {
  const userSelector = document.getElementById('header-user-selector');
  if (!userSelector) return;
  
  try {
    const res = await axios.get('/admin/officers');
    const officers = res.data;
    
    // Clear old options
    userSelector.innerHTML = '';
    
    officers.forEach(o => {
      const opt = document.createElement('option');
      opt.value = o.email;
      opt.textContent = `${o.name} (${o.email})`;
      opt.style.color = '#1f2937';
      userSelector.appendChild(opt);
    });
    
    // Restore selected value if present
    if (officers.length > 0) {
      if (!officers.find(o => o.email === state.currentUserEmail)) {
        state.currentUserEmail = officers[0].email;
      }
      userSelector.value = state.currentUserEmail;
    }
  } catch (error) {
    console.error("Failed to load dynamic officers list", error);
  }
}

function openUserModal() {
  document.getElementById('user-name-input').value = '';
  document.getElementById('user-email-input').value = '';
  document.getElementById('user-role-select').value = 'Admin';
  document.getElementById('create-user-modal').classList.remove('hidden');
}

function closeUserModal() {
  document.getElementById('create-user-modal').classList.add('hidden');
}

async function submitCreateUser() {
  const name = document.getElementById('user-name-input').value.trim();
  const email = document.getElementById('user-email-input').value.trim();
  const role = document.getElementById('user-role-select').value;
  
  if (!name || !email) {
    showToast("Please fill out both Full Name and Email ID.");
    return;
  }
  
  // Basic email validation
  if (!email.includes('@')) {
    showToast("Please enter a valid Email ID.");
    return;
  }
  
  showToast("Registering new user and provisioning SharePoint directory...");
  
  try {
    const formData = new FormData();
    formData.append("name", name);
    formData.append("email", email);
    formData.append("role", role);
    
    const res = await axios.post("/admin/add-officer", formData);
    showToast(`Successfully registered ${name}!`);
    closeUserModal();
    
    // Set newly created user as the active user
    state.currentUserEmail = email;
    
    // Refresh user selector and reload dashboard
    await refreshUserSelector();
    navigateTo('dashboard');
  } catch (error) {
    console.error("Failed to register user", error);
    showToast("Error registering user. Try again.");
  }
}

// ----------------------------------------------------
// 9. LOB & Custom RCM Handlers
// ----------------------------------------------------
const LOB_TEMPLATES = {
  Guidelines: [
    'RCM-Access-Controls-Q2',
    'RCM-Change-Management-Q2'
  ],
  Legal: [
    'RCM-Legal-Compliance-2025',
    'RCM-Vendor-Contracts-Review'
  ],
  RBI: [
    'RCM-RBI-ITGC-Controls',
    'RCM-KYC-Verification-Process'
  ],
  SEBI: [
    'RCM-SEBI-Internal-Audit',
    'RCM-Insider-Trading-Prevention'
  ]
};

function populateRcmTemplates() {
  const lobSelect = document.getElementById('lob-select');
  const templateSelect = document.getElementById('rcm-template-select');
  if (!lobSelect || !templateSelect) return;
  
  const selectedLob = lobSelect.value;
  const templates = LOB_TEMPLATES[selectedLob] || [];
  
  templateSelect.innerHTML = '';
  templates.forEach(tpl => {
    const opt = document.createElement('option');
    opt.value = tpl;
    opt.textContent = tpl;
    templateSelect.appendChild(opt);
  });
}

function openMapRcmLobModal() {
  const modal = document.getElementById('map-rcm-lob-modal');
  if (modal) {
    modal.classList.remove('hidden');
    const lobSelect = document.getElementById('lob-select');
    if (lobSelect) {
      lobSelect.value = 'Guidelines';
    }
    populateRcmTemplates();
  }
}

function closeMapRcmLobModal() {
  const modal = document.getElementById('map-rcm-lob-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function openUploadCustomRcmModal() {
  const modal = document.getElementById('upload-custom-rcm-modal');
  if (modal) {
    modal.classList.remove('hidden');
    const nameInput = document.getElementById('custom-rcm-name-input');
    const fileInput = document.getElementById('custom-rcm-file-input');
    if (nameInput) nameInput.value = '';
    if (fileInput) fileInput.value = '';
  }
}

function closeUploadCustomRcmModal() {
  const modal = document.getElementById('upload-custom-rcm-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

async function submitMapRcmLob() {
  const templateSelect = document.getElementById('rcm-template-select');
  if (!templateSelect) return;
  const rcmName = templateSelect.value;
  if (!rcmName) {
    showToast("Please select an RCM Template.");
    return;
  }
  
  closeMapRcmLobModal();
  showToast(`Mapping RCM template "${rcmName}"...`);
  
  const formData = new FormData();
  formData.append("audit_id", state.selectedAuditId);
  formData.append("control_name", rcmName);
  formData.append("user_email", state.currentUserEmail);
  
  try {
    await axios.post("/create-control-folder", formData);
    showToast(`RCM template "${rcmName}" mapped successfully.`);
  } catch (err) {
    console.error("Failed to map RCM template", err);
    showToast("Failed to map RCM template.");
  }
  navigateTo('rcms');
}

async function submitUploadCustomRcm() {
  const nameInput = document.getElementById('custom-rcm-name-input');
  const fileInput = document.getElementById('custom-rcm-file-input');
  if (!nameInput || !fileInput) return;
  
  const rcmName = nameInput.value.trim();
  const files = fileInput.files;
  
  if (!rcmName) {
    showToast("Please enter an RCM Workbook Name.");
    return;
  }
  if (files.length === 0) {
    showToast("Please select an Excel file (.xlsx) to upload.");
    return;
  }
  
  const file = files[0];
  if (!file.name.endsWith('.xlsx')) {
    showToast("Only .xlsx Excel files are supported.");
    return;
  }
  
  closeUploadCustomRcmModal();
  showToast(`Uploading custom RCM "${rcmName}"...`);
  
  const formData = new FormData();
  formData.append("audit_id", state.selectedAuditId);
  formData.append("control_name", rcmName);
  formData.append("file", file);
  formData.append("user_email", state.currentUserEmail);
  
  try {
    await axios.post("/upload-custom-rcm", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    showToast(`Successfully uploaded custom RCM "${rcmName}"!`);
  } catch (err) {
    console.error("Failed to upload custom RCM", err);
    showToast("Failed to upload custom RCM.");
  }
  navigateTo('rcms');
}
