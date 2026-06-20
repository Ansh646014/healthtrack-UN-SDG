/* ================================================================
   HealthTrack Advanced v2.0 — Frontend Logic
   Clean English, professional UX
   ================================================================ */

// ── Auth Guard ────────────────────────────────────────────────
const token = localStorage.getItem('ht_token');
const user  = JSON.parse(localStorage.getItem('ht_user') || 'null');
if (!token || !user) { window.location.href = '/login.html'; }

// ── Theme ─────────────────────────────────────────────────────
(function initTheme() {
  const t = localStorage.getItem('ht_theme') || 'light';
  document.documentElement.setAttribute('data-theme', t);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = t === 'dark' ? '☀️' : '🌙';
})();

function toggleTheme() {
  const cur  = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('ht_theme', next);
  document.getElementById('theme-btn').textContent = next === 'dark' ? '☀️' : '🌙';
  // Re-render charts with new theme
  if (activeCharts) loadTrends(currentTrendDays);
}

function doLogout() {
  localStorage.removeItem('ht_token');
  localStorage.removeItem('ht_user');
  window.location.href = '/login.html';
}

// ── HTTP Helper ───────────────────────────────────────────────
const H = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` });

async function api(method, url, body) {
  const res  = await fetch(url, { method, headers: H(), body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ── App State ─────────────────────────────────────────────────
let currentPage      = 'dashboard';
let activeCharts     = {};
let currentTrendDays = 7;

// ── Init ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Sidebar user info
  document.getElementById('sb-name').textContent  = user.name;
  document.getElementById('sb-email').textContent = user.email;
  document.getElementById('sb-avatar').textContent = user.name.charAt(0).toUpperCase();

  // Nav links
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', () => navigate(link.dataset.page));
  });

  // Vitals filter tabs
  document.querySelectorAll('[data-vfilter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-vfilter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadVitals(btn.dataset.vfilter);
    });
  });

  // Set today's date for vital modal
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const dtEl = document.getElementById('v-dt');
  if (dtEl) dtEl.value = now.toISOString().slice(0, 16);

  const medStart = document.getElementById('med-start');
  if (medStart) medStart.value = new Date().toISOString().split('T')[0];

  onVitalTypeChange();
  navigate('dashboard');
});

// ── Navigation ────────────────────────────────────────────────
const PAGE_META = {
  dashboard:   { title: 'Dashboard',       sub: 'Your health overview for today',       action: null },
  score:       { title: 'Health Score',    sub: 'AI-powered health assessment',         action: '🔄 Recalculate' },
  trends:      { title: 'Trends & Charts', sub: 'Track your health data over time',     action: null },
  medications: { title: 'Medications',     sub: 'Manage your medication schedule',      action: '+ Add Medication' },
  vitals:      { title: 'Health Vitals',   sub: 'Monitor your key health metrics',      action: '+ Record Vital' },
  goals:       { title: 'My Goals',        sub: 'Set and track personal health goals',  action: '+ Add Goal' },
  logs:        { title: 'Activity Log',    sub: 'Medication intake history',            action: null },
};

function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelector(`[data-page="${page}"]`).classList.add('active');

  const meta = PAGE_META[page] || {};
  document.getElementById('topbar-title').textContent = meta.title || page;
  document.getElementById('topbar-sub').textContent   = meta.sub   || '';
  const actionBtn = document.getElementById('topbar-action-btn');
  if (meta.action) { actionBtn.textContent = meta.action; actionBtn.style.display = 'inline-flex'; }
  else              { actionBtn.style.display = 'none'; }

  const loaders = {
    dashboard:   loadDashboard,
    score:       loadHealthScore,
    trends:      () => loadTrends(currentTrendDays),
    medications: loadMedications,
    vitals:      () => loadVitals('all'),
    goals:       loadGoals,
    logs:        loadLogs,
  };
  if (loaders[page]) loaders[page]();
}

function handleTopAction() {
  const actions = {
    medications: openMedModal,
    vitals:      openVitalModal,
    goals:       () => openGoalModal(),
    score:       loadHealthScore,
  };
  if (actions[currentPage]) actions[currentPage]();
}

// ── Dashboard ─────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [meds, vitals, goals, logs] = await Promise.all([
      api('GET', '/api/medications'),
      api('GET', '/api/vitals'),
      api('GET', '/api/goals'),
      api('GET', '/api/medications/logs'),
    ]);

    const activeMeds   = meds.filter(m => m.is_active);
    const activeGoals  = goals.filter(g => g.status === 'active');
    const todayStr     = new Date().toISOString().split('T')[0];
    const takenToday   = logs.filter(l => l.log_date?.startsWith(todayStr) && l.status === 'taken');

    document.getElementById('s-meds').textContent   = activeMeds.length;
    document.getElementById('s-vitals').textContent = vitals.length;
    document.getElementById('s-goals').textContent  = activeGoals.length;
    document.getElementById('s-taken').textContent  = takenToday.length;

    // Today's meds
    const medsEl = document.getElementById('dash-meds');
    if (activeMeds.length === 0) {
      medsEl.innerHTML = `<div class="empty-state"><div class="empty-icon">💊</div><div class="empty-title">No active medications</div><div class="empty-sub">Add your medications to track them here</div></div>`;
    } else {
      medsEl.innerHTML = activeMeds.map(m => `
        <div class="today-med-row">
          <div>
            <div class="today-med-name">${m.name}</div>
            <div class="today-med-dose">${m.dosage} · ${m.time_of_day} · ${m.frequency}</div>
          </div>
          <button class="btn btn-sm btn-success" onclick="openLogModal(${m.id},'${escHtml(m.name)}')">Log</button>
        </div>`).join('');
    }

    // Latest vitals mini cards
    const vMap = {};
    vitals.forEach(v => { if (!vMap[v.vital_type]) vMap[v.vital_type] = v; });
    const vList = Object.values(vMap);
    const vitalsEl = document.getElementById('dash-vitals');
    if (vList.length === 0) {
      vitalsEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><div class="empty-title">No vitals recorded</div><div class="empty-sub">Start tracking your health metrics</div></div>`;
    } else {
      vitalsEl.innerHTML = `<div class="vitals-mini-grid">${vList.map(v => {
        const { icon } = vMeta(v.vital_type);
        const val = v.vital_type === 'blood_pressure' ? `${v.value1}/${v.value2}` : v.value1;
        return `<div class="vital-mini"><div class="vital-mini-icon">${icon}</div><div class="vital-mini-val">${val} <small style="font-size:11px;font-weight:400;color:var(--text-muted)">${v.unit}</small></div><div class="vital-mini-type">${vMeta(v.vital_type).label}</div></div>`;
      }).join('')}</div>`;
    }

    // Warning check
    renderWarnings(vitals);
  } catch(e) { showToast('Failed to load dashboard', 'error'); }
}

