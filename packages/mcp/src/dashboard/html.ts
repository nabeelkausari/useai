export function getDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>UseAI — Local Dashboard</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #0f0e0c;
    --surface: #1a1816;
    --border: #2a2520;
    --amber: #d4a04a;
    --amber-dim: #b8892e;
    --text: #e8e0d4;
    --muted: #9a9082;
    --green: #6abf69;
    --red: #d45a5a;
    --blue: #5a9fd4;
    --purple: #a87fd4;
    --radius: 8px;
  }

  body {
    font-family: system-ui, -apple-system, sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.5;
    min-height: 100vh;
    padding: 24px 16px;
  }

  .container { max-width: 960px; margin: 0 auto; }

  /* Header */
  .header { margin-bottom: 32px; }
  .header h1 {
    font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
    font-size: 1.5rem;
    color: var(--amber);
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .header .subtitle {
    color: var(--muted);
    font-size: 0.85rem;
    margin-top: 2px;
  }

  /* Stats row */
  .stats-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 12px;
    margin-bottom: 28px;
  }
  .stat-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 16px;
  }
  .stat-card .label {
    font-size: 0.75rem;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 4px;
  }
  .stat-card .value {
    font-family: 'SF Mono', 'Fira Code', monospace;
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--amber);
  }
  .stat-card .unit {
    font-size: 0.8rem;
    color: var(--muted);
    font-weight: 400;
    margin-left: 4px;
  }

  /* Section */
  .section {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 20px;
    margin-bottom: 16px;
  }
  .section h2 {
    font-size: 0.85rem;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 16px;
    font-weight: 600;
  }

  /* Bar chart */
  .bar-row { margin-bottom: 10px; }
  .bar-row:last-child { margin-bottom: 0; }
  .bar-label {
    display: flex;
    justify-content: space-between;
    font-size: 0.82rem;
    margin-bottom: 4px;
  }
  .bar-label .name {
    font-family: 'SF Mono', 'Fira Code', monospace;
    color: var(--text);
  }
  .bar-label .hours {
    color: var(--muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
  }
  .bar-track {
    height: 8px;
    background: var(--bg);
    border-radius: 4px;
    overflow: hidden;
  }
  .bar-fill {
    height: 100%;
    background: var(--amber);
    border-radius: 4px;
    transition: width 0.6s ease;
  }

  /* Milestones */
  .milestone-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  .milestone-item:last-child { border-bottom: none; }
  .milestone-title-block {
    flex: 1;
    min-width: 0;
  }
  .milestone-title {
    font-size: 0.88rem;
    color: var(--text);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .milestone-title .title-text {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .milestone-public-title {
    font-size: 0.75rem;
    color: var(--muted);
    margin-top: 2px;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .milestone-public-title .globe-icon {
    opacity: 0.5;
    flex-shrink: 0;
  }
  .private-icon {
    flex-shrink: 0;
    color: var(--amber-dim);
    opacity: 0.7;
  }
  .project-tag {
    font-size: 0.68rem;
    padding: 1px 6px;
    border-radius: 3px;
    background: #252520;
    color: var(--amber-dim);
    font-family: 'SF Mono', 'Fira Code', monospace;
    flex-shrink: 0;
    white-space: nowrap;
  }
  .milestone-meta {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-shrink: 0;
  }
  .badge {
    font-size: 0.7rem;
    padding: 2px 8px;
    border-radius: 4px;
    font-family: 'SF Mono', 'Fira Code', monospace;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    font-weight: 600;
  }
  .badge-feature { background: #2a3520; color: var(--green); }
  .badge-bugfix { background: #3a2020; color: var(--red); }
  .badge-refactor { background: #202a3a; color: var(--blue); }
  .badge-test { background: #2a2035; color: var(--purple); }
  .badge-docs { background: #2a2820; color: #c4a854; }
  .badge-setup { background: #252520; color: #b0a070; }
  .badge-deployment { background: #202525; color: #70b0a0; }
  .badge-other { background: #252525; color: var(--muted); }
  .complexity {
    font-size: 0.7rem;
    color: var(--muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
  }
  .milestone-duration {
    font-size: 0.7rem;
    color: var(--muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
    white-space: nowrap;
  }
  .milestone-date {
    font-size: 0.72rem;
    color: var(--muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
    white-space: nowrap;
  }

  /* Sync section */
  .sync-section { text-align: center; padding: 24px; }
  .sync-btn {
    background: var(--amber);
    color: var(--bg);
    border: none;
    padding: 10px 28px;
    border-radius: var(--radius);
    font-weight: 600;
    font-size: 0.9rem;
    cursor: pointer;
    font-family: system-ui, sans-serif;
    transition: opacity 0.15s;
  }
  .sync-btn:hover { opacity: 0.85; }
  .sync-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .sync-status {
    margin-top: 10px;
    font-size: 0.82rem;
    color: var(--muted);
  }
  .sync-result {
    margin-top: 8px;
    font-size: 0.82rem;
  }
  .sync-result.success { color: var(--green); }
  .sync-result.error { color: var(--red); }

  .setup-msg {
    text-align: center;
    padding: 20px;
    color: var(--muted);
    font-size: 0.88rem;
  }
  .setup-msg a {
    color: var(--amber);
    text-decoration: underline;
  }

  /* Login form */
  .login-form {
    max-width: 320px;
    margin: 0 auto;
    text-align: center;
  }
  .login-form h3 {
    font-size: 0.95rem;
    color: var(--text);
    margin-bottom: 4px;
    font-weight: 600;
  }
  .login-form .login-sub {
    font-size: 0.8rem;
    color: var(--muted);
    margin-bottom: 16px;
  }
  .login-input {
    width: 100%;
    padding: 10px 12px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text);
    font-size: 0.88rem;
    font-family: system-ui, sans-serif;
    outline: none;
    margin-bottom: 10px;
  }
  .login-input:focus { border-color: var(--amber); }
  .login-input::placeholder { color: #5a5248; }
  .login-input.otp-input {
    text-align: center;
    font-family: 'SF Mono', 'Fira Code', monospace;
    font-size: 1.2rem;
    letter-spacing: 6px;
  }
  .login-btn {
    width: 100%;
    padding: 10px;
    background: var(--amber);
    color: var(--bg);
    border: none;
    border-radius: var(--radius);
    font-weight: 600;
    font-size: 0.88rem;
    cursor: pointer;
    font-family: system-ui, sans-serif;
    transition: opacity 0.15s;
  }
  .login-btn:hover { opacity: 0.85; }
  .login-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .login-msg {
    margin-top: 10px;
    font-size: 0.8rem;
  }
  .login-msg.error { color: var(--red); }
  .login-msg.success { color: var(--green); }
  .login-msg.dim { color: var(--muted); }
  .login-link {
    background: none;
    border: none;
    color: var(--amber);
    cursor: pointer;
    font-size: 0.8rem;
    font-family: system-ui, sans-serif;
    text-decoration: underline;
    padding: 0;
    margin-top: 6px;
  }

  .empty {
    text-align: center;
    color: var(--muted);
    padding: 20px;
    font-size: 0.85rem;
  }

  @media (max-width: 500px) {
    body { padding: 16px 10px; }
    .stats-row { grid-template-columns: repeat(2, 1fr); }
    .milestone-meta { flex-direction: column; gap: 4px; align-items: flex-end; }
  }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>UseAI</h1>
    <div class="subtitle">Local Dashboard</div>
  </div>

  <div class="stats-row" id="stats-row">
    <div class="stat-card"><div class="label">Total Hours</div><div class="value" id="stat-hours">-</div></div>
    <div class="stat-card"><div class="label">Sessions</div><div class="value" id="stat-sessions">-</div></div>
    <div class="stat-card"><div class="label">Current Streak</div><div class="value" id="stat-streak">-<span class="unit">days</span></div></div>
    <div class="stat-card"><div class="label">Files Touched</div><div class="value" id="stat-files">-</div></div>
  </div>

  <div class="section" id="clients-section" style="display:none">
    <h2>Tools / Clients</h2>
    <div id="clients-bars"></div>
  </div>

  <div class="section" id="languages-section" style="display:none">
    <h2>Languages</h2>
    <div id="languages-bars"></div>
  </div>

  <div class="section" id="tasks-section" style="display:none">
    <h2>Task Types</h2>
    <div id="tasks-bars"></div>
  </div>

  <div class="section" id="milestones-section" style="display:none">
    <h2>Recent Milestones</h2>
    <div id="milestones-list"></div>
  </div>

  <div class="section" id="sync-section" style="display:none"></div>
</div>

<script>
(function() {
  const API = '';

  function animateCounter(el, target, decimals) {
    if (decimals === undefined) decimals = 0;
    var start = 0;
    var duration = 600;
    var startTime = null;
    function step(ts) {
      if (!startTime) startTime = ts;
      var progress = Math.min((ts - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = start + (target - start) * eased;
      el.textContent = decimals > 0 ? current.toFixed(decimals) : Math.round(current);
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function formatHours(seconds) {
    var h = seconds / 3600;
    return h < 0.1 ? h.toFixed(2) : h.toFixed(1);
  }

  function renderBars(containerId, data) {
    var container = document.getElementById(containerId);
    if (!container) return;
    var entries = Object.entries(data).sort(function(a, b) { return b[1] - a[1]; });
    if (entries.length === 0) { container.innerHTML = '<div class="empty">No data yet</div>'; return; }
    var max = entries[0][1];
    container.innerHTML = entries.map(function(e) {
      var pct = max > 0 ? (e[1] / max * 100) : 0;
      return '<div class="bar-row">' +
        '<div class="bar-label"><span class="name">' + escapeHtml(e[0]) + '</span><span class="hours">' + formatHours(e[1]) + 'h</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
        '</div>';
    }).join('');
  }

  function badgeClass(cat) {
    var map = { feature: 'feature', bugfix: 'bugfix', refactor: 'refactor', test: 'test', docs: 'docs', setup: 'setup', deployment: 'deployment' };
    return 'badge badge-' + (map[cat] || 'other');
  }

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function fmtDuration(mins) {
    if (!mins || mins <= 0) return '';
    if (mins < 60) return mins + 'm';
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return m > 0 ? h + 'h ' + m + 'm' : h + 'h';
  }

  function renderMilestones(milestones) {
    var section = document.getElementById('milestones-section');
    var list = document.getElementById('milestones-list');
    if (!milestones || milestones.length === 0) {
      section.style.display = 'block';
      list.innerHTML = '<div class="empty">No milestones recorded yet</div>';
      return;
    }
    section.style.display = 'block';
    var recent = milestones.slice(-20).reverse();
    var lockSvg = '<svg class="private-icon" width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M4 7V5a4 4 0 118 0v2h1a1 1 0 011 1v6a1 1 0 01-1 1H3a1 1 0 01-1-1V8a1 1 0 011-1h1zm2-2v2h4V5a2 2 0 10-4 0z"/></svg>';
    var globeSvg = '<svg class="globe-icon" width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0a8 8 0 100 16A8 8 0 008 0zm5.3 5H11a13 13 0 00-1-3.2A6 6 0 0113.3 5zM8 1.5c.7.9 1.2 2.1 1.5 3.5h-3C6.8 3.6 7.3 2.4 8 1.5zM1.5 9a6 6 0 010-2h2.6a14 14 0 000 2H1.5zM2.7 11H5a13 13 0 001 3.2A6 6 0 012.7 11zM5 11h6a11 11 0 01-1.5 3.5c-.3.4-.7.7-1.1.9a6 6 0 01-1.9-1c-.4-.5-.7-1-.9-1.5-.2-.5-.4-1.2-.6-1.9zm6.9 0h2.4a6 6 0 01-3.3 3.2c.5-.9.8-2 1-3.2zm2.6-2h-2.6a14 14 0 000-2h2.6a6 6 0 010 2zM5.1 7a12 12 0 000 2H11a12 12 0 000-2H5.1zM6 1.8A6 6 0 012.7 5H5a13 13 0 011-3.2z"/></svg>';
    list.innerHTML = recent.map(function(m) {
      var date = '';
      if (m.created_at) {
        var d = new Date(m.created_at);
        if (!isNaN(d.getTime())) {
          date = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
        } else {
          date = m.created_at.slice(0, 10);
        }
      }
      var dur = fmtDuration(m.duration_minutes);
      var hasPrivate = !!m.private_title;
      var displayTitle = hasPrivate ? m.private_title : m.title;
      var projectTag = m.project ? '<span class="project-tag">' + escapeHtml(m.project) + '</span>' : '';
      var titleLine = '<div class="milestone-title">' +
        (hasPrivate ? lockSvg : '') +
        '<span class="title-text">' + escapeHtml(displayTitle) + '</span>' +
        projectTag +
      '</div>';
      var publicLine = hasPrivate
        ? '<div class="milestone-public-title">' + globeSvg + escapeHtml(m.title) + '</div>'
        : '';
      return '<div class="milestone-item">' +
        '<div class="milestone-title-block">' + titleLine + publicLine + '</div>' +
        '<div class="milestone-meta">' +
          '<span class="' + badgeClass(m.category) + '">' + escapeHtml(m.category) + '</span>' +
          (m.complexity ? '<span class="complexity">' + escapeHtml(m.complexity) + '</span>' : '') +
          (dur ? '<span class="milestone-duration">' + dur + '</span>' : '') +
          '<span class="milestone-date">' + escapeHtml(date) + '</span>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  var loginEmail = '';

  function renderSync(config) {
    var section = document.getElementById('sync-section');
    if (!config) { section.style.display = 'none'; return; }
    section.style.display = 'block';

    if (config.authenticated) {
      var lastSync = config.last_sync_at ? 'Last sync: ' + config.last_sync_at : 'Never synced';
      section.innerHTML = '<div class="sync-section">' +
        '<h2 style="font-size:0.85rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:12px;font-weight:600;">Sync</h2>' +
        '<div class="sync-status" id="sync-status" style="margin-bottom:12px;">Logged in as <strong>' + escapeHtml(config.email || '') + '</strong></div>' +
        '<button class="sync-btn" id="sync-btn">Sync to useai.dev</button>' +
        '<div class="sync-status" id="sync-time">' + escapeHtml(lastSync) + '</div>' +
        '<div class="sync-result" id="sync-result"></div>' +
      '</div>';
      document.getElementById('sync-btn').addEventListener('click', doSync);
    } else {
      renderLoginForm();
    }
  }

  function renderLoginForm() {
    var section = document.getElementById('sync-section');
    section.innerHTML = '<div class="login-form" id="login-form">' +
      '<h3>Sign in to sync</h3>' +
      '<div class="login-sub">Sync sessions & milestones to useai.dev</div>' +
      '<input class="login-input" id="login-email" type="email" placeholder="you@email.com" autocomplete="email">' +
      '<button class="login-btn" id="login-send-btn">Send verification code</button>' +
      '<div class="login-msg" id="login-msg"></div>' +
    '</div>';
    document.getElementById('login-send-btn').addEventListener('click', sendOtp);
    document.getElementById('login-email').addEventListener('keydown', function(e) {
      if (e.key === 'Enter') sendOtp();
    });
  }

  function renderOtpForm() {
    var section = document.getElementById('sync-section');
    section.innerHTML = '<div class="login-form" id="otp-form">' +
      '<h3>Check your email</h3>' +
      '<div class="login-sub">Enter the 6-digit code sent to ' + escapeHtml(loginEmail) + '</div>' +
      '<input class="login-input otp-input" id="login-otp" type="text" maxlength="6" placeholder="000000" inputmode="numeric" autocomplete="one-time-code">' +
      '<button class="login-btn" id="login-verify-btn">Verify</button>' +
      '<div class="login-msg" id="login-msg"></div>' +
      '<button class="login-link" id="login-resend">Resend code</button>' +
    '</div>';
    document.getElementById('login-verify-btn').addEventListener('click', verifyOtp);
    document.getElementById('login-resend').addEventListener('click', function() { sendOtp(); });
    document.getElementById('login-otp').addEventListener('keydown', function(e) {
      if (e.key === 'Enter') verifyOtp();
    });
    document.getElementById('login-otp').focus();
  }

  function sendOtp() {
    var emailEl = document.getElementById('login-email');
    var msg = document.getElementById('login-msg');
    var btn = document.getElementById('login-send-btn') || document.getElementById('login-resend');
    var email = emailEl ? emailEl.value.trim() : loginEmail;

    if (!email || email.indexOf('@') === -1) {
      msg.textContent = 'Please enter a valid email';
      msg.className = 'login-msg error';
      return;
    }

    loginEmail = email;
    if (btn) { btn.disabled = true; btn.textContent = btn.id === 'login-resend' ? 'Sending...' : 'Sending code...'; }

    fetch(API + '/api/local/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email }),
    })
      .then(function(r) { return r.json().then(function(d) { return { ok: r.ok, data: d }; }); })
      .then(function(res) {
        if (!res.ok) {
          msg.textContent = res.data.message || 'Failed to send code';
          msg.className = 'login-msg error';
          if (btn) { btn.disabled = false; btn.textContent = 'Send verification code'; }
          return;
        }
        renderOtpForm();
      })
      .catch(function(err) {
        msg.textContent = 'Error: ' + err.message;
        msg.className = 'login-msg error';
        if (btn) { btn.disabled = false; btn.textContent = 'Send verification code'; }
      });
  }

  function verifyOtp() {
    var otpEl = document.getElementById('login-otp');
    var msg = document.getElementById('login-msg');
    var btn = document.getElementById('login-verify-btn');
    var code = otpEl ? otpEl.value.trim() : '';

    if (!/^\d{6}$/.test(code)) {
      msg.textContent = 'Please enter the 6-digit code';
      msg.className = 'login-msg error';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Verifying...';
    msg.textContent = '';

    fetch(API + '/api/local/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: loginEmail, code: code }),
    })
      .then(function(r) { return r.json().then(function(d) { return { ok: r.ok, data: d }; }); })
      .then(function(res) {
        if (!res.ok) {
          msg.textContent = res.data.message || 'Invalid code';
          msg.className = 'login-msg error';
          btn.disabled = false;
          btn.textContent = 'Verify';
          return;
        }
        // Success — reload config and re-render sync section
        msg.textContent = 'Logged in!';
        msg.className = 'login-msg success';
        setTimeout(function() { loadAll(); }, 500);
      })
      .catch(function(err) {
        msg.textContent = 'Error: ' + err.message;
        msg.className = 'login-msg error';
        btn.disabled = false;
        btn.textContent = 'Verify';
      });
  }

  function doSync() {
    var btn = document.getElementById('sync-btn');
    var result = document.getElementById('sync-result');
    var timeEl = document.getElementById('sync-time');
    btn.disabled = true;
    btn.textContent = 'Syncing...';
    result.textContent = '';
    result.className = 'sync-result';

    fetch(API + '/api/local/sync', { method: 'POST' })
      .then(function(r) { return r.json(); })
      .then(function(data) {
        btn.disabled = false;
        btn.textContent = 'Sync to useai.dev';
        if (data.success) {
          result.textContent = 'Synced successfully';
          result.className = 'sync-result success';
          if (data.last_sync_at && timeEl) timeEl.textContent = 'Last sync: ' + data.last_sync_at;
        } else {
          result.textContent = 'Sync failed: ' + (data.error || 'Unknown error');
          result.className = 'sync-result error';
        }
      })
      .catch(function(err) {
        btn.disabled = false;
        btn.textContent = 'Sync to useai.dev';
        result.textContent = 'Sync failed: ' + err.message;
        result.className = 'sync-result error';
      });
  }

  function loadAll() {
    fetch(API + '/api/local/stats')
      .then(function(r) { return r.json(); })
      .then(function(stats) {
        animateCounter(document.getElementById('stat-hours'), stats.totalHours, 1);
        animateCounter(document.getElementById('stat-sessions'), stats.totalSessions);
        var streakEl = document.getElementById('stat-streak');
        streakEl.innerHTML = '';
        var numSpan = document.createElement('span');
        streakEl.appendChild(numSpan);
        animateCounter(numSpan, stats.currentStreak);
        var unitSpan = document.createElement('span');
        unitSpan.className = 'unit';
        unitSpan.textContent = ' days';
        streakEl.appendChild(unitSpan);
        animateCounter(document.getElementById('stat-files'), stats.filesTouched || 0);

        if (Object.keys(stats.byClient || {}).length > 0) {
          document.getElementById('clients-section').style.display = 'block';
          renderBars('clients-bars', stats.byClient);
        }
        if (Object.keys(stats.byLanguage || {}).length > 0) {
          document.getElementById('languages-section').style.display = 'block';
          renderBars('languages-bars', stats.byLanguage);
        }
        if (Object.keys(stats.byTaskType || {}).length > 0) {
          document.getElementById('tasks-section').style.display = 'block';
          renderBars('tasks-bars', stats.byTaskType);
        }
      })
      .catch(function() {});

    fetch(API + '/api/local/milestones')
      .then(function(r) { return r.json(); })
      .then(function(data) { renderMilestones(data); })
      .catch(function() {});

    fetch(API + '/api/local/config')
      .then(function(r) { return r.json(); })
      .then(function(data) { renderSync(data); })
      .catch(function() {});
  }

  loadAll();
  setInterval(loadAll, 30000);
})();
</script>
</body>
</html>`;
}
