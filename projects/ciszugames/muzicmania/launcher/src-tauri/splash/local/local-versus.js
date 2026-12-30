/* MuzicMania Offline · Versus 1v1 local (mismo equipo, sin red). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var shell = window.MuzicLocalShell;
  var H = window.MuzicGameHelpers;

  var selectedTrack = null;
  var selectedDifficulty = 'Normal';
  var running = false;
  var paused = false;
  var countdownActive = false;
  var finished = false;
  var audio = null;
  var raf = 0;
  var p1 = null;
  var p2 = null;
  var startTime = 0;
  var pausedTotal = 0;
  var pausedAt = 0;
  var countdownTimer = null;
  var countdownToken = 0;
  var lanesDown = { 1: [false, false, false, false], 2: [false, false, false, false] };
  var laneFlash = { 1: [0, 0, 0, 0], 2: [0, 0, 0, 0] };
  var pressFx = { 1: [], 2: [] };
  var missAnim = { 1: [], 2: [] };
  var flashes = { 1: null, 2: null };

  function T(key, fallback, vars) {
    try {
      if (window.MuzicLocalI18n && typeof window.MuzicLocalI18n.t === 'function') {
        var value = window.MuzicLocalI18n.t(key, vars);
        if (value && value !== key) return value;
      }
    } catch (e) {}
    return fallback != null ? fallback : key;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function formatNumber(n) { return H && H.formatNumber ? H.formatNumber(n) : Number(n || 0).toLocaleString('en-US'); }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function rgba(hex, alpha) {
    var clean = String(hex || '#68cfff').replace('#', '');
    if (clean.length === 3) clean = clean.split('').map(function (c) { return c + c; }).join('');
    var num = parseInt(clean, 16);
    if (!isFinite(num)) return 'rgba(104,207,255,' + alpha + ')';
    return 'rgba(' + ((num >> 16) & 255) + ',' + ((num >> 8) & 255) + ',' + (num & 255) + ',' + alpha + ')';
  }
  function formatTime(seconds) {
    var safe = Math.max(0, Math.floor(Number(seconds) || 0));
    return Math.floor(safe / 60) + ':' + String(safe % 60).padStart(2, '0');
  }
  function difficultyInfo(diff) { return H ? H.difficultyInfo(diff) : { name: diff, icon: 'i-diff-normal', color: '#68cfff' }; }
  function difficultyLabel(diff) { return H ? H.difficultyLabel(diff) : String(diff || 'Normal'); }
  function complexityForTrack(track) { return H ? H.complexityForTrack(track) : 'normal'; }
  function complexityLabel(complexity) { return H ? H.complexityLabel(complexity) : complexity; }
  function notesForTrack(track, difficulty) {
    var notes = H ? H.getChartForTrack(track, difficulty) : [];
    var offset = Number(track && track.offset != null ? track.offset : (track && track.chart && track.chart.offset) || 0) || 0;
    offset = clamp(offset, -30, 30);
    return notes.map(function (note) {
      var out = { time: Math.max(0, note.time + offset), lane: note.lane, type: note.type };
      if (note.type === 'hold' && note.endTime) out.endTime = Math.max(out.time + 0.05, note.endTime + offset);
      return out;
    }).sort(function (a, b) { return a.time - b.time || a.lane - b.lane; });
  }

  /* ── Audio / volumen maestro ────────────────────────────── */
  function effectiveVolume() {
    var base = typeof window.musicVolume === 'number' ? window.musicVolume : 0.8;
    var factor = typeof window.masterVolumeFactor === 'function' ? window.masterVolumeFactor() : 1;
    return clamp(base * factor, 0, 1);
  }
  function refreshAudio() {
    if (audio) audio.volume = effectiveVolume();
  }

  /* ── Lobby ──────────────────────────────────────────────── */
  function getControlsSafe() {
    if (shell && typeof shell.getControls === 'function') return shell.getControls();
    return { j1: ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'], j2: ['d', 'f', 'j', 'k'] };
  }
  function keyDisplay(value) {
    var map = { arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→' };
    var lowered = String(value || '').toLowerCase();
    return map[lowered] || String(value || '').toUpperCase();
  }
  function refreshControls() {
    var controls = getControlsSafe();
    var j1 = controls.j1.map(keyDisplay).join(' ');
    var j2 = controls.j2.map(keyDisplay).join(' ');
    if ($('vs-p1-keys')) $('vs-p1-keys').textContent = j1;
    if ($('vs-p2-keys')) $('vs-p2-keys').textContent = j2;
    if ($('versus-hint')) $('versus-hint').textContent = T('versus.controlsHint', 'J1: {j1} · J2: {j2} · Esc pausa', { j1: j1, j2: j2 });
  }
  function getLobbyOptions() {
    return {
      search: $('versus-search') ? $('versus-search').value : '',
      filterDiff: $('versus-filter-diff') ? $('versus-filter-diff').value : 'all',
      filterComplexity: $('versus-filter-complexity') ? $('versus-filter-complexity').value : 'all',
      filterOrigin: $('versus-filter-origin') ? $('versus-filter-origin').value : 'all',
      sort: $('versus-sort') ? $('versus-sort').value : 'default',
      difficulty: selectedDifficulty
    };
  }
  function trackCardHtml(track) {
    var best = H ? H.bestScore(track, selectedDifficulty) : 0;
    var origin = H ? H.trackOrigin(track) : (track.local ? 'local' : 'official');
    var diffKey = track.difficulty || 'Normal';
    var diff = difficultyInfo(diffKey);
    var complexity = complexityForTrack(track);
    var compIcon = complexity === 'easy' ? 'i-diff-easy' : complexity === 'hard' ? 'i-diff-hard' : 'i-diff-normal';
    var cover = track.cover
      ? '<span class="cover"><img src="' + escapeHtml(track.cover) + '" alt=""></span>'
      : '<span class="cover">♪</span>';
    return cover
      + '<span class="track-copy">'
      + '<span class="tname">' + escapeHtml(track.name) + '</span>'
      + '<span class="tmeta">' + escapeHtml(track.artist || 'Local') + ' · ' + Number(track.bpm || 120) + ' BPM · ' + formatTime(track.duration)
      + (track.audio ? '' : ' · ' + escapeHtml(T('solo.noAudio', 'Sin audio'))) + '</span>'
      + '<span class="track-badges">'
      + '<span class="track-badge diff ' + String(diffKey).toLowerCase() + '"><svg class="icon"><use href="#' + (diff.icon || 'i-diff-normal') + '"></use></svg>' + escapeHtml(difficultyLabel(diffKey)) + '</span>'
      + '<span class="track-badge comp ' + complexity + '"><svg class="icon"><use href="#' + compIcon + '"></use></svg>' + escapeHtml(complexityLabel(complexity)) + '</span>'
      + '<span class="track-badge origin ' + origin + '">' + escapeHtml(origin === 'local' ? T('solo.local', 'LOCAL') : T('solo.official', 'OFICIAL')) + '</span>'
      + '</span></span>'
      + '<span class="best">' + escapeHtml(T('solo.best', 'Mejor local')) + '<strong>' + (best ? formatNumber(best) : '—') + '</strong></span>';
  }
  function renderDifficultyButtons() {
    document.querySelectorAll('#versus-difficulty .vs-diff').forEach(function (button) {
      var diff = button.getAttribute('data-diff');
      var info = difficultyInfo(diff);
      if (H && typeof H.difficultyButtonHtml === 'function') button.innerHTML = H.difficultyButtonHtml(diff);
      button.style.setProperty('--accent', info.color || '#68cfff');
      button.classList.toggle('active', diff === selectedDifficulty);
    });
  }
  function renderLobby() {
    refreshControls();
    renderDifficultyButtons();
    var tracks = shell && typeof shell.getTracks === 'function' ? shell.getTracks() : [];
    var list = $('versus-track-list');
    if (!list) return;
    var visible = H ? H.filterAndSortTracks(tracks, getLobbyOptions()) : tracks.slice();
    if (!tracks.length) {
      list.innerHTML = '<p class="hint empty-list">' + escapeHtml(T('versus.empty', 'No hay pistas locales disponibles.')) + '</p>';
      if ($('versus-start')) $('versus-start').disabled = true;
      return;
    }
    if (!selectedTrack || tracks.indexOf(selectedTrack) === -1) selectedTrack = visible[0] || tracks[0];
    if (visible.indexOf(selectedTrack) === -1 && visible.length) selectedTrack = visible[0];
    list.innerHTML = '';
    if (!visible.length) {
      list.innerHTML = '<p class="hint empty-list">' + escapeHtml(T('solo.empty', 'No hay pistas que coincidan con tu búsqueda.')) + '</p>';
    }
    visible.forEach(function (track) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'track' + (selectedTrack && track.id === selectedTrack.id ? ' selected' : '');
      button.style.setProperty('--accent', track.color || '#68cfff');
      button.innerHTML = trackCardHtml(track);
      button.addEventListener('click', function () {
        selectedTrack = track;
        if (track.local && track.difficulty && H && H.difficultyInfo(track.difficulty)) selectedDifficulty = track.difficulty;
        renderLobby();
      });
      list.appendChild(button);
    });
    if ($('versus-start')) $('versus-start').disabled = !selectedTrack;
  }
  function applyNames() {
    var names = shell && typeof shell.getPlayerNames === 'function' ? shell.getPlayerNames() : null;
    if (!names) return;
    if ($('vs-p1-name')) $('vs-p1-name').textContent = names.p1;
    if ($('vs-p2-name')) $('vs-p2-name').textContent = names.p2;
    if ($('vs-p1-input')) $('vs-p1-input').value = names.p1;
    if ($('vs-p2-input')) $('vs-p2-input').value = names.p2;
    if ($('vs-p1-name-label')) $('vs-p1-name-label').textContent = names.p1;
    if ($('vs-p2-name-label')) $('vs-p2-name-label').textContent = names.p2;
  }

  /* ── Estado de jugadores ────────────────────────────────── */
  function newPlayer(name) {
    return {
      name: name,
      notes: [],
      activeHolds: [],
      score: 0,
      combo: 0,
      maxCombo: 0,
      misses: 0,
      life: 100,
      accuracy: 100,
      kps: 0,
      kpsWindow: [],
      notesHit: 0,
      totalNotes: 0,
      hits: { perfect: 0, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: 0 }
    };
  }
  function calcAccuracy(player) {
    var total = 0;
    var weight = 0;
    H.JUDGMENT_ORDER.forEach(function (key) {
      total += player.hits[key];
      weight += player.hits[key] * H.JUDGMENT_WEIGHTS[key];
    });
    return total ? Math.max(0, Math.round((weight / total) * 1000) / 10) : 100;
  }
  function judgeFromDelta(deltaMs) {
    var abs = Math.abs(deltaMs);
    if (abs <= H.HIT_TOLERANCES.perfect) return 'perfect';
    if (abs <= H.HIT_TOLERANCES.great) return 'great';
    if (abs <= H.HIT_TOLERANCES.good) return 'good';
    if (abs <= H.HIT_TOLERANCES.meh) return 'meh';
    if (abs <= H.HIT_TOLERANCES.bad) return 'bad';
    if (abs <= H.HIT_TOLERANCES.veryBad) return 'veryBad';
    return 'miss';
  }
  function buildChartForPlayer(track) {
    return notesForTrack(track, selectedDifficulty).map(function (note) {
      return Object.assign({ hit: false, missed: false, holding: false, holdResolved: false, earlyReleased: false }, note);
    });
  }
  function resetPlayers(track) {
    var names = shell && shell.getPlayerNames ? shell.getPlayerNames() : { p1: 'J1', p2: 'J2' };
    p1 = newPlayer(names.p1 || 'J1');
    p2 = newPlayer(names.p2 || 'J2');
    p1.notes = buildChartForPlayer(track);
    p2.notes = buildChartForPlayer(track);
    p1.totalNotes = p1.notes.length;
    p2.totalNotes = p2.notes.length;
  }

  /* ── HUD ────────────────────────────────────────────────── */
  function setText(id, value) { if ($(id)) $(id).textContent = value; }
  function updateHud() {
    if (!p1 || !p2) return;
    var names = shell && shell.getPlayerNames ? shell.getPlayerNames() : { p1: p1.name, p2: p2.name };
    p1.name = names.p1 || p1.name;
    p2.name = names.p2 || p2.name;
    setText('vs-p1-name-label', p1.name);
    setText('vs-p2-name-label', p2.name);
    setText('vs-p1-score', formatNumber(p1.score));
    setText('vs-p2-score', formatNumber(p2.score));
    setText('vs-p1-combo', p1.combo + 'x');
    setText('vs-p2-combo', p2.combo + 'x');
    setText('vs-p1-acc', p1.accuracy + '%');
    setText('vs-p2-acc', p2.accuracy + '%');
    setText('vs-p1-maxcombo', p1.maxCombo + 'x');
    setText('vs-p2-maxcombo', p2.maxCombo + 'x');
    if ($('vs-p1-combo')) $('vs-p1-combo').style.color = p1.combo > 0 ? H.getComboColor(p1.combo) : '#ffffff';
    if ($('vs-p2-combo')) $('vs-p2-combo').style.color = p2.combo > 0 ? H.getComboColor(p2.combo) : '#ffffff';
    if ($('vs-p1-acc')) $('vs-p1-acc').style.color = H.getAccuracyColor(p1.accuracy);
    if ($('vs-p2-acc')) $('vs-p2-acc').style.color = H.getAccuracyColor(p2.accuracy);
    if ($('vs-p1-life')) $('vs-p1-life').style.width = clamp(p1.life, 0, 100) + '%';
    if ($('vs-p2-life')) $('vs-p2-life').style.width = clamp(p2.life, 0, 100) + '%';
    setText('vs-p1-life-label', Math.round(p1.life) + '%');
    setText('vs-p2-life-label', Math.round(p2.life) + '%');
  }
  function updateTrackLabels() {
    if (!selectedTrack) return;
    setText('vs-track-title', selectedTrack.name);
    setText('vs-track-meta', difficultyLabel(selectedDifficulty) + ' · ' + Number(selectedTrack.bpm || 120) + ' BPM');
  }
  function updateProgress(elapsed) {
    if (!selectedTrack) return;
    var duration = Number(selectedTrack.duration) || 1;
    var safeElapsed = elapsed == null ? getElapsed() : elapsed;
    if ($('vs-progress')) $('vs-progress').style.width = clamp((safeElapsed / duration) * 100, 0, 100) + '%';
    setText('vs-time-left', '-' + formatTime(Math.max(0, duration - safeElapsed)));
  }

  /* ── Tiempo ─────────────────────────────────────────────── */
  function getElapsed() {
    var offsetMs = typeof window.audioOffset === 'number' ? window.audioOffset : 0;
    if (audio && audio.currentTime > 0) return Math.max(0, audio.currentTime + offsetMs / 1000);
    if (!startTime) return 0;
    return Math.max(0, (performance.now() - startTime - pausedTotal) / 1000 + offsetMs / 1000);
  }

  /* ── Puntuación y juicios ───────────────────────────────── */
  function registerHit(player, keys, hitCount) {
    var state = player === 1 ? p1 : p2;
    var lifeDelta = 0;
    var hasBreak = false;
    var comboBefore = state.combo;
    var mistakeCount = 0;
    keys.forEach(function (key) {
      state.hits[key] += 1;
      if (key === 'perfect') lifeDelta += 3;
      else if (key === 'great') lifeDelta += 1;
      else if (key === 'good') lifeDelta += 0;
      else if (key === 'meh') { lifeDelta -= 1; hasBreak = true; }
      else if (key === 'bad') { lifeDelta -= 2; hasBreak = true; }
      else if (key === 'veryBad') { lifeDelta -= 4; hasBreak = true; }
      else if (key === 'miss') { lifeDelta -= 6; hasBreak = true; }
      if (key !== 'perfect' && key !== 'great' && key !== 'good') mistakeCount += 1;
    });
    state.misses += mistakeCount;
    var bonus = hasBreak ? 0 : Math.floor(comboBefore / 10) * 10;
    var flow = hitCount >= 4 ? 4 : hitCount >= 3 ? 3 : hitCount >= 2 ? 2 : 1;
    keys.forEach(function (key) {
      state.score += (H.SCORE_VALUES[key] + bonus) * flow;
    });
    state.life = clamp(state.life + lifeDelta, 0, 100);
    state.combo = hasBreak ? 0 : state.combo + hitCount;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.accuracy = calcAccuracy(state);
    var now = performance.now();
    state.kpsWindow.push(now);
    state.kpsWindow = state.kpsWindow.filter(function (stamp) { return now - stamp < 1000; });
    state.kps = state.kpsWindow.length;
    updateHud();
    if (state.life <= 0) finish();
  }
  function flash(player, text, color, lane, deltaMs) {
    flashes[player] = {
      text: text,
      color: color,
      time: performance.now(),
      lane: lane == null ? 0 : lane,
      deltaMs: typeof deltaMs === 'number' ? deltaMs : undefined
    };
  }
  function earlyReleaseHold(player, state, note, lane) {
    note.holding = false;
    note.holdResolved = true;
    note.missed = true;
    var idx = state.activeHolds.indexOf(note);
    if (idx >= 0) state.activeHolds.splice(idx, 1);
    state.hits.miss += 1;
    state.misses += 1;
    state.combo = 0;
    state.life = clamp(state.life - 6, 0, 100);
    state.accuracy = calcAccuracy(state);
    missAnim[player].push({ note: { lane: note.lane, y: null }, startTime: performance.now() });
    flash(player, 'HOLD MISS', '#ff4444', lane);
    updateHud();
    if (state.life <= 0) finish();
  }
  function pressLane(player, lane) {
    if (!running || paused || countdownActive || finished || !p1 || !p2) return;
    lanesDown[player][lane] = true;
    var state = player === 1 ? p1 : p2;
    var elapsed = getElapsed();
    var best = null;
    var bestDelta = Infinity;
    for (var i = 0; i < state.notes.length; i += 1) {
      var note = state.notes[i];
      if (note.lane !== lane || note.hit || note.missed) continue;
      var delta = (note.time - elapsed) * 1000;
      if (Math.abs(delta) < Math.abs(bestDelta)) { bestDelta = delta; best = note; }
    }
    if (!best) return;
    if (best.type === 'mine') {
      if (Math.abs(bestDelta) <= H.HIT_TOLERANCES.good) {
        best.hit = true;
        best.missed = true;
        state.life = clamp(state.life - 10, 0, 100);
        state.combo = 0;
        state.misses += 1;
        state.hits.miss += 1;
        state.score -= 100;
        state.accuracy = calcAccuracy(state);
        flash(player, 'MINE', '#ff2244', lane);
        updateHud();
        if (state.life <= 0) finish();
      }
      return;
    }
    if (Math.abs(bestDelta) > H.HIT_TOLERANCES.miss) return;
    var key = judgeFromDelta(bestDelta);
    if (key === 'miss') return;
    best.hit = true;
    state.notesHit += 1;
    laneFlash[player][lane] = performance.now();
    pressFx[player].push({ lane: lane, time: performance.now() });
    if (best.type === 'hold' && best.endTime) {
      best.holding = true;
      best.holdResolved = false;
      best.earlyReleased = false;
      state.activeHolds.push(best);
    }
    registerHit(player, [key], 1);
    flash(player, H.JUDGMENT_LABELS[key], H.JUDGMENT_COLORS[key], lane, bestDelta);
  }
  function releaseLane(player, lane) {
    lanesDown[player][lane] = false;
    if (!running || paused || countdownActive || finished || !p1 || !p2) return;
    var state = player === 1 ? p1 : p2;
    var elapsed = getElapsed();
    for (var i = state.activeHolds.length - 1; i >= 0; i -= 1) {
      var note = state.activeHolds[i];
      if (!note.holding || note.holdResolved || note.lane !== lane) continue;
      if (elapsed < (note.endTime || note.time) - H.HOLD_RELEASE_GRACE) {
        earlyReleaseHold(player, state, note, lane);
        return;
      }
    }
  }

  /* ── Bucle / simulación ─────────────────────────────────── */
  function updateGame() {
    if (!running || paused || countdownActive || finished) return;
    var elapsed = getElapsed();
    var now = performance.now();
    [1, 2].forEach(function (player) {
      var state = player === 1 ? p1 : p2;
      // holds activos
      for (var h = state.activeHolds.length - 1; h >= 0; h -= 1) {
        var hold = state.activeHolds[h];
        if (!hold.holding || hold.holdResolved) { state.activeHolds.splice(h, 1); continue; }
        var end = hold.endTime || hold.time;
        if (elapsed >= end - H.HOLD_RELEASE_GRACE) {
          hold.holding = false;
          hold.holdResolved = true;
          state.activeHolds.splice(h, 1);
          flash(player, 'GOOD', H.JUDGMENT_COLORS.good, hold.lane);
        } else if (!lanesDown[player][hold.lane] || hold.earlyReleased) {
          earlyReleaseHold(player, state, hold, hold.lane);
          if (!running || finished) return;
        }
      }
      // misses
      var misses = 0;
      for (var i = 0; i < state.notes.length; i += 1) {
        var note = state.notes[i];
        if (note.hit || note.missed) continue;
        if (elapsed > note.time + H.HIT_TOLERANCES.miss / 1000) {
          note.missed = true;
          note.hit = true;
          misses += note.type === 'hold' && note.endTime ? 2 : 1;
          missAnim[player].push({ note: { lane: note.lane, y: null }, startTime: now });
          flash(player, 'MISS', H.JUDGMENT_COLORS.miss, note.lane);
        }
      }
      if (misses > 0) {
        var keys = [];
        for (var m = 0; m < misses; m += 1) keys.push('miss');
        registerHit(player, keys, misses);
        if (!running || finished) return;
      }
    });
    // kps decay visual
    [p1, p2].forEach(function (state) {
      state.kpsWindow = state.kpsWindow.filter(function (stamp) { return now - stamp < 1000; });
      state.kps = state.kpsWindow.length;
    });
    if (audio && audio.ended) { finish(); return; }
    if (elapsed >= (Number(selectedTrack && selectedTrack.duration) || 180)) { finish(); return; }
    updateProgress(elapsed);
  }

  function canvasMetrics(canvas) {
    var rect = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var widthPx = Math.max(1, Math.floor(rect.width * dpr));
    var heightPx = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== widthPx || canvas.height !== heightPx) {
      canvas.width = widthPx;
      canvas.height = heightPx;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, width: rect.width, height: rect.height };
  }

  function drawHalf(ctx, startX, halfWidth, height, elapsed, player, accent) {
    var state = player === 1 ? p1 : p2;
    if (!state) return;
    var stateBackground = ctx.createLinearGradient(0, 0, 0, height);
    stateBackground.addColorStop(0, rgba(accent, 0.12));
    stateBackground.addColorStop(0.55, 'rgba(4,6,14,0.96)');
    stateBackground.addColorStop(1, '#000000');
    ctx.fillStyle = stateBackground;
    ctx.fillRect(startX, 0, halfWidth, height);

    var playfieldWidth = Math.min(430, Math.max(240, halfWidth * 0.62));
    var laneWidth = playfieldWidth / 4;
    var x0 = startX + (halfWidth - playfieldWidth) / 2;
    var hitZone = height * 0.74;
    var speed = height * 0.45 * (((typeof window.scrollSpeed === 'number' ? window.scrollSpeed : 480)) / 480);
    var now = performance.now();

    for (var lane = 0; lane < 4; lane += 1) {
      var x = x0 + lane * laneWidth;
      ctx.fillStyle = lane % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(255,255,255,0.036)';
      ctx.fillRect(x, 0, laneWidth, height);
      ctx.strokeStyle = rgba(accent, 0.16);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    ctx.strokeStyle = rgba(accent, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + playfieldWidth, 0); ctx.lineTo(x0 + playfieldWidth, height); ctx.stroke();

    var arrowSize = Math.min(40, Math.max(20, laneWidth * 0.3));
    if (typeof window.laneColor === 'function') {
      // tint bands
      ctx.fillStyle = rgba(accent, 0.05);
      ctx.fillRect(x0, hitZone - 70, playfieldWidth, 140);
    }
    // receptores
    for (var r = 0; r < 4; r += 1) {
      var cxr = x0 + r * laneWidth + laneWidth / 2;
      var since = now - (laneFlash[player][r] || 0);
      var alpha = since < 120 ? 1 - since / 120 : 0;
      ctx.save();
      ctx.globalAlpha = 0.25 + alpha * 0.65;
      if (typeof window.drawDefaultArrow === 'function') {
        window.drawDefaultArrow(ctx, cxr, hitZone, arrowSize, r, typeof window.laneColor === 'function' ? window.laneColor(r) : H.GAME_CONFIG.laneColors[r], alpha > 0 || lanesDown[player][r] ? 'press' : 'normal');
      }
      ctx.restore();
    }

    ctx.strokeStyle = rgba(accent, 0.85);
    ctx.lineWidth = 3;
    ctx.shadowBlur = 14;
    ctx.shadowColor = accent;
    ctx.beginPath(); ctx.moveTo(x0, hitZone); ctx.lineTo(x0 + playfieldWidth, hitZone); ctx.stroke();
    ctx.shadowBlur = 0;

    // animaciones de miss
    missAnim[player] = missAnim[player].filter(function (item) { return now - item.startTime < 200; });
    missAnim[player].forEach(function (item) {
      var age = now - item.startTime;
      var fade = 1 - age / 200;
      var cx = x0 + item.note.lane * laneWidth + laneWidth / 2;
      var ny = item.note.y != null ? item.note.y : hitZone;
      ctx.save();
      ctx.globalAlpha = fade * 0.7;
      var color = typeof window.laneColor === 'function' ? window.laneColor(item.note.lane) : '#68cfff';
      if (typeof window.drawDefaultArrow === 'function') window.drawDefaultArrow(ctx, cx, ny, arrowSize, item.note.lane, color, 'fail');
      ctx.globalAlpha = fade * 0.6;
      ctx.fillStyle = '#ff4444';
      ctx.font = 'bold 20px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MISS', cx, ny - 38);
      ctx.restore();
    });

    // notas
    for (var i = 0; i < state.notes.length; i += 1) {
      var note = state.notes[i];
      if (note.missed) continue;
      var isHolding = note.type === 'hold' && note.hit && note.holding && note.endTime && elapsed < note.endTime;
      if (note.hit && !isHolding) continue;
      var timeToHit = note.time - elapsed;
      var y = hitZone - timeToHit * speed;
      if (y > height + 120) continue;
      if (y < -140 && !isHolding) continue;
      var cx = x0 + note.lane * laneWidth + laneWidth / 2;
      var color = typeof window.laneColor === 'function' ? window.laneColor(note.lane) : H.GAME_CONFIG.laneColors[note.lane];
      if (note.type === 'hold' && note.endTime) {
        var headY = isHolding ? hitZone : y;
        var tailY = hitZone - (note.endTime - elapsed) * speed;
        if (tailY < headY) {
          var width = Math.max(14, laneWidth * 0.22);
          var grad = ctx.createLinearGradient(0, tailY, 0, headY);
          grad.addColorStop(0, rgba(color, 0.12));
          grad.addColorStop(1, rgba(color, 0.55));
          ctx.save();
          ctx.shadowBlur = 12;
          ctx.shadowColor = color;
          ctx.fillStyle = grad;
          ctx.fillRect(cx - width / 2, tailY, width, headY - tailY);
          ctx.fillStyle = color;
          ctx.fillRect(cx - width * 0.6, tailY - 4, width * 1.2, 8);
          ctx.restore();
        }
      }
      if (note.hit) continue;
      ctx.save();
      if (note.type === 'mine') {
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#ff2244';
        ctx.fillStyle = '#ff2244';
        ctx.beginPath();
        ctx.arc(cx, y, arrowSize * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold ' + Math.round(arrowSize * 0.55) + 'px "Rajdhani", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×', cx, y + 1);
        ctx.textBaseline = 'alphabetic';
      } else if (typeof window.drawDefaultArrow === 'function') {
        window.drawDefaultArrow(ctx, cx, y, arrowSize, note.lane, color, 'normal');
      }
      ctx.restore();
    }

    // press fx
    pressFx[player] = pressFx[player].filter(function (p) { return now - p.time < 200; });
    pressFx[player].forEach(function (p) {
      var age = now - p.time;
      var fade = 1 - age / 200;
      var cx = x0 + p.lane * laneWidth + laneWidth / 2;
      var radius = 16 + age * 0.7;
      ctx.save();
      ctx.globalAlpha = fade * 0.4;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, hitZone, radius, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });

    // flash de juicio
    var jf = flashes[player];
    if (jf) {
      var jage = now - jf.time;
      var jcx = x0 + jf.lane * laneWidth + laneWidth / 2;
      if (jage < 600) {
        var jalpha = jage < 100 ? jage / 100 : 1 - (jage - 100) / 500;
        var yOff = hitZone - 78 - jage * 0.1;
        ctx.save();
        ctx.globalAlpha = clamp(jalpha, 0, 1);
        ctx.fillStyle = jf.text === 'PERFECT' ? 'hsl(' + ((now / 8) % 360) + ', 100%, 65%)' : jf.color;
        ctx.font = 'bold 28px "Rajdhani", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 16;
        ctx.shadowColor = jf.text === 'PERFECT' ? '#68cfff' : jf.color;
        ctx.fillText(jf.text, jcx, yOff);
        if (jf.deltaMs !== undefined && typeof window.showEarlyLate !== 'undefined' && window.showEarlyLate) {
          ctx.font = 'bold 14px "Rajdhani", sans-serif';
          ctx.fillStyle = jf.text === 'PERFECT' ? '#ffffff' : jf.color;
          ctx.fillText(jf.deltaMs > 0 ? 'LATE' : 'EARLY', jcx, yOff + 20);
        }
        ctx.restore();
      } else {
        flashes[player] = null;
      }
    }

    // teclas
    var controls = getControlsSafe();
    var labels = (player === 1 ? controls.j1 : controls.j2).map(keyDisplay);
    for (var k = 0; k < 4; k += 1) {
      var kx = x0 + k * laneWidth + laneWidth / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '700 12px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[k] || '', kx, hitZone + 38);
      ctx.strokeStyle = rgba(accent, 0.4);
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + k * laneWidth + 10, hitZone + 48, laneWidth - 20, 24);
    }
  }

  function draw() {
    var canvas = $('versus-canvas');
    if (!canvas || !running) return;
    var size = canvasMetrics(canvas);
    var ctx = size.ctx;
    var width = size.width;
    var height = size.height;
    var elapsed = getElapsed();
    ctx.clearRect(0, 0, width, height);
    var half = width / 2;
    drawHalf(ctx, 0, half, height, elapsed, 1, '#68cfff');
    drawHalf(ctx, half, half, height, elapsed, 2, '#ff33cc');
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(half, 0); ctx.lineTo(half, height); ctx.stroke();
    var vignette = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.2, width / 2, height / 2, Math.max(width, height) * 0.72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
  function updatePauseSummary() {
    if (!p1 || !p2) return;
    var names = shell && shell.getPlayerNames ? shell.getPlayerNames() : { p1: p1.name, p2: p2.name };
    setText('vs-pause-p1-label', names.p1 || 'J1');
    setText('vs-pause-p2-label', names.p2 || 'J2');
    setText('vs-pause-score-p1', formatNumber(p1.score));
    setText('vs-pause-score-p2', formatNumber(p2.score));
    setText('vs-pause-acc-summary', p1.accuracy + '% / ' + p2.accuracy + '%');
    setText('vs-pause-combo-summary', p1.maxCombo + 'x / ' + p2.maxCombo + 'x');
  }

  function loop() {
    if (!running || finished) return;
    if (!paused && !countdownActive) {
      updateGame();
      if (!running || finished) return;
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  /* ── Countdown / pausa / inicio / fin ───────────────────── */
  function clearCountdown() {
    clearInterval(countdownTimer);
    countdownTimer = null;
    countdownToken += 1;
    if ($('vs-countdown')) $('vs-countdown').classList.add('hidden');
  }
  function runCountdown(onDone) {
    clearCountdown();
    var token = ++countdownToken;
    var el = $('vs-countdown');
    countdownActive = true;
    var value = 3;
    if (el) { el.textContent = String(value); el.classList.remove('hidden'); }
    countdownTimer = setInterval(function () {
      if (token !== countdownToken) { clearInterval(countdownTimer); return; }
      value -= 1;
      if (value > 0) {
        if (el) el.textContent = String(value);
        return;
      }
      if (value === 0) {
        if (el) el.textContent = T('game.go', '¡YA!');
        return;
      }
      clearInterval(countdownTimer);
      countdownTimer = null;
      if (el) el.classList.add('hidden');
      countdownActive = false;
      onDone();
    }, 800);
  }
  function cancelResumeCountdown() {
    clearCountdown();
    countdownActive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.remove('hidden');
  }

  function startDuel() {
    if (!selectedTrack) return;
    stop();
    var names = shell && shell.getPlayerNames ? shell.getPlayerNames() : { p1: 'J1', p2: 'J2' };
    resetPlayers(selectedTrack);
    p1.name = names.p1 || 'J1';
    p2.name = names.p2 || 'J2';
    running = true;
    paused = false;
    finished = false;
    countdownActive = true;
    pausedTotal = 0;
    pausedAt = 0;
    startTime = 0;
    lanesDown = { 1: [false, false, false, false], 2: [false, false, false, false] };
    laneFlash = { 1: [0, 0, 0, 0], 2: [0, 0, 0, 0] };
    pressFx = { 1: [], 2: [] };
    missAnim = { 1: [], 2: [] };
    flashes = { 1: null, 2: null };
    audio = selectedTrack.audio ? new Audio(selectedTrack.audio) : null;
    if (audio) {
      audio.volume = effectiveVolume();
      audio.addEventListener('error', function () {
        if (shell && shell.setStatus) shell.setStatus(T('vs.audioError', 'No se pudo reproducir el audio de la pista.'), true);
      });
    }
    updateTrackLabels();
    applyNames();
    updateHud();
    updateProgress(0);
    if ($('versus-results')) $('versus-results').classList.remove('active');
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.add('hidden');
    if ($('versus-game')) $('versus-game').classList.add('active');
    draw();
    raf = requestAnimationFrame(loop);
    runCountdown(function () {
      if (!running || finished) return;
      startTime = performance.now();
      pausedTotal = 0;
      if (audio) {
        try { audio.currentTime = 0; } catch (e) {}
        audio.play().catch(function () {
          if (shell && shell.setStatus) shell.setStatus(T('vs.audioError', 'No se pudo reproducir el audio de la pista.'), true);
        });
      }
    });
  }

  function stop() {
    running = false;
    paused = false;
    countdownActive = false;
    finished = false;
    clearCountdown();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if ($('versus-results')) $('versus-results').classList.remove('active');
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.add('hidden');
    if ($('versus-game')) $('versus-game').classList.remove('active');
    if ($('vs-countdown')) $('vs-countdown').classList.add('hidden');
  }

  function pauseDuel() {
    if (!running || paused || finished || countdownActive) return;
    if (shell && shell.currentView && shell.currentView !== 'versus') return;
    paused = true;
    pausedAt = performance.now();
    if (audio) { try { audio.pause(); } catch (e) {} }
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lanesDown = { 1: [false, false, false, false], 2: [false, false, false, false] };
    updatePauseSummary();
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.remove('hidden');
    if ($('vs-countdown')) $('vs-countdown').classList.add('hidden');
  }
  function resumeDuel() {
    if (!running || !paused || finished || countdownActive) return;
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.add('hidden');
    countdownActive = true;
    if (!raf) raf = requestAnimationFrame(loop);
    runCountdown(function () {
      if (!running || finished) return;
      paused = false;
      pausedTotal += performance.now() - pausedAt;
      if (audio) audio.play().catch(function () {});
      if (!raf) raf = requestAnimationFrame(loop);
    });
  }
  function togglePause() {
    if (!running || finished) return;
    if (countdownActive) {
      if (paused) cancelResumeCountdown();
      return;
    }
    if (paused) resumeDuel();
    else pauseDuel();
  }

  function populateResults() {
    if (!p1 || !p2 || !selectedTrack) return;
    var names = shell && shell.getPlayerNames ? shell.getPlayerNames() : { p1: p1.name, p2: p2.name };
    p1.name = names.p1 || p1.name;
    p2.name = names.p2 || p2.name;
    var winner = p1.score === p2.score ? 0 : p1.score > p2.score ? 1 : 2;
    var winnerName = winner === 1 ? p1.name : p2.name;
    setText('vs-result-title', selectedTrack.name + ' · ' + difficultyLabel(selectedDifficulty));
    setText('vs-winner', winner ? winnerName : T('vs.draw', '¡Empate!'));
    setText('vs-result-sub', winner ? T('vs.winner', '{name} wins!', { name: winnerName }) : T('vs.draw', '¡Empate!'));
    setText('vs-result-p1-name', p1.name + ' · J1');
    setText('vs-result-p2-name', p2.name + ' · J2');
    setText('vs-result-p1', formatNumber(p1.score));
    setText('vs-result-p2', formatNumber(p2.score));
    var detail = function (state) {
      return '<div class="vs-detail-row"><span>' + escapeHtml(T('vs.accuracy', 'Precisión')) + '</span><strong>' + state.accuracy + '%</strong></div>'
        + '<div class="vs-detail-row"><span>' + escapeHtml(T('vs.maxCombo', 'Max combo')) + '</span><strong>' + state.maxCombo + 'x</strong></div>'
        + '<div class="vs-detail-row"><span>' + escapeHtml(T('vs.misses', 'Fallos')) + '</span><strong>' + state.misses + '</strong></div>'
        + '<div class="vs-detail-row"><span>' + escapeHtml(T('vs.notes', 'Notas')) + '</span><strong>' + state.notesHit + ' / ' + state.totalNotes + '</strong></div>';
    };
    if ($('vs-result-p1-detail')) $('vs-result-p1-detail').innerHTML = detail(p1);
    if ($('vs-result-p2-detail')) $('vs-result-p2-detail').innerHTML = detail(p2);
  }

  function finish() {
    if (!running || finished) return;
    finished = true;
    running = false;
    paused = false;
    countdownActive = false;
    clearCountdown();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (audio) { try { audio.pause(); } catch (e) {} }
    if ($('vs-pause-screen')) $('vs-pause-screen').classList.add('hidden');
    if ($('vs-countdown')) $('vs-countdown').classList.add('hidden');
    populateResults();
    if ($('versus-results')) $('versus-results').classList.add('active');
    try {
      localStorage.setItem('muzicmania.local.versus.' + selectedTrack.id + '.' + selectedDifficulty, JSON.stringify({
        p1: p1.score, p2: p2.score,
        winner: p1.score === p2.score ? 'draw' : p1.score > p2.score ? 'p1' : 'p2',
        p1Accuracy: p1.accuracy, p2Accuracy: p2.accuracy,
        date: new Date().toISOString()
      }));
    } catch (e) {}
  }

  /* ── Bind ───────────────────────────────────────────────── */
  function bind() {
    if (!shell || !H) return;
    applyNames();
    refreshControls();
    renderLobby();
    $('vs-p1-input')?.addEventListener('change', function (event) {
      var names = shell.getPlayerNames();
      shell.setPlayerNames(event.target.value, names.p2);
      applyNames();
      updateHud();
    });
    $('vs-p2-input')?.addEventListener('change', function (event) {
      var names = shell.getPlayerNames();
      shell.setPlayerNames(names.p1, event.target.value);
      applyNames();
      updateHud();
    });
    document.querySelectorAll('.vs-mode').forEach(function (button) {
      button.addEventListener('click', function () {
        if (button.hasAttribute('data-vs-online')) {
          try {
            if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) {
              window.__TAURI_INTERNALS__.invoke('launcher_ready');
              return;
            }
          } catch (e) {}
          window.open(window.muzicSiteUrl ? window.muzicSiteUrl('/play') : 'https://muzicmania.ciszuko-antony.workers.dev/play', '_blank');
          return;
        }
        var mode = button.getAttribute('data-vs-mode');
        if (mode && mode !== '1v1') return;
        document.querySelectorAll('.vs-mode').forEach(function (item) { item.classList.toggle('active', item === button); });
      });
    });
    document.querySelectorAll('#versus-difficulty .vs-diff').forEach(function (button) {
      button.addEventListener('click', function () {
        selectedDifficulty = button.getAttribute('data-diff');
        renderLobby();
      });
    });
    ['versus-search', 'versus-filter-diff', 'versus-filter-complexity', 'versus-filter-origin', 'versus-sort'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', renderLobby);
      el.addEventListener('change', renderLobby);
    });
    $('versus-start')?.addEventListener('click', startDuel);
    $('vs-pause')?.addEventListener('click', togglePause);
    $('vs-pause-btn')?.addEventListener('click', togglePause);
    $('vs-exit')?.addEventListener('click', function () { stop(); shell.showView('hub'); });
    $('vs-pause-resume')?.addEventListener('click', resumeDuel);
    $('vs-pause-restart')?.addEventListener('click', startDuel);
    $('vs-pause-exit')?.addEventListener('click', function () { stop(); shell.showView('hub'); });
    $('vs-rematch')?.addEventListener('click', startDuel);
    $('vs-lobby')?.addEventListener('click', function () { stop(); shell.showView('versus'); });
    $('vs-hub')?.addEventListener('click', function () { stop(); shell.showView('hub'); });
    window.addEventListener('resize', function () { if (running) draw(); });
    window.addEventListener('blur', function () { if (running && !finished && !paused && !countdownActive) pauseDuel(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && running && !finished && !paused && !countdownActive) pauseDuel();
    });
    window.addEventListener('message', function (event) {
      if (event && event.data && event.data.type === 'muzic-volume') setTimeout(refreshAudio, 0);
    });
    window.addEventListener('muzic-volume-change', refreshAudio);
    window.addEventListener('storage', function (event) {
      if (event.key === 'muzic_launcher_master_volume') refreshAudio();
    });
    document.addEventListener('keydown', function (event) {
      if (!running || finished) return;
      var tag = String((event.target && event.target.tagName) || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (event.target && event.target.isContentEditable)) return;
      var key = String(event.key || '').toLowerCase();
      if (key === 'escape') {
        event.preventDefault();
        if (!event.repeat) togglePause();
        return;
      }
      if (event.repeat) return;
      if (paused || countdownActive) return;
      var controls = getControlsSafe();
      var j1Keys = controls.j1.map(function (value) { return String(value).toLowerCase(); });
      var j2Keys = controls.j2.map(function (value) { return String(value).toLowerCase(); });
      var j1Lane = j1Keys.indexOf(key);
      var j2Lane = j2Keys.indexOf(key);
      if (j1Lane >= 0 || j2Lane >= 0) {
        event.preventDefault();
        if (j1Lane >= 0) pressLane(1, j1Lane);
        if (j2Lane >= 0) pressLane(2, j2Lane);
      }
    });
    document.addEventListener('keyup', function (event) {
      if (!running || finished) return;
      var tag = String((event.target && event.target.tagName) || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (event.target && event.target.isContentEditable)) return;
      var key = String(event.key || '').toLowerCase();
      var controls = getControlsSafe();
      var j1Lane = controls.j1.map(function (value) { return String(value).toLowerCase(); }).indexOf(key);
      var j2Lane = controls.j2.map(function (value) { return String(value).toLowerCase(); }).indexOf(key);
      if (j1Lane >= 0) releaseLane(1, j1Lane);
      if (j2Lane >= 0) releaseLane(2, j2Lane);
    });
  }

  function refreshLanguage() {
    renderLobby();
    updateTrackLabels();
    updateHud();
    if (finished && p1 && p2 && $('versus-results') && $('versus-results').classList.contains('active')) populateResults();
    if (paused && p1 && p2) updatePauseSummary();
  }
  function selectTrack(track) {
    if (track) selectedTrack = track;
    renderLobby();
  }

  window.MuzicVersus = {
    refreshLobby: renderLobby,
    refreshLanguage: refreshLanguage,
    refreshControls: refreshControls,
    refreshAudio: refreshAudio,
    selectTrack: selectTrack,
    start: startDuel,
    stop: stop,
    pause: pauseDuel,
    resume: resumeDuel,
    isActive: function () { return running || paused; },
    getState: function () { return { running: running, paused: paused, finished: finished, p1: p1, p2: p2, audioVolume: audio ? audio.volume : effectiveVolume() }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