function renderWarnings(vitals) {
  const el = document.getElementById('dash-warning');
  const latest = {};
  vitals.forEach(v => { if (!latest[v.vital_type]) latest[v.vital_type] = v; });
  const warns = [];
  if (latest.blood_pressure) {
    const s = parseFloat(latest.blood_pressure.value1), d = parseFloat(latest.blood_pressure.value2);
    if (s >= 140 || d >= 90) warns.push(`Blood pressure is high (${s}/${d} mmHg). Please consult your doctor.`);
    else if (s >= 130)       warns.push(`Blood pressure slightly elevated (${s}/${d} mmHg). Monitor closely.`);
  }
  if (latest.blood_sugar) {
    const sg = parseFloat(latest.blood_sugar.value1);
    if (sg > 200) warns.push(`Blood sugar is very high (${sg} mg/dL). Medical attention recommended.`);
    else if (sg < 70) warns.push(`Blood sugar is low (${sg} mg/dL). Consider having a snack.`);
  }
  if (warns.length > 0) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">⚠️</span><div><strong>Health Alert</strong><br>${warns.join('<br>')}</div></div>`;
  } else { el.innerHTML = ''; }
}

// ── Health Score ──────────────────────────────────────────────
async function loadHealthScore() {
  const el = document.getElementById('score-container');
  el.innerHTML = `<div class="empty-state" style="padding:80px 0"><div class="empty-icon">⏳</div><div class="empty-title">Calculating your health score...</div></div>`;
  try {
    const d = await api('GET', '/api/healthscore');
    const { score, grade, gradeColor, summary, breakdown: b, warnings, advice } = d;
    const circumference = 2 * Math.PI * 44;
    const offset = circumference - (score / 100) * circumference;

    const bpVal    = b.bp.status    === 'Not Recorded' ? 'Not recorded' : `${b.bp.sys||'–'}/${b.bp.dia||'–'} mmHg`;
    const sgVal    = b.sugar.status === 'Not Recorded' ? 'Not recorded' : `${b.sugar.value||'–'} mg/dL`;
    const bmiVal   = b.bmi.value   ? `BMI ${b.bmi.value}` : 'Set height in profile';
    const adherVal = b.adherence.percent !== null ? `${b.adherence.percent}% (${b.adherence.taken}/${b.adherence.total} doses)` : 'No logs yet';

    const gradeColors = { A:'#10b981', B:'#3b82f6', C:'#f59e0b', D:'#ef4444' };
    const gc = gradeColors[grade] || '#6366f1';

    el.innerHTML = `
      <div class="score-hero">
        <div class="score-hero-left">
          <h2>Your Health Score</h2>
          <p>${summary}</p>
          <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">
            ${warnings.map(w => `<span style="background:rgba(255,255,255,0.15);padding:4px 12px;border-radius:20px;font-size:12px">⚠️ ${w}</span>`).join('')}
          </div>
        </div>
        <div class="score-ring">
          <svg viewBox="0 0 100 100" width="110" height="110">
            <circle class="score-ring-track" cx="50" cy="50" r="44"/>
            <circle class="score-ring-fill" cx="50" cy="50" r="44" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" stroke="${gc}"/>
          </svg>
          <div class="score-ring-text">
            <div class="score-ring-num" style="color:${gc}">${score}</div>
            <div class="score-ring-label">Grade <strong style="color:${gc}">${grade}</strong></div>
          </div>
        </div>
      </div>

      <div class="score-breakdown">
        ${scoreFactorHTML('🩸', 'Blood Pressure', bpVal, b.bp.status)}
        ${scoreFactorHTML('🍬', 'Blood Sugar',    sgVal,   b.sugar.status)}
        ${scoreFactorHTML('⚖️', 'BMI / Weight',   bmiVal,  b.bmi.status)}
        ${scoreFactorHTML('💊', 'Med Adherence',  adherVal, b.adherence.status)}
      </div>

      <div class="advice-section">
        <h3>💡 Personalized Recommendations</h3>
        ${advice.map(a => `<div class="advice-item"><div class="advice-dot"></div><span>${a}</span></div>`).join('')}
      </div>`;
  } catch(e) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-title">Could not calculate score</div><div class="empty-sub">Please make sure you have recorded some vitals first</div></div>`;
  }
}

function scoreFactorHTML(icon, label, val, status) {
  const cls = { Normal:'sf-normal', Elevated:'sf-elevated', 'High-1':'sf-high', 'High-2':'sf-high', Low:'sf-low', Obese:'sf-high', Overweight:'sf-elevated', Underweight:'sf-low', Excellent:'sf-normal', Good:'sf-normal', Poor:'sf-high', 'Pre-Diabetic':'sf-elevated' }[status] || '';
  return `<div class="score-factor"><div class="score-factor-icon">${icon}</div><div class="score-factor-label">${label}</div><div class="score-factor-val">${val}</div><div class="score-factor-status ${cls}">${status || '—'}</div></div>`;
}

// ── Trends ────────────────────────────────────────────────────
async function loadTrends(days, btn) {
  currentTrendDays = days;
  if (btn) {
    document.querySelectorAll('#page-trends .filter-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  try {
    const data = await api('GET', `/api/healthscore/trends?days=${days}`);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? '#334155' : '#f1f5f9';
    const tickColor = isDark ? '#64748b' : '#94a3b8';

    const fmt = d => new Date(d).toLocaleDateString('en-IN', { month:'short', day:'numeric' });
    const chartDefs = [
      { id:'ch-bp',     labels:data.bp.map(d=>fmt(d.date)),    sets:[{label:'Systolic', data:data.bp.map(d=>Math.round(d.sys)), color:'#ef4444'},{label:'Diastolic', data:data.bp.map(d=>Math.round(d.dia)), color:'#f97316'}] },
      { id:'ch-sugar',  labels:data.sugar.map(d=>fmt(d.date)), sets:[{label:'Blood Sugar', data:data.sugar.map(d=>+parseFloat(d.value).toFixed(1)), color:'#8b5cf6', fill:true}] },
      { id:'ch-weight', labels:data.weight.map(d=>fmt(d.date)),sets:[{label:'Weight (kg)', data:data.weight.map(d=>+parseFloat(d.value).toFixed(1)), color:'#3b82f6', fill:true}] },
      { id:'ch-hr',     labels:data.hr.map(d=>fmt(d.date)),    sets:[{label:'Heart Rate', data:data.hr.map(d=>Math.round(d.value)), color:'#10b981', fill:true}] },
    ];

    chartDefs.forEach(({ id, labels, sets }) => {
      if (activeCharts[id]) activeCharts[id].destroy();
      const ctx = document.getElementById(id).getContext('2d');
      activeCharts[id] = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: sets.map(s => ({
            label: s.label, data: s.data,
            borderColor: s.color, borderWidth: 2,
            backgroundColor: s.fill ? s.color + '18' : 'transparent',
            fill: !!s.fill, tension: 0.4,
            pointBackgroundColor: s.color, pointRadius: 4, pointHoverRadius: 6,
          }))
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color:tickColor, font:{size:12}, boxWidth:12 } } },
          scales: {
            x: { ticks:{color:tickColor,font:{size:11}}, grid:{color:gridColor} },
            y: { ticks:{color:tickColor,font:{size:11}}, grid:{color:gridColor}, beginAtZero:false }
          }
        }
      });
    });
  } catch(e) { console.error('Trends error:', e); }
}

// ── Medications ───────────────────────────────────────────────
async function loadMedications() {
  const el = document.getElementById('med-grid');
  el.innerHTML = '<div style="grid-column:1/-1;padding:24px;color:var(--text-muted)">Loading...</div>';
  try {
    const meds = await api('GET', '/api/medications');
    if (!meds.length) {
      el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">💊</div><div class="empty-title">No medications added yet</div><div class="empty-sub">Click "+ Add Medication" to get started</div></div>`;
      return;
    }
    el.innerHTML = meds.map(m => `
      <div class="med-card ${m.is_active ? '' : 'inactive'}">
        <div class="med-card-top">
          <div class="med-name">${escHtml(m.name)}</div>
          <span class="badge ${m.is_active ? 'badge-green' : 'badge-gray'}">${m.is_active ? 'Active' : 'Inactive'}</span>
        </div>
        <div class="med-pills">
          <span class="med-pill">💊 ${escHtml(m.dosage)}</span>
          <span class="med-pill">🔄 ${escHtml(m.frequency)}</span>
          <span class="med-pill">⏰ ${escHtml(m.time_of_day)}</span>
          ${m.start_date ? `<span class="med-pill">📅 From ${fmtDate(m.start_date)}</span>` : ''}
        </div>
        ${m.notes ? `<div class="med-notes">${escHtml(m.notes)}</div>` : ''}
        <div class="med-actions">
          <button class="btn btn-sm btn-success" onclick="openLogModal(${m.id},'${escHtml(m.name)}')">Log</button>
          <button class="btn btn-sm btn-outline" onclick="editMed(${m.id})">Edit</button>
          <button class="btn btn-sm btn-danger"  onclick="deleteMed(${m.id})">Delete</button>
        </div>
      </div>`).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">❌</div><div class="empty-title">Failed to load medications</div></div>'; }
}

function openMedModal(prefill = {}) {
  document.getElementById('med-id').value    = '';
  document.getElementById('med-name').value  = '';
  document.getElementById('med-dosage').value= '';
  document.getElementById('med-notes').value = '';
  document.getElementById('med-start').value = new Date().toISOString().split('T')[0];
  document.getElementById('med-end').value   = '';
  document.getElementById('med-modal-title').textContent = 'Add Medication';
  openModal('med-modal');
}

async function saveMedication() {
  const id = document.getElementById('med-id').value;
  const body = {
    name:        document.getElementById('med-name').value.trim(),
    dosage:      document.getElementById('med-dosage').value.trim(),
    frequency:   document.getElementById('med-freq').value,
    time_of_day: document.getElementById('med-time').value,
    start_date:  document.getElementById('med-start').value,
    end_date:    document.getElementById('med-end').value || null,
    notes:       document.getElementById('med-notes').value.trim(),
    is_active:   1,
  };
  if (!body.name || !body.dosage || !body.start_date) { showToast('Name, dosage and start date are required', 'error'); return; }
  try {
    await api(id ? 'PATCH' : 'POST', id ? `/api/medications/${id}` : '/api/medications', body);
    showToast(id ? 'Medication updated!' : 'Medication added!', 'success');
    closeModal('med-modal');
    loadMedications();
  } catch(e) { showToast(e.message, 'error'); }
}

async function editMed(id) {
  try {
    const meds = await api('GET', '/api/medications');
    const m = meds.find(x => x.id === id); if (!m) return;
    document.getElementById('med-id').value    = m.id;
    document.getElementById('med-name').value  = m.name;
    document.getElementById('med-dosage').value= m.dosage;
    document.getElementById('med-freq').value  = m.frequency;
    document.getElementById('med-time').value  = m.time_of_day;
    document.getElementById('med-start').value = m.start_date?.split('T')[0] || '';
    document.getElementById('med-end').value   = m.end_date?.split('T')[0] || '';
    document.getElementById('med-notes').value = m.notes || '';
    document.getElementById('med-modal-title').textContent = 'Edit Medication';
    openModal('med-modal');
  } catch(e) { showToast('Failed to load medication', 'error'); }
}

async function deleteMed(id) {
  if (!confirm('Are you sure you want to delete this medication?')) return;
  try { await api('DELETE', `/api/medications/${id}`); showToast('Medication deleted', 'success'); loadMedications(); }
  catch(e) { showToast(e.message, 'error'); }
}

// ── Vitals ────────────────────────────────────────────────────
const VITALS_META = {
  blood_pressure: { icon:'🩸', label:'Blood Pressure', unit:'mmHg' },
  heart_rate:     { icon:'❤️', label:'Heart Rate',     unit:'bpm' },
  blood_sugar:    { icon:'🍬', label:'Blood Sugar',    unit:'mg/dL' },
  weight:         { icon:'⚖️', label:'Weight',         unit:'kg' },
  temperature:    { icon:'🌡️', label:'Temperature',    unit:'°C' },
  oxygen_level:   { icon:'💨', label:'SpO2',           unit:'%' },
};
const vMeta = t => VITALS_META[t] || { icon:'📊', label:t, unit:'' };

function onVitalTypeChange() {
  const type = document.getElementById('v-type').value;
  const m    = vMeta(type);
  const isBP = type === 'blood_pressure';
  document.getElementById('v-unit').value         = m.unit;
  document.getElementById('v-label1').textContent = isBP ? 'Systolic (mmHg) *' : `Value (${m.unit}) *`;
  document.getElementById('v-row2').style.display = isBP ? 'grid' : 'none';
  document.getElementById('v-val1').placeholder   = isBP ? 'e.g. 120' : '';
}

function openVitalModal() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  document.getElementById('v-dt').value    = now.toISOString().slice(0,16);
  document.getElementById('v-val1').value  = '';
  document.getElementById('v-val2').value  = '';
  document.getElementById('v-notes').value = '';
  onVitalTypeChange();
  openModal('vital-modal');
}

async function loadVitals(filter = 'all') {
  const wrap = document.getElementById('vitals-table-wrap');
  try {
    const url    = filter === 'all' ? '/api/vitals' : `/api/vitals?type=${filter}`;
    const vitals = await api('GET', url);
    if (!vitals.length) {
      wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><div class="empty-title">No vitals recorded</div><div class="empty-sub">Click "+ Record Vital" to add your first entry</div></div>`;
      return;
    }
    wrap.innerHTML = `<table class="data-table">
      <thead><tr><th>Type</th><th>Value</th><th>Date & Time</th><th>Notes</th><th></th></tr></thead>
      <tbody>${vitals.map(v => {
        const { icon, label } = vMeta(v.vital_type);
        const val = v.vital_type === 'blood_pressure' ? `${v.value1}/${v.value2} ${v.unit}` : `${v.value1} ${v.unit}`;
        const dt  = new Date(v.recorded_at).toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
        return `<tr>
          <td><span style="font-size:16px">${icon}</span> <strong>${label}</strong></td>
          <td><strong style="font-size:15px;color:var(--primary)">${val}</strong></td>
          <td style="color:var(--text-muted)">${dt}</td>
          <td style="color:var(--text-muted);font-style:italic">${v.notes || '—'}</td>
          <td><button class="btn btn-sm btn-danger" onclick="deleteVital(${v.id})">Delete</button></td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;
  } catch(e) { wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-title">Failed to load vitals</div></div>'; }
}

async function saveVital() {
  const body = { vital_type:document.getElementById('v-type').value, value1:document.getElementById('v-val1').value, value2:document.getElementById('v-val2').value||null, unit:document.getElementById('v-unit').value, recorded_at:document.getElementById('v-dt').value, notes:document.getElementById('v-notes').value.trim() };
  if (!body.value1 || !body.recorded_at) { showToast('Value and date/time are required', 'error'); return; }
  try {
    await api('POST', '/api/vitals', body);
    showToast('Vital recorded!', 'success');
    closeModal('vital-modal');
    loadVitals(document.querySelector('[data-vfilter].active')?.dataset.vfilter || 'all');
  } catch(e) { showToast(e.message, 'error'); }
}

async function deleteVital(id) {
  if (!confirm('Delete this vital record?')) return;
  try { await api('DELETE', `/api/vitals/${id}`); showToast('Vital deleted', 'success'); loadVitals(document.querySelector('[data-vfilter].active')?.dataset.vfilter||'all'); }
  catch(e) { showToast(e.message, 'error'); }
}

// ── Goals ─────────────────────────────────────────────────────
async function loadGoals() {
  const el = document.getElementById('goals-grid');
  el.innerHTML = '<div style="grid-column:1/-1;padding:24px;color:var(--text-muted)">Loading...</div>';
  try {
    const goals = await api('GET', '/api/goals');
    if (!goals.length) {
      el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🎯</div><div class="empty-title">No goals set yet</div><div class="empty-sub">Set your first health goal to get started</div></div>`;
      return;
    }
    const statusBadge = { active:'badge-green', completed:'badge-blue', abandoned:'badge-gray' };
    el.innerHTML = goals.map(g => `
      <div class="goal-card">
        <div class="goal-top">
          <div class="goal-type-label">${escHtml(g.goal_type)}</div>
          <span class="badge ${statusBadge[g.status]||'badge-gray'}">${g.status}</span>
        </div>
        <div class="goal-desc">${escHtml(g.description)}</div>
        <div class="goal-meta">
          ${g.target_value ? `<div class="goal-meta-item">🎯 Target: ${escHtml(g.target_value)}</div>` : ''}
          ${g.target_date  ? `<div class="goal-meta-item">📅 ${fmtDate(g.target_date)}</div>` : ''}
        </div>
        <div style="display:flex;gap:7px">
          <button class="btn btn-sm btn-outline" onclick="editGoal(${g.id})">Edit</button>
          <button class="btn btn-sm btn-danger"  onclick="deleteGoal(${g.id})">Delete</button>
        </div>
      </div>`).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">❌</div><div class="empty-title">Failed to load goals</div></div>'; }
}

function openGoalModal() {
  document.getElementById('goal-id').value     = '';
  document.getElementById('goal-desc').value   = '';
  document.getElementById('goal-target').value = '';
  document.getElementById('goal-date').value   = '';
  document.getElementById('goal-status').value = 'active';
  document.getElementById('goal-modal-title').textContent = 'Add Health Goal';
  openModal('goal-modal');
}

async function saveGoal() {
  const id   = document.getElementById('goal-id').value;
  const body = { goal_type:document.getElementById('goal-type').value, description:document.getElementById('goal-desc').value.trim(), target_value:document.getElementById('goal-target').value.trim(), target_date:document.getElementById('goal-date').value||null, status:document.getElementById('goal-status').value };
  if (!body.description) { showToast('Description is required', 'error'); return; }
  try {
    await api(id ? 'PATCH' : 'POST', id ? `/api/goals/${id}` : '/api/goals', body);
    showToast(id ? 'Goal updated!' : 'Goal added!', 'success');
    closeModal('goal-modal');
    loadGoals();
  } catch(e) { showToast(e.message, 'error'); }
}

async function editGoal(id) {
  try {
    const goals = await api('GET', '/api/goals');
    const g = goals.find(x => x.id === id); if (!g) return;
    document.getElementById('goal-id').value     = g.id;
    document.getElementById('goal-type').value   = g.goal_type;
    document.getElementById('goal-desc').value   = g.description;
    document.getElementById('goal-target').value = g.target_value || '';
    document.getElementById('goal-date').value   = g.target_date?.split('T')[0] || '';
    document.getElementById('goal-status').value = g.status;
    document.getElementById('goal-modal-title').textContent = 'Edit Goal';
    openModal('goal-modal');
  } catch(e) { showToast('Failed to load goal', 'error'); }
}

async function deleteGoal(id) {
  if (!confirm('Delete this goal?')) return;
  try { await api('DELETE', `/api/goals/${id}`); showToast('Goal deleted', 'success'); loadGoals(); }
  catch(e) { showToast(e.message, 'error'); }
}

// ── Logs ──────────────────────────────────────────────────────
async function loadLogs() {
  const wrap = document.getElementById('logs-table-wrap');
  try {
    const logs = await api('GET', '/api/medications/logs');
    if (!logs.length) {
      wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><div class="empty-title">No activity logged yet</div><div class="empty-sub">Log your medication intake from the Medications page</div></div>`;
      return;
    }
    const statusStyle = { taken:'badge-green', missed:'badge-red', skipped:'badge-orange' };
    const statusIcon  = { taken:'✅', missed:'❌', skipped:'⏭️' };
    wrap.innerHTML = `<table class="data-table">
      <thead><tr><th>Medication</th><th>Dosage</th><th>Status</th><th>Date</th><th>Notes</th></tr></thead>
      <tbody>${logs.map(l => `<tr>
        <td><strong>${escHtml(l.med_name)}</strong></td>
        <td>${escHtml(l.dosage)}</td>
        <td><span class="badge ${statusStyle[l.status]||'badge-gray'}">${statusIcon[l.status]||''} ${l.status}</span></td>
        <td style="color:var(--text-muted)">${fmtDate(l.log_date)}</td>
        <td style="color:var(--text-muted);font-style:italic">${l.notes||'—'}</td>
      </tr>`).join('')}</tbody>
    </table>`;
  } catch(e) { wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-title">Failed to load logs</div></div>'; }
}

function openLogModal(medId, medName) {
  document.getElementById('log-med-id').value   = medId;
  document.getElementById('log-med-name').textContent = medName;
  document.getElementById('log-date').value     = new Date().toISOString().split('T')[0];
  document.getElementById('log-status').value   = 'taken';
  document.getElementById('log-notes').value    = '';
  document.querySelectorAll('.log-status-btn').forEach(b => b.className = 'log-status-btn');
  document.querySelector('.log-status-btn').classList.add('sel-taken');
  openModal('log-modal');
}

function setLogStatus(status, btn) {
  document.getElementById('log-status').value = status;
  document.querySelectorAll('.log-status-btn').forEach(b => b.className = 'log-status-btn');
  btn.classList.add(`sel-${status}`);
}

async function submitLog() {
  const body = { medication_id:document.getElementById('log-med-id').value, status:document.getElementById('log-status').value, log_date:document.getElementById('log-date').value, notes:document.getElementById('log-notes').value.trim() };
  try {
    await api('POST', '/api/medications/logs', body);
    showToast('Medication logged!', 'success');
    closeModal('log-modal');
    if (currentPage === 'dashboard') loadDashboard();
    if (currentPage === 'logs') loadLogs();
  } catch(e) { showToast(e.message, 'error'); }
}

// ── Modal Helpers ─────────────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', e => { if (e.target === o) o.classList.remove('active'); });
});

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = type === 'success' ? `✅ ${msg}` : type === 'error' ? `❌ ${msg}` : `ℹ️ ${msg}`;
  container.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3200);
}

// ── Utils ─────────────────────────────────────────────────────
function escHtml(str) { return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function fmtDate(d)   { if (!d) return ''; return new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }); }
