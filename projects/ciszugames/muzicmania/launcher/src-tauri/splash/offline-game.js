/*
 * Motor del modo local de MuzicMania.
 *
 * Replica las constantes, el HUD, la pausa con cuenta atrás y el dibujo de
 * `useGameEngine` de la web. Usa los charts oficiales de website/src/data/levels
 * (empaquetados en local/official-data.js) y deja el generador antiguo como
 * respaldo para niveles sin chart.
 */
var TRACKS = [
  { id: "oled_darkness", name: "OLED Darkness", artist: "CiszukoAntony", album: "Genesis Neon", duration: 213, bpm: 110, color: "#59b4ff", audio: "offline/music/oled_darkness.opus", cover: "covers/oled_darkness.webp", difficulty: "Easy", stars: 2, kind: "official" },
  { id: "neon_dreams", name: "Neon Dreams", artist: "CiszukoAntony", album: "Genesis Neon", duration: 270, bpm: 124, color: "#68cfff", audio: "offline/music/neon_dreams.opus", cover: "covers/neon_dreams.webp", difficulty: "Normal", stars: 5, kind: "official" },
  { id: "digital_soul", name: "Digital Soul", artist: "CiszukoAntony", album: "Genesis Neon", duration: 155, bpm: 128, color: "#b400ff", audio: "offline/music/digital_soul.opus", cover: "covers/digital_soul.webp", difficulty: "Hard", stars: 12, kind: "official" },
  { id: "cyber_beat", name: "Cyber Beat", artist: "CiszukoAntony", album: "Genesis Neon", duration: 139, bpm: 140, color: "#ff33cc", audio: "offline/music/cyber_beat.opus", cover: "covers/cyber_beat.webp", difficulty: "Expert", stars: 18, kind: "official" },
  { id: "prism_overture", name: "Prism Overture", artist: "CiszukoAntony", album: "Prism Overture", duration: 69, bpm: 112, color: "#00e5ff", audio: "offline/music/prism_overture.opus", cover: "covers/prism_overture.webp", difficulty: "Normal", stars: 5, kind: "official" },
  { id: "solar_cadence", name: "Solar Cadence", artist: "CiszukoAntony", album: "Prism Overture", duration: 61, bpm: 126, color: "#ffd166", audio: "offline/music/solar_cadence.opus", cover: "covers/solar_cadence.webp", difficulty: "Normal", stars: 6, kind: "official" },
  { id: "echo_chamber", name: "Echo Chamber", artist: "CiszukoAntony", album: "Prism Overture", duration: 65, bpm: 118, color: "#34d399", audio: "offline/music/echo_chamber.opus", cover: "covers/echo_chamber.webp", difficulty: "Easy", stars: 3, kind: "official" },
  { id: "rival_frequency", name: "Rival Frequency", artist: "CiszukoAntony", album: "Prism Overture", duration: 70, bpm: 138, color: "#ff2e88", audio: "offline/music/rival_frequency.opus", cover: "covers/rival_frequency.webp", difficulty: "Hard", stars: 12, kind: "official" },
  { id: "forge_of_beats", name: "Forge of Beats", artist: "CiszukoAntony", album: "Prism Overture", duration: 65, bpm: 132, color: "#10b981", audio: "offline/music/forge_of_beats.opus", cover: "covers/forge_of_beats.webp", difficulty: "Hard", stars: 13, kind: "official" },
  { id: "bazaar_pulse", name: "Bazaar Pulse", artist: "CiszukoAntony", album: "Prism Overture", duration: 64, bpm: 120, color: "#facc15", audio: "offline/music/bazaar_pulse.opus", cover: "covers/bazaar_pulse.webp", difficulty: "Normal", stars: 7, kind: "official" },
  { id: "starfall_stage", name: "Starfall Stage", artist: "CiszukoAntony", album: "Prism Overture", duration: 64, bpm: 134, color: "#fb923c", audio: "offline/music/starfall_stage.opus", cover: "covers/starfall_stage.webp", difficulty: "Hard", stars: 11, kind: "official" },
  { id: "story_lantern", name: "Story Lantern", artist: "CiszukoAntony", album: "Prism Overture", duration: 58, bpm: 100, color: "#94a3b8", audio: "offline/music/story_lantern.opus", cover: "covers/story_lantern.webp", difficulty: "Easy", stars: 2, kind: "official" },
  { id: "glass_pause", name: "Glass Pause", artist: "CiszukoAntony", album: "Prism Overture", duration: 52, bpm: 92, color: "#67e8f9", audio: "offline/music/glass_pause.opus", cover: "covers/glass_pause.webp", difficulty: "Easy", stars: 1, kind: "official" },
  { id: "tuning_lantern", name: "Tuning Lantern", artist: "CiszukoAntony", album: "Prism Overture", duration: 53, bpm: 108, color: "#5eead4", audio: "offline/music/tuning_lantern.opus", cover: "covers/tuning_lantern.webp", difficulty: "Normal", stars: 4, kind: "official" },
  { id: "victory_horizon", name: "Victory Horizon", artist: "CiszukoAntony", album: "Prism Overture", duration: 59, bpm: 130, color: "#fde047", audio: "offline/music/victory_horizon.opus", cover: "covers/victory_horizon.webp", difficulty: "Hard", stars: 10, kind: "official" },
  { id: "silent_combo", name: "Silent Combo", artist: "CiszukoAntony", album: "Prism Overture", duration: 53, bpm: 146, color: "#ef4444", audio: "offline/music/silent_combo.opus", cover: "covers/silent_combo.webp", difficulty: "Expert", stars: 16, kind: "official" }
];

var isRunning = false;
var isPaused = false;
var selectedTrack = TRACKS[0];
var selectedDifficulty = "Normal";
var inputMode = "dfjk";
var customKeys = ["d", "f", "j", "k"];
var audioVolume = 0.8;
var musicVolume = 0.8;
var audioOffset = 0;
var scrollSpeed = 480;
var showHitZones = true;
var showEarlyLate = true;
var msPrecision = false;
var reduceMotion = false;
var colorblind = "none";
var hitsound = true;

var GAME_CONFIG = {
  lanes: 4,
  hitZoneRatio: 0.72,
  laneColors: ["#ff33cc", "#68cfff", "#b400ff", "#59b4ff"]
};

var HIT_TOLERANCES = { perfect: 45, great: 80, good: 120, meh: 165, bad: 215, veryBad: 265, miss: 320 };
var HOLD_RELEASE_GRACE = 0.08;
var SCORE_VALUES = { perfect: 300, great: 200, good: 100, meh: 50, bad: 10, veryBad: -50, miss: -100 };
var JUDGMENT_COLORS = { perfect: "#68cfff", great: "#b400ff", good: "#00ff88", meh: "#ffd900", bad: "#ff6600", veryBad: "#ff2244", miss: "#ff4444" };
var JUDGMENT_LABELS = { perfect: "PERFECT", great: "GREAT", good: "GOOD", meh: "MEH", bad: "BAD", veryBad: "VERY BAD", miss: "MISS" };
var JUDGMENT_WEIGHTS = { perfect: 1, great: 0.8, good: 0.6, meh: 0.4, bad: 0.2, veryBad: 0.1, miss: 0 };
var JUDGMENT_ORDER = ["perfect", "great", "good", "meh", "bad", "veryBad", "miss"];

var DIFFICULTY_INFO = {
  Easy: { name: "Acoustics", complexity: "easy", icon: "i-diff-easy", color: "#34d399", order: 0 },
  Normal: { name: "Tuning", complexity: "normal", icon: "i-diff-normal", color: "#22d3ee", order: 1 },
  Hard: { name: "Chorus", complexity: "hard", icon: "i-diff-hard", color: "#a78bfa", order: 2 },
  Expert: { name: "Symphony", complexity: "hard", icon: "i-diff-expert", color: "#f59e0b", order: 3 }
};
var COMPLEXITY_ORDER = { easy: 0, normal: 1, hard: 2 };

var game = null;
var audio = null;
var raf = 0;
var pausedAt = 0;
var countdownTimer = null;
var resumeToken = 0;
var lastFrame = 0;
var lastTick = 0;
var fps = 0;
var masterVolumeOverride = null;

function $(id) { return document.getElementById(id); }
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function formatNumber(n) { return Number(n || 0).toLocaleString("en-US"); }
function escapeHtml(value) { return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]; }); }
function formatTime(seconds) {
  var safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(safe / 60) + ":" + String(safe % 60).padStart(2, "0");
}

function uiText(key, fallback, vars) {
  try {
    if (window.MuzicLocalI18n && typeof window.MuzicLocalI18n.t === "function") {
      var value = window.MuzicLocalI18n.t(key, vars);
      if (value && value !== key) return value;
    }
  } catch (e) {}
  return fallback != null ? fallback : key;
}

/* ── Volumen maestro del launcher ─────────────────────────── */
function readStoredMasterVolume() {
  try {
    var raw = localStorage.getItem("muzic_launcher_master_volume");
    if (raw == null || raw === "") return 100;
    var value = Number(raw);
    return isFinite(value) ? clamp(value, 0, 100) : 100;
  } catch (e) { return 100; }
}
function masterVolumeFactor() {
  var value = masterVolumeOverride != null ? masterVolumeOverride : readStoredMasterVolume();
  return clamp(Number(value) / 100, 0, 1);
}
window.masterVolumeFactor = masterVolumeFactor;
function effectiveMusicVolume() {
  return clamp(Number(musicVolume) * masterVolumeFactor(), 0, 1);
}
function applyGameAudioVolume() {
  if (audio) audio.volume = effectiveMusicVolume();
}
window.applyGameAudioVolume = applyGameAudioVolume;
function updateMasterVolume(value) {
  if (value != null) {
    var num = Number(value);
    if (isFinite(num)) masterVolumeOverride = clamp(num, 0, 100);
  } else {
    masterVolumeOverride = null;
  }
  applyGameAudioVolume();
  try { window.dispatchEvent(new CustomEvent("muzic-volume-change", { detail: { factor: masterVolumeFactor() } })); } catch (e) {}
}

/* ── Dificultad / complejidad / charts ────────────────────── */
function difficultyInfo(difficulty) {
  return DIFFICULTY_INFO[difficulty] || DIFFICULTY_INFO.Normal;
}
function difficultyLabel(difficulty) {
  var info = difficultyInfo(difficulty);
  var tier = uiText("diff." + String(difficulty || "Normal").toLowerCase(), difficulty || "Normal");
  return info.name + " (" + tier + ")";
}
function complexityFromDifficulty(difficulty) {
  return difficultyInfo(difficulty).complexity;
}
function complexityLabel(complexity) {
  var key = String(complexity || "").toLowerCase();
  if (key !== "easy" && key !== "normal" && key !== "hard") key = "normal";
  return uiText("complexity." + key, key);
}
function complexityForTrack(track) {
  if (!track) return "normal";
  if (track.complexity && COMPLEXITY_ORDER[track.complexity] != null) return track.complexity;
  var fromDiff = complexityFromDifficulty(track.difficulty);
  return fromDiff || "normal";
}
function difficultyButtonHtml(difficulty) {
  var info = difficultyInfo(difficulty);
  var tier = uiText("diff." + String(difficulty).toLowerCase(), difficulty);
  return '<svg class="icon"><use href="#' + info.icon + '"></use></svg>'
    + '<span class="diff-copy"><span class="diff-name">' + escapeHtml(info.name) + '</span>'
    + '<small class="diff-tier">' + escapeHtml(tier) + '</small></span>';
}
function laneColor(lane) {
  if (colorblind === "protanopia") return ["#0072b2", "#e69f00", "#009e73", "#cc79a7"][lane] || "#68cfff";
  if (colorblind === "deuteranopia") return ["#d55e00", "#56b4e9", "#009e73", "#f0e442"][lane] || "#68cfff";
  if (colorblind === "tritanopia") return ["#d55e00", "#0072b2", "#cc79a7", "#009e73"][lane] || "#68cfff";
  return GAME_CONFIG.laneColors[lane] || "#68cfff";
}

function seededRandom(seed) {
  var x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/* Mismo generador que la web (src/data/charts.ts + generateNotes de levels/index.ts). */
function generateChart(trackId, durationSec, bpm, difficulty) {
  var events = [];
  var beatInterval = 60 / bpm;
  var noteDensity = 1;
  var chordProbability = 0;
  var tripleProbability = 0;
  if (difficulty === "Normal") { noteDensity = 0.5; chordProbability = 0.15; }
  if (difficulty === "Hard") { noteDensity = 0.25; chordProbability = 0.3; tripleProbability = 0.05; }
  if (difficulty === "Expert") { noteDensity = 0.125; chordProbability = 0.4; tripleProbability = 0.15; }
  if (difficulty === "Easy") { noteDensity = 1; chordProbability = 0.05; }

  var seed = trackId.split("").reduce(function (acc, ch) { return acc + ch.charCodeAt(0); }, 0);
  for (var t = 3; t < durationSec - 2; t += beatInterval * noteDensity) {
    if (seededRandom(seed++) < 0.1) continue;
    var baseLane = Math.floor(seededRandom(seed++) * 4);
    events.push({ time: t, lane: baseLane });
    if (seededRandom(seed++) < chordProbability) {
      var extraLane = Math.floor(seededRandom(seed++) * 4);
      while (extraLane === baseLane) extraLane = Math.floor(seededRandom(seed++) * 4);
      events.push({ time: t, lane: extraLane });
      if (seededRandom(seed++) < tripleProbability) {
        var thirdLane = Math.floor(seededRandom(seed++) * 4);
        while (thirdLane === baseLane || thirdLane === extraLane) thirdLane = Math.floor(seededRandom(seed++) * 4);
        events.push({ time: t, lane: thirdLane });
      }
    }
  }

  var holdChance = difficulty === "Easy" ? 0 : difficulty === "Normal" ? 0.12 : difficulty === "Hard" ? 0.28 : 0.42;
  return events.map(function (event, index) {
    var type = "tap";
    var endTime;
    if (holdChance > 0 && seededRandom(seed + index) < holdChance) {
      type = "hold";
      endTime = Math.round((event.time + 0.5 + seededRandom(seed + index + 999) * 1.0) * 100) / 100;
    }
    return {
      time: Math.round(event.time * 100) / 100 * 1000,
      lane: event.lane,
      type: type,
      endTime: endTime ? Math.round(endTime * 100) / 100 * 1000 : undefined
    };
  });
}

function normalizeChartNote(note, factor) {
  var out = {
    time: Math.max(0, Math.round(Number(note.time) * factor * 1000) / 1000),
    lane: clamp(Math.round(Number(note.lane) || 0), 0, 3),
    type: note.type === "hold" || note.type === "mine" ? note.type : "tap"
  };
  if (out.type === "hold") {
    var end = Number(note.endTime);
    if (isFinite(end) && end > out.time / factor - 0.0001) {
      out.endTime = Math.round(Math.max(out.time + 0.05, end * factor) * 1000) / 1000;
    } else {
      out.endTime = Math.round((out.time + 0.5) * 1000) / 1000;
    }
  }
  return out;
}
function normalizeChartNoteList(list, alreadySeconds) {
  if (!Array.isArray(list) || !list.length) return [];
  var maxTime = 0;
  list.forEach(function (note) {
    var t = Number(note && note.time);
    if (isFinite(t)) maxTime = Math.max(maxTime, t);
  });
  var factor = alreadySeconds ? 1 : (maxTime > 1000 ? 0.001 : 1);
  return list.filter(function (note) { return note && isFinite(Number(note.time)) && Number(note.time) >= 0; })
    .map(function (note) { return normalizeChartNote(note, factor); })
    .sort(function (a, b) { return a.time - b.time || a.lane - b.lane; });
}

function getOfficialChart(trackId, difficulty) {
  var charts = window.MUZIC_OFFICIAL_CHARTS && window.MUZIC_OFFICIAL_CHARTS[trackId];
  if (!charts) return null;
  var wanted = complexityFromDifficulty(difficulty);
  var chart = charts[wanted] || charts.hard || charts.normal || charts.easy || null;
  if (!chart || !Array.isArray(chart.notes)) return null;
  return normalizeChartNoteList(chart.notes, true);
}

function getChartForTrack(track, difficulty) {
  if (!track) return [];
  if (track.chart && Array.isArray(track.chart.notes)) {
    return normalizeChartNoteList(track.chart.notes, true);
  }
  if (track.kind === "official" || track.kind === undefined) {
    var official = getOfficialChart(track.id, difficulty);
    if (official && official.length) return official;
  }
  var generated = generateChart(track.id || "local", Number(track.duration) || 180, Number(track.bpm) || 120, difficulty || track.difficulty || "Normal");
  return generated.map(function (note) {
    return { time: Math.round(note.time) / 1000, lane: note.lane, type: note.type, endTime: note.endTime ? Math.round(note.endTime) / 1000 : undefined };
  });
}

/* ── Récords locales ──────────────────────────────────────── */
function bestScore(track, diff) {
  if (!track) return 0;
  try { return parseInt(localStorage.getItem("muzicmania.offline.best." + track.id + "." + diff) || "0", 10) || 0; } catch (e) { return 0; }
}
function saveBest(track, diff, value) {
  if (!track) return;
  try {
    if (value > bestScore(track, diff)) localStorage.setItem("muzicmania.offline.best." + track.id + "." + diff, String(value));
  } catch (e) {}
}

/* ── Lista de pistas (Solo) con búsqueda, filtros y orden ─── */
function trackOrigin(track) {
  return track && (track.local || track.kind === "local") ? "local" : "official";
}
function trackDiffOrder(track) {
  return (DIFFICULTY_INFO[track && track.difficulty] || DIFFICULTY_INFO.Normal).order;
}
function trackHasComplexity(track, complexity) {
  if (!track) return false;
  return complexityForTrack(track) === complexity;
}
function filterAndSortTracks(tracks, options) {
  options = options || {};
  var query = String(options.search || "").trim().toLowerCase();
  var filterDiff = options.filterDiff || "all";
  var filterComplexity = options.filterComplexity || "all";
  var filterOrigin = options.filterOrigin || "all";
  var sortBy = options.sort || "default";
  var list = (tracks || []).filter(function (track) {
    if (!track) return false;
    if (query) {
      var haystack = (String(track.name || "") + " " + String(track.artist || "") + " " + String(track.album || "") + " " + String(track.difficulty || "")).toLowerCase();
      if (haystack.indexOf(query) === -1) return false;
    }
    if (filterDiff !== "all" && String(track.difficulty) !== filterDiff) return false;
    if (filterComplexity !== "all" && !trackHasComplexity(track, filterComplexity)) return false;
    if (filterOrigin !== "all" && trackOrigin(track) !== filterOrigin) return false;
    return true;
  });
  var diff = options.difficulty || selectedDifficulty;
  list.sort(function (a, b) {
    if (sortBy === "name") return String(a.name || "").localeCompare(String(b.name || ""));
    if (sortBy === "bpm") return (Number(a.bpm) || 0) - (Number(b.bpm) || 0);
    if (sortBy === "duration") return (Number(a.duration) || 0) - (Number(b.duration) || 0);
    if (sortBy === "best") return bestScore(b, diff) - bestScore(a, diff);
    if (sortBy === "difficulty") return trackDiffOrder(a) - trackDiffOrder(b) || String(a.name || "").localeCompare(String(b.name || ""));
    return 0;
  });
  return list;
}
function readSoloOptions() {
  return {
    search: $("solo-search") ? $("solo-search").value : "",
    filterDiff: $("solo-filter-diff") ? $("solo-filter-diff").value : "all",
    filterComplexity: $("solo-filter-complexity") ? $("solo-filter-complexity").value : "all",
    filterOrigin: $("solo-filter-origin") ? $("solo-filter-origin").value : "all",
    sort: $("solo-sort") ? $("solo-sort").value : "default",
    difficulty: selectedDifficulty
  };
}
function trackCardHtml(track) {
  var best = bestScore(track, selectedDifficulty);
  var origin = trackOrigin(track);
  var diffFull = difficultyLabel(track.difficulty || "Normal");
  var diffKey = String(track.difficulty || "Normal");
  var diffIcon = difficultyInfo(diffKey).icon;
  var complexity = complexityForTrack(track);
  var compIcon = complexity === "easy" ? "i-diff-easy" : complexity === "hard" ? "i-diff-hard" : "i-diff-normal";
  var cover = track.cover
    ? '<span class="cover"><img src="' + escapeHtml(track.cover) + '" alt=""></span>'
    : '<span class="cover">♪</span>';
  return cover
    + '<span class="track-copy">'
    + '<span class="tname">' + escapeHtml(track.name) + '</span>'
    + '<span class="tmeta">' + escapeHtml(track.artist || "Local") + ' · ' + Number(track.bpm || 120) + ' BPM · ' + formatTime(track.duration)
    + (track.audio ? '' : ' · ' + escapeHtml(uiText("solo.noAudio", "Sin audio"))) + '</span>'
    + '<span class="track-badges">'
    + '<span class="track-badge diff ' + diffKey.toLowerCase() + '"><svg class="icon"><use href="#' + diffIcon + '"></use></svg>' + escapeHtml(diffFull) + '</span>'
    + '<span class="track-badge comp ' + complexity + '"><svg class="icon"><use href="#' + compIcon + '"></use></svg>' + escapeHtml(complexityLabel(complexity)) + '</span>'
    + '<span class="track-badge origin ' + origin + '">' + escapeHtml(origin === "local" ? uiText("solo.local", "LOCAL") : uiText("solo.official", "OFICIAL")) + '</span>'
    + '</span></span>'
    + '<span class="best">' + escapeHtml(uiText("solo.best", "Mejor local")) + '<strong>' + (best ? formatNumber(best) : "—") + '</strong></span>';
}
function renderTracks() {
  var list = $("track-list");
  if (!list) return;
  var allTracks = TRACKS;
  var visible = filterAndSortTracks(allTracks, readSoloOptions());
  if (!selectedTrack || allTracks.indexOf(selectedTrack) === -1) selectedTrack = visible[0] || allTracks[0] || null;
  else if (visible.indexOf(selectedTrack) === -1 && visible.length) selectedTrack = visible[0];
  list.innerHTML = "";
  if (!visible.length) {
    var empty = document.createElement("p");
    empty.className = "hint empty-list";
    empty.textContent = uiText("solo.empty", "No hay pistas que coincidan con tu búsqueda.");
    list.appendChild(empty);
  }
  visible.forEach(function (track) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "track" + (selectedTrack && track.id === selectedTrack.id ? " selected" : "");
    button.style.setProperty("--accent", track.color || "#68cfff");
    button.innerHTML = trackCardHtml(track);
    button.addEventListener("click", function () {
      selectedTrack = track;
      if (track.local && track.difficulty && DIFFICULTY_INFO[track.difficulty]) {
        selectedDifficulty = track.difficulty;
      }
      renderTracks();
      if (window.MuzicLocalShell) window.MuzicLocalShell.selectedDifficulty = selectedDifficulty;
    });
    list.appendChild(button);
  });
  document.querySelectorAll("#difficulty .diff").forEach(function (button) {
    var diff = button.getAttribute("data-diff");
    button.classList.toggle("active", diff === selectedDifficulty);
    button.style.setProperty("--accent", difficultyInfo(diff).color);
  });
  if ($("start-btn")) $("start-btn").disabled = !selectedTrack || visible.length === 0;
}
function renderSoloDifficultyButtons() {
  document.querySelectorAll("#difficulty .diff").forEach(function (button) {
    var diff = button.getAttribute("data-diff");
    button.innerHTML = difficultyButtonHtml(diff);
    button.style.setProperty("--accent", difficultyInfo(diff).color);
    button.classList.toggle("active", diff === selectedDifficulty);
  });
}

/* ── Estado y puntuación ──────────────────────────────────── */
function resetGameState() {
  return {
    notes: [], totalNotes: 0, notesHit: 0,
    score: 0, combo: 0, maxCombo: 0, mistakes: 0, life: 100, deaths: 0,
    accuracy: 100, kps: 0, progress: 0,
    hits: { perfect: 0, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: 0 },
    isRunning: false, isPaused: false, isGameOver: false, countdownActive: false,
    startTime: 0, pausedTotal: 0, duration: 0, kpsWindow: [],
    activeHolds: [], lanesDown: [false, false, false, false],
    laneFlash: [0, 0, 0, 0], pressFx: [], missAnim: [], judgmentFlash: null,
    chartOffset: 0, audioFailed: false, track: null, difficulty: selectedDifficulty
  };
}

function getElapsed() {
  if (!game) return 0;
  var offset = Number(audioOffset) / 1000;
  if (audio && audio.currentTime > 0) return Math.max(0, audio.currentTime + offset);
  if (!game.startTime) return 0;
  return Math.max(0, (performance.now() - game.startTime - game.pausedTotal) / 1000 + offset);
}

function accuracy() {
  if (!game) return 100;
  var total = 0;
  var weight = 0;
  JUDGMENT_ORDER.forEach(function (key) {
    total += game.hits[key];
    weight += game.hits[key] * JUDGMENT_WEIGHTS[key];
  });
  return total ? Math.max(0, Math.round((weight / total) * 1000) / 10) : 100;
}

function gradeInfo(acc) {
  if (acc >= 98) return { grade: "S", color: "#68cfff", label: uiText("grade.s", "SOBRESALIENTE") };
  if (acc >= 92) return { grade: "A", color: "#00ff88", label: uiText("grade.a", "EXCELENTE") };
  if (acc >= 82) return { grade: "B", color: "#ffd900", label: uiText("grade.b", "BUENA") };
  if (acc >= 65) return { grade: "C", color: "#ff6600", label: uiText("grade.c", "ACEPTABLE") };
  return { grade: "D", color: "#ff2244", label: uiText("grade.d", "MEJORABLE") };
}
function grade(acc) { return gradeInfo(acc).grade; }

function registerJudgments(keys, hitCount) {
  if (!game) return;
  var lifeDelta = 0;
  var hasBreak = false;
  var comboBefore = game.combo;
  var mistakes = 0;
  keys.forEach(function (key) {
    game.hits[key] += 1;
    if (key === "perfect") lifeDelta += 3;
    else if (key === "great") lifeDelta += 1;
    else if (key === "good") lifeDelta += 0;
    else if (key === "meh") { lifeDelta -= 1; hasBreak = true; }
    else if (key === "bad") { lifeDelta -= 2; hasBreak = true; }
    else if (key === "veryBad") { lifeDelta -= 4; hasBreak = true; }
    else if (key === "miss") { lifeDelta -= 6; hasBreak = true; }
    if (key !== "perfect" && key !== "great" && key !== "good") mistakes += 1;
  });
  game.mistakes += mistakes;
  var bonus = hasBreak ? 0 : Math.floor(comboBefore / 10) * 10;
  var flow = hitCount >= 4 ? 4 : hitCount >= 3 ? 3 : hitCount >= 2 ? 2 : 1;
  keys.forEach(function (key) {
    game.score += (SCORE_VALUES[key] + bonus) * flow;
  });
  var previousLife = game.life;
  game.life = clamp(game.life + lifeDelta, 0, 100);
  if (game.life <= 0 && previousLife > 0) game.deaths += 1;
  game.combo = hasBreak ? 0 : game.combo + hitCount;
  game.maxCombo = Math.max(game.maxCombo, game.combo);
  game.accuracy = accuracy();
  var now = performance.now();
  game.kpsWindow.push(now);
  game.kpsWindow = game.kpsWindow.filter(function (stamp) { return now - stamp < 1000; });
  game.kps = game.kpsWindow.length;
  game.progress = game.totalNotes ? Math.min(100, Math.round((game.notesHit / game.totalNotes) * 100)) : 0;
  updateHud();
  if (game.life <= 0) finishGame();
}

function showJudgement(label, color, deltaMs, lane) {
  if (!game) return;
  game.judgmentFlash = {
    text: label,
    color: color,
    time: performance.now(),
    lane: lane == null ? 0 : lane,
    deltaMs: typeof deltaMs === "number" ? deltaMs : undefined
  };
}

function judgeFromDelta(deltaMs) {
  var abs = Math.abs(deltaMs);
  if (abs <= HIT_TOLERANCES.perfect) return "perfect";
  if (abs <= HIT_TOLERANCES.great) return "great";
  if (abs <= HIT_TOLERANCES.good) return "good";
  if (abs <= HIT_TOLERANCES.meh) return "meh";
  if (abs <= HIT_TOLERANCES.bad) return "bad";
  if (abs <= HIT_TOLERANCES.veryBad) return "veryBad";
  return "miss";
}

function nearestNote(lane) {
  var elapsed = getElapsed();
  var best = null;
  var bestDelta = Infinity;
  game.notes.forEach(function (note) {
    if (note.lane !== lane || note.hit || note.missed) return;
    var delta = (note.time - elapsed) * 1000;
    if (Math.abs(delta) < Math.abs(bestDelta)) { bestDelta = delta; best = note; }
  });
  return { note: best, delta: bestDelta };
}

function earlyReleaseHold(note, lane) {
  if (!game || !note) return;
  note.holding = false;
  note.holdResolved = true;
  note.missed = true;
  var index = game.activeHolds.indexOf(note);
  if (index >= 0) game.activeHolds.splice(index, 1);
  game.hits.miss += 1;
  game.mistakes += 1;
  game.combo = 0;
  game.life = clamp(game.life - 6, 0, 100);
  game.accuracy = accuracy();
  game.missAnim.push({ note: { time: note.time, lane: note.lane, y: null }, startTime: performance.now() });
  showJudgement("HOLD MISS", "#ff4444", undefined, lane);
  updateHud();
  if (game.life <= 0) finishGame();
}

function pressLane(lane) {
  if (!game || !game.isRunning || game.isPaused || game.isGameOver || game.countdownActive) return;
  game.lanesDown[lane] = true;
  var found = nearestNote(lane);
  var note = found.note;
  if (!note) return;
  if (note.type === "mine") {
    if (Math.abs(found.delta) <= HIT_TOLERANCES.good) {
      note.hit = true;
      note.missed = true;
      game.life = clamp(game.life - 10, 0, 100);
      game.combo = 0;
      game.mistakes += 1;
      game.score -= 100;
      game.hits.miss += 1;
      game.accuracy = accuracy();
      showJudgement("MINE", "#ff2244", undefined, lane);
      updateHud();
      if (game.life <= 0) finishGame();
    }
    return;
  }
  if (Math.abs(found.delta) > HIT_TOLERANCES.miss) return;
  var key = judgeFromDelta(found.delta);
  if (key === "miss") return;
  note.hit = true;
  game.notesHit += 1;
  game.laneFlash[lane] = performance.now();
  game.pressFx.push({ lane: lane, time: performance.now() });
  if (note.type === "hold" && note.endTime) {
    note.holding = true;
    note.holdResolved = false;
    note.earlyReleased = false;
    game.activeHolds.push(note);
  }
  registerJudgments([key], 1);
  showJudgement(JUDGMENT_LABELS[key], JUDGMENT_COLORS[key], found.delta, lane);
}

function releaseLane(lane) {
  if (!game) return;
  game.lanesDown[lane] = false;
  if (!game.isRunning || game.isPaused || game.isGameOver || game.countdownActive) return;
  var elapsed = getElapsed();
  for (var i = game.activeHolds.length - 1; i >= 0; i -= 1) {
    var note = game.activeHolds[i];
    if (!note.holding || note.holdResolved || note.lane !== lane) continue;
    if (elapsed < (note.endTime || note.time) - HOLD_RELEASE_GRACE) {
      earlyReleaseHold(note, lane);
      return;
    }
  }
}

/* ── HUD ──────────────────────────────────────────────────── */
function getComboColor(combo) {
  if (combo >= 1000) return "hsl(" + ((Date.now() / 10) % 360) + ", 100%, 65%)";
  if (combo >= 500) return "hsl(" + (280 + (combo - 500) * 0.2) + ", 100%, 60%)";
  if (combo >= 250) return "hsl(" + (220 + (combo - 250) * 0.3) + ", 100%, 55%)";
  if (combo >= 100) return "hsl(" + (180 + (combo - 100) * 0.4) + ", 90%, 50%)";
  if (combo >= 50) return "hsl(" + (140 + (combo - 50) * 0.8) + ", 80%, 50%)";
  if (combo >= 10) return "hsl(" + (100 + combo * 0.6) + ", 70%, 50%)";
  return "#ffffff";
}
function getKpsColor(kps) {
  if (kps >= 15) return "hsl(" + ((Date.now() / 15) % 360) + ", 100%, 65%)";
  if (kps >= 12) return "#ff8800";
  if (kps >= 10) return "#ffcc00";
  if (kps >= 7) return "#b400ff";
  if (kps >= 5) return "#68cfff";
  return "#888888";
}
function getMistakesColor(mistakes) {
  var t = Math.min(1, mistakes / 200);
  var g = Math.round(255 * (1 - t));
  return "rgb(255, " + g + ", " + g + ")";
}
function getAccuracyColor(acc) {
  if (acc >= 99) return "hsl(" + ((Date.now() / 20) % 360) + ", 100%, 65%)";
  if (acc >= 95) return "#68cfff";
  if (acc >= 85) return "#00ff88";
  if (acc >= 70) return "#ffd900";
  if (acc >= 50) return "#ff6600";
  return "#ff2244";
}

function buildJudgementCounts() {
  var counts = $("hud-judgements");
  if (!counts) return;
  counts.innerHTML = "";
  JUDGMENT_ORDER.forEach(function (key) {
    var row = document.createElement("div");
    row.className = key;
    var label = document.createElement("span");
    label.textContent = JUDGMENT_LABELS[key];
    var value = document.createElement("strong");
    value.setAttribute("data-jcount", key);
    value.textContent = "0";
    row.append(label, value);
    counts.appendChild(row);
  });
}

function updateHud() {
  if (!game) return;
  var set = function (id, text) { if ($(id)) $(id).textContent = text; };
  set("hud-score", formatNumber(game.score));
  set("hud-combo", game.combo + "x");
  set("hud-maxcombo", game.maxCombo + "x");
  set("hud-kps", String(game.kps));
  set("hud-miss", String(game.mistakes));
  set("hud-acc", game.accuracy + "%");
  set("hud-life-label", Math.round(game.life) + "%");
  if ($("hud-life")) $("hud-life").style.width = clamp(game.life, 0, 100) + "%";
  if ($("hud-combo")) $("hud-combo").style.color = game.combo > 0 ? getComboColor(game.combo) : "#ffffff";
  if ($("hud-combo-bar")) {
    $("hud-combo-bar").style.width = game.combo > 10 ? Math.min(100, game.combo) + "%" : "0%";
    $("hud-combo-bar").style.background = getComboColor(game.combo);
  }
  if ($("hud-acc")) $("hud-acc").style.color = getAccuracyColor(game.accuracy);
  if ($("hud-kps")) $("hud-kps").style.color = getKpsColor(game.kps);
  if ($("hud-miss")) $("hud-miss").style.color = getMistakesColor(game.mistakes);
  var duration = game.duration || (selectedTrack ? selectedTrack.duration : 0) || 1;
  var elapsed = getElapsed();
  set("hud-time", formatTime(elapsed));
  set("hud-time-left", "-" + formatTime(Math.max(0, duration - elapsed)));
  if ($("hud-progress")) $("hud-progress").style.width = clamp((elapsed / duration) * 100, 0, 100) + "%";
  if ($("hud-judgements")) {
    JUDGMENT_ORDER.forEach(function (key) {
      var el = $("hud-judgements").querySelector('[data-jcount="' + key + '"]');
      if (el) el.textContent = String(game.hits[key]);
    });
  }
  if ($("debug-fps")) $("debug-fps").textContent = fps ? String(fps) : "—";
  if ($("debug-notes")) $("debug-notes").textContent = String(game.notes.length);
  if ($("debug-chart")) $("debug-chart").textContent = selectedTrack ? selectedTrack.id : "—";
  if ($("debug-storage")) {
    try { $("debug-storage").textContent = (((localStorage.getItem("muzicmania.local.v1") || "").length) / 1024).toFixed(1) + " KB"; } catch (e) {}
  }
}

function updatePauseInfo() {
  if (!game || !selectedTrack) return;
  var set = function (id, text) { if ($(id)) $(id).textContent = text; };
  set("pause-track-name", selectedTrack.name);
  set("pause-track-meta", difficultyLabel(game.difficulty || selectedDifficulty) + " · " + Number(selectedTrack.bpm || 120) + " BPM");
  set("pause-score", formatNumber(game.score));
  set("pause-acc", game.accuracy + "%");
  set("pause-combo", game.maxCombo + "x");
  set("pause-miss", String(game.mistakes));
  set("pause-life", Math.round(game.life) + "%");
  if ($("pause-disc")) {
    $("pause-disc").textContent = String(selectedTrack.name || "♪").charAt(0).toUpperCase();
    $("pause-disc").style.background = "conic-gradient(from 0deg, " + (selectedTrack.color || "#68cfff") + ", #b400ff, #ff33cc, " + (selectedTrack.color || "#68cfff") + ")";
  }
  syncPauseConfigInputs();
}

function syncPauseConfigInputs() {
  var set = function (id, value) { var el = $(id); if (el) el.value = String(value); };
  set("pause-music-volume", Math.round((Number(musicVolume) || 0.8) * 100));
  set("pause-scroll-speed", Number(scrollSpeed) || 480);
  set("pause-audio-offset", Number(audioOffset) || 0);
}

/* ── Dibujo del juego (estilo useGameEngine) ──────────────── */
function resizeCanvas() {
  var canvas = $("game-canvas");
  if (!canvas) return null;
  var rect = canvas.getBoundingClientRect();
  var dpr = window.devicePixelRatio || 1;
  var width = Math.max(1, Math.floor(rect.width * dpr));
  var height = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  var ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx: ctx, width: rect.width, height: rect.height };
}

function drawDefaultArrow(ctx, cx, cy, size, direction, color, state) {
  ctx.save();
  ctx.translate(cx, cy);
  var rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
  ctx.rotate(rotations[direction] || 0);
  var isPress = state === "press";
  var isFail = state === "fail";
  if (isPress) {
    ctx.shadowBlur = 50;
    ctx.shadowColor = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
  } else if (isFail) {
    ctx.shadowBlur = 6;
    ctx.shadowColor = "#ff2244";
    ctx.globalAlpha *= 0.5;
  } else {
    ctx.shadowBlur = 10;
    ctx.shadowColor = color;
  }
  var s = isPress ? size * 1.08 : size;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.6, s * 0.3);
  ctx.lineTo(s * 0.25, s * 0.15);
  ctx.lineTo(s * 0.25, s);
  ctx.lineTo(-s * 0.25, s);
  ctx.lineTo(-s * 0.25, s * 0.15);
  ctx.lineTo(-s * 0.6, s * 0.3);
  ctx.closePath();
  if (isFail) {
    ctx.fillStyle = color + "33";
    ctx.strokeStyle = color + "44";
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.35);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.moveTo(-s * 0.35, s * 0.35);
    ctx.lineTo(s * 0.35, -s * 0.35);
    ctx.strokeStyle = "#ff2244";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();
  } else if (isPress) {
    var pressGrad = ctx.createLinearGradient(-s, -s, s, s);
    pressGrad.addColorStop(0, "#ffffff");
    pressGrad.addColorStop(1, "#e0e0ff");
    ctx.fillStyle = pressGrad;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    var grad = ctx.createLinearGradient(-s, -s, s, s);
    grad.addColorStop(0, color + "dd");
    grad.addColorStop(1, color + "77");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}
window.drawDefaultArrow = drawDefaultArrow;

function hexToRgba(hex, alpha) {
  var clean = String(hex || "#68cfff").replace("#", "");
  if (clean.length === 3) clean = clean.split("").map(function (c) { return c + c; }).join("");
  var num = parseInt(clean, 16);
  if (!isFinite(num)) return "rgba(104,207,255," + alpha + ")";
  var r = (num >> 16) & 255;
  var g = (num >> 8) & 255;
  var b = num & 255;
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function draw() {
  var size = resizeCanvas();
  if (!size) return;
  var ctx = size.ctx;
  var width = size.width;
  var height = size.height;
  var trackColor = selectedTrack && selectedTrack.color ? selectedTrack.color : "#68cfff";
  var playfieldWidth = Math.min(640, width * 0.52);
  var laneWidth = playfieldWidth / 4;
  var startX = (width - playfieldWidth) / 2;
  var hitZone = height * GAME_CONFIG.hitZoneRatio;
  var elapsed = getElapsed();
  var speed = height * 0.45 * ((Number(scrollSpeed) || 480) / 480);
  var now = performance.now();

  ctx.clearRect(0, 0, width, height);
  var bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, hexToRgba(trackColor, 0.08));
  bg.addColorStop(0.55, "rgba(3, 5, 12, 0.96)");
  bg.addColorStop(1, "#000000");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  var vignette = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.2, width / 2, height / 2, Math.max(width, height) * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  for (var lane = 0; lane < 4; lane += 1) {
    var x = startX + lane * laneWidth;
    ctx.fillStyle = lane % 2 === 0 ? "rgba(255,255,255,0.018)" : "rgba(255,255,255,0.038)";
    ctx.fillRect(x, 0, laneWidth, height);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(startX, 0); ctx.lineTo(startX, height); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(startX + playfieldWidth, 0); ctx.lineTo(startX + playfieldWidth, height); ctx.stroke();

  var comboColor = getComboColor(game ? game.combo : 0);

  if (showHitZones) {
    var zones = [
      { ms: HIT_TOLERANCES.perfect, color: "rgba(104,207,255,0.08)" },
      { ms: HIT_TOLERANCES.great, color: "rgba(180,0,255,0.06)" },
      { ms: HIT_TOLERANCES.good, color: "rgba(0,255,136,0.05)" },
      { ms: HIT_TOLERANCES.meh, color: "rgba(255,217,0,0.04)" },
      { ms: HIT_TOLERANCES.bad, color: "rgba(255,102,0,0.03)" },
      { ms: HIT_TOLERANCES.veryBad, color: "rgba(255,34,68,0.03)" }
    ];
    zones.forEach(function (zone) {
      var px = (zone.ms / 1000) * speed;
      ctx.fillStyle = zone.color;
      ctx.fillRect(startX, hitZone - px, playfieldWidth, px * 2);
    });
  }

  var arrowSize = Math.min(46, Math.max(22, laneWidth * 0.3));
  var flash = game ? game.laneFlash : [0, 0, 0, 0];
  for (var r = 0; r < 4; r += 1) {
    var cxr = startX + r * laneWidth + laneWidth / 2;
    var since = game ? now - (flash[r] || 0) : 999;
    var alpha = since < 120 ? 1 - since / 120 : 0;
    ctx.save();
    ctx.globalAlpha = 0.28 + alpha * 0.62;
    drawDefaultArrow(ctx, cxr, hitZone, arrowSize, r, laneColor(r), alpha > 0 || (game && game.lanesDown[r]) ? "press" : "normal");
    ctx.restore();
    if (showHitZones) {
      var rzones = [
        { ms: HIT_TOLERANCES.perfect, c: "#68cfff" },
        { ms: HIT_TOLERANCES.great, c: "#b400ff" },
        { ms: HIT_TOLERANCES.good, c: "#00ff88" },
        { ms: HIT_TOLERANCES.meh, c: "#ffd900" },
        { ms: HIT_TOLERANCES.bad, c: "#ff6600" },
        { ms: HIT_TOLERANCES.veryBad, c: "#ff2244" }
      ];
      rzones.forEach(function (zone) {
        var px = (zone.ms / 1000) * speed;
        ctx.strokeStyle = zone.c + "22";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(cxr, hitZone, px, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      });
    }
  }

  ctx.strokeStyle = comboColor + "99";
  ctx.lineWidth = 3;
  ctx.shadowBlur = 15;
  ctx.shadowColor = comboColor;
  ctx.beginPath(); ctx.moveTo(startX, hitZone); ctx.lineTo(startX + playfieldWidth, hitZone); ctx.stroke();
  ctx.shadowBlur = 0;

  if (!game) return;

  game.missAnim = game.missAnim.filter(function (item) { return now - item.startTime < 200; });
  game.missAnim.forEach(function (item) {
    var age = now - item.startTime;
    var fade = 1 - age / 200;
    var color = laneColor(item.note.lane);
    var cx = startX + item.note.lane * laneWidth + laneWidth / 2;
    var ny = item.note.y != null ? item.note.y : hitZone;
    ctx.save();
    ctx.globalAlpha = fade * 0.7;
    drawDefaultArrow(ctx, cx, ny, arrowSize, item.note.lane, color, "fail");
    ctx.globalAlpha = fade * 0.5;
    ctx.fillStyle = "#ff4444";
    ctx.font = 'bold 24px "Rajdhani", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("MISS", cx, ny - 45);
    ctx.restore();
  });

  game.notes.forEach(function (note) {
    if (note.missed) return;
    var isHolding = note.type === "hold" && note.hit && note.holding && note.endTime && elapsed < note.endTime;
    if (note.hit && !isHolding) return;
    var timeToHit = note.time - elapsed;
    var y = hitZone - timeToHit * speed;
    if (y > height + 140) return;
    if (y < -160 && !isHolding) return;
    var cx = startX + note.lane * laneWidth + laneWidth / 2;
    var color = laneColor(note.lane);

    if (note.type === "hold" && note.endTime) {
      var headY = isHolding ? hitZone : y;
      var tailY = hitZone - (note.endTime - elapsed) * speed;
      if (tailY < headY) {
        var trailWidth = Math.max(18, laneWidth * 0.22);
        var trail = ctx.createLinearGradient(0, tailY, 0, headY);
        trail.addColorStop(0, hexToRgba(color, 0.12));
        trail.addColorStop(1, hexToRgba(color, 0.55));
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = color;
        ctx.fillStyle = trail;
        ctx.fillRect(cx - trailWidth / 2, tailY, trailWidth, headY - tailY);
        ctx.fillStyle = color;
        ctx.fillRect(cx - trailWidth * 0.62, tailY - 5, trailWidth * 1.24, 9);
        ctx.restore();
      }
    }

    if (note.hit) return;
    var nearMiss = Math.abs(timeToHit * 1000) <= HIT_TOLERANCES.miss;
    var fadeAlpha = !nearMiss && timeToHit < 0 ? 0.3 : 1;
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    if (note.type === "mine") {
      ctx.shadowBlur = 22;
      ctx.shadowColor = "#ff2244";
      ctx.fillStyle = "#ff2244";
      ctx.beginPath();
      ctx.arc(cx, y, arrowSize * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = 'bold ' + Math.round(arrowSize * 0.55) + 'px "Rajdhani", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("×", cx, y + 1);
      ctx.textBaseline = "alphabetic";
    } else {
      drawDefaultArrow(ctx, cx, y, arrowSize, note.lane, color, "normal");
    }
    ctx.restore();
  });

  game.pressFx = game.pressFx.filter(function (p) { return now - p.time < 200; });
  game.pressFx.forEach(function (p) {
    var age = now - p.time;
    var alpha = 1 - age / 200;
    var cx = startX + p.lane * laneWidth + laneWidth / 2;
    var radius = 20 + age * 0.8;
    ctx.save();
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = laneColor(p.lane);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, hitZone, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = alpha * 0.2;
    ctx.fillStyle = laneColor(p.lane);
    ctx.beginPath(); ctx.arc(cx, hitZone, radius * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  if (game.judgmentFlash) {
    var jf = game.judgmentFlash;
    var jage = now - jf.time;
    var cx = startX + jf.lane * laneWidth + laneWidth / 2;
    if (jage < 600) {
      var jalpha = jage < 100 ? jage / 100 : 1 - (jage - 100) / 500;
      var yOff = hitZone - 84 - jage * 0.1;
      ctx.save();
      ctx.globalAlpha = clamp(jalpha, 0, 1);
      ctx.fillStyle = jf.text === "PERFECT" ? "hsl(" + ((now / 8) % 360) + ", 100%, 65%)" : jf.color;
      ctx.font = 'bold 36px "Rajdhani", sans-serif';
      ctx.textAlign = "center";
      ctx.shadowBlur = 20;
      ctx.shadowColor = jf.text === "PERFECT" ? "#68cfff" : jf.color;
      ctx.fillText(jf.text, cx, yOff);
      if (showEarlyLate && jf.deltaMs !== undefined && !msPrecision) {
        ctx.font = 'bold 18px "Rajdhani", sans-serif';
        ctx.fillStyle = jf.text === "PERFECT" ? "#ffffff" : jf.color;
        ctx.fillText(jf.deltaMs > 0 ? "LATE" : "EARLY", cx, yOff + 26);
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    if (showEarlyLate && jf.deltaMs !== undefined && msPrecision && jage < 3000) {
      var msAlpha = jage < 2500 ? 1 : Math.max(0, 1 - (jage - 2500) / 500);
      if (msAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = msAlpha;
        ctx.font = 'bold 18px "Rajdhani", sans-serif';
        ctx.textAlign = "center";
        var msVal = (jf.deltaMs / 1000).toFixed(2);
        var sign = jf.deltaMs >= 0 ? "+" : "";
        var textMs = sign + msVal + "ms  " + (jf.deltaMs > 0 ? "LATE" : "EARLY");
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 3;
        ctx.strokeText(textMs, cx, hitZone);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(textMs, cx, hitZone);
        ctx.restore();
      }
    }
    if (jage >= 600 && (!showEarlyLate || !msPrecision || jage >= 3000)) game.judgmentFlash = null;
  }

  var labels = inputMode === "arrows" ? ["←", "↓", "↑", "→"] : inputMode === "wasd" ? ["A", "S", "W", "D"] : inputMode === "custom" ? customKeys.map(function (key) { return String(key || "").toUpperCase(); }) : ["D", "F", "J", "K"];
  for (var l = 0; l < 4; l += 1) {
    var lx = startX + l * laneWidth + laneWidth / 2;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = '700 13px "Rajdhani", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(labels[l], lx, hitZone + 46);
    ctx.strokeStyle = laneColor(l) + "66";
    ctx.lineWidth = 2;
    ctx.strokeRect(startX + l * laneWidth + 12, hitZone + 56, laneWidth - 24, 26);
  }
}

/* ── Bucle de juego ───────────────────────────────────────── */
function tick() {
  if (!game || !game.isRunning || game.isPaused || game.isGameOver) return;
  var nowMs = performance.now();
  if (lastTick) fps = Math.round(1000 / Math.max(1, nowMs - lastTick));
  lastTick = nowMs;
  var elapsed = getElapsed();

  // Resolución de holds activos
  for (var h = game.activeHolds.length - 1; h >= 0; h -= 1) {
    var hold = game.activeHolds[h];
    if (!hold.holding || hold.holdResolved) { game.activeHolds.splice(h, 1); continue; }
    var end = hold.endTime || hold.time;
    if (elapsed >= end - HOLD_RELEASE_GRACE) {
      hold.holding = false;
      hold.holdResolved = true;
      game.activeHolds.splice(h, 1);
      showJudgement("GOOD", JUDGMENT_COLORS.good, undefined, hold.lane);
    } else if (!game.lanesDown[hold.lane] || hold.earlyReleased) {
      earlyReleaseHold(hold, hold.lane);
      if (!game || game.isGameOver) return;
    }
  }

  // Detección de misses
  var misses = 0;
  var changed = false;
  game.notes.forEach(function (note) {
    if (note.hit || note.missed) return;
    if (elapsed > note.time + HIT_TOLERANCES.miss / 1000) {
      note.missed = true;
      note.hit = true;
      var y = (GAME_CONFIG.hitZoneRatio * (($("game-canvas") ? $("game-canvas").getBoundingClientRect().height : 720))) - (note.time - elapsed) * (($("game-canvas") ? $("game-canvas").getBoundingClientRect().height : 720) * 0.45 * ((Number(scrollSpeed) || 480) / 480));
      game.missAnim.push({ note: { time: note.time, lane: note.lane, y: y }, startTime: performance.now() });
      misses += note.type === "hold" && note.endTime ? 2 : 1;
      changed = true;
    }
  });
  if (misses > 0) {
    var missKeys = [];
    for (var m = 0; m < misses; m += 1) missKeys.push("miss");
    registerJudgments(missKeys, misses);
    if (!game || game.isGameOver) return;
  }
  if (changed) updateHud();
  draw();
  updateHud();
  if (!game.isGameOver) {
    if (audio && audio.ended) { finishGame(); return; }
    if (elapsed >= game.duration || (game.notesHit >= game.totalNotes && game.totalNotes > 0 && game.activeHolds.length === 0 && elapsed > 2)) { finishGame(); return; }
  }
  if (game.isRunning && !game.isPaused) raf = requestAnimationFrame(tick);
}

/* ── Inicio / fin / pausa ─────────────────────────────────── */
function prepareTrackGame(track, difficulty) {
  var chartOffset = Number(track.offset != null ? track.offset : (track.chart && track.chart.offset) || 0) || 0;
  chartOffset = clamp(chartOffset, -30, 30);
  var notes = getChartForTrack(track, difficulty).map(function (note) {
    var out = {
      time: Math.max(0, note.time + chartOffset),
      lane: note.lane,
      type: note.type
    };
    if (note.type === "hold" && note.endTime) out.endTime = Math.max(out.time + 0.05, note.endTime + chartOffset);
    return out;
  }).sort(function (a, b) { return a.time - b.time || a.lane - b.lane; });
  return notes;
}

function startGame() {
  if (!selectedTrack) return;
  if (window.MuzicVersus && typeof window.MuzicVersus.stop === "function") {
    try { window.MuzicVersus.stop(); } catch (e) {}
  }
  stopGame();
  game = resetGameState();
  var track = selectedTrack;
  game.track = track;
  game.difficulty = selectedDifficulty;
  game.duration = Number(track.duration) || 180;
  game.chartOffset = Number(track.offset != null ? track.offset : (track.chart && track.chart.offset) || 0) || 0;
  game.notes = prepareTrackGame(track, selectedDifficulty).map(function (note) {
    return Object.assign({ hit: false, missed: false, holding: false, holdResolved: false }, note);
  });
  game.totalNotes = game.notes.length;
  game.startTime = performance.now();
  game.isRunning = true;
  game.isPaused = false;
  game.isGameOver = false;
  isRunning = true;
  isPaused = false;

  audio = track.audio ? new Audio(track.audio) : null;
  if (audio) {
    audio.volume = effectiveMusicVolume();
    audio.addEventListener("error", function () { if (game) game.audioFailed = true; });
    audio.play().catch(function () { if (game) game.audioFailed = true; });
  }

  if ($("hud-track-name")) $("hud-track-name").textContent = track.name || "—";
  if ($("hud-track-artist")) $("hud-track-artist").textContent = (track.artist || "Local") + " · " + difficultyLabel(selectedDifficulty);
  if ($("hud-track-disc")) {
    $("hud-track-disc").textContent = String(track.name || "♪").charAt(0).toUpperCase();
    $("hud-track-disc").style.background = "conic-gradient(from 0deg, " + (track.color || "#68cfff") + ", #b400ff, #ff33cc, " + (track.color || "#68cfff") + ")";
  }
  if ($("menu")) $("menu").style.display = "none";
  if ($("game")) $("game").classList.add("active");
  if ($("pause-screen")) $("pause-screen").classList.add("hidden");
  if ($("countdown")) $("countdown").classList.add("hidden");
  if ($("results")) $("results").classList.remove("active");
  if ($("pause-config-panel")) $("pause-config-panel").classList.add("hidden");
  buildJudgementCounts();
  updateHud();
  lastFrame = performance.now();
  draw();
  raf = requestAnimationFrame(tick);
}

function stopGame() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  clearInterval(countdownTimer);
  countdownTimer = null;
  resumeToken += 1;
  if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
  isRunning = false;
  isPaused = false;
  if (game) {
    game.isRunning = false;
    game.isPaused = false;
    game.countdownActive = false;
  }
  if ($("pause-screen")) $("pause-screen").classList.add("hidden");
  if ($("countdown")) $("countdown").classList.add("hidden");
  if ($("pause-config-panel")) $("pause-config-panel").classList.add("hidden");
}

function finishGame() {
  if (!game || game.isGameOver) return;
  game.isGameOver = true;
  game.isRunning = false;
  game.isPaused = false;
  isRunning = false;
  isPaused = false;
  cancelAnimationFrame(raf);
  raf = 0;
  clearInterval(countdownTimer);
  countdownTimer = null;
  resumeToken += 1;
  if (audio) { try { audio.pause(); } catch (e) {} }
  if ($("pause-screen")) $("pause-screen").classList.add("hidden");
  if ($("countdown")) $("countdown").classList.add("hidden");

  var acc = accuracy();
  var previous = bestScore(selectedTrack, selectedDifficulty);
  saveBest(selectedTrack, selectedDifficulty, game.score);
  var info = gradeInfo(acc);
  var set = function (id, text) { if ($(id)) $(id).textContent = text; };
  set("result-track", selectedTrack.name + " · " + difficultyLabel(selectedDifficulty));
  set("result-grade", info.grade);
  if ($("result-grade")) $("result-grade").style.color = info.color;
  set("result-grade-label", info.label);
  set("result-score", formatNumber(game.score));
  set("result-acc", acc + "%");
  set("result-combo", game.maxCombo + "x");
  set("result-miss", String(game.mistakes));
  set("result-kps", String(game.kps));
  set("result-notes", game.notesHit + " / " + game.totalNotes);
  if ($("result-new-best")) $("result-new-best").classList.toggle("hidden", !(game.score > previous && game.score > 0));
  var hitsEl = $("result-hits");
  if (hitsEl) {
    hitsEl.innerHTML = "";
    JUDGMENT_ORDER.forEach(function (key) {
      var box = document.createElement("div");
      box.className = "result-hit " + key;
      var value = document.createElement("strong");
      value.textContent = String(game.hits[key]);
      value.style.color = JUDGMENT_COLORS[key];
      var label = document.createElement("span");
      label.textContent = JUDGMENT_LABELS[key];
      box.append(value, label);
      hitsEl.appendChild(box);
    });
  }
  if ($("results")) $("results").classList.add("active");
}

function backToMenu() {
  stopGame();
  if ($("results")) $("results").classList.remove("active");
  if ($("game")) $("game").classList.remove("active");
  if ($("menu")) $("menu").style.display = "flex";
  renderTracks();
  if (window.MuzicLocalShell && typeof window.MuzicLocalShell.currentView === "string") {
    try { window.MuzicLocalShell.showView("solo"); } catch (e) {}
  }
}

function pauseGame() {
  if (!game || !game.isRunning || game.isPaused || game.isGameOver) return;
  if (game.countdownActive) return;
  if (window.MuzicLocalShell && window.MuzicLocalShell.currentView && window.MuzicLocalShell.currentView !== "solo") return;
  game.isPaused = true;
  isPaused = true;
  pausedAt = performance.now();
  if (audio) { try { audio.pause(); } catch (e) {} }
  cancelAnimationFrame(raf);
  raf = 0;
  game.lanesDown = [false, false, false, false];
  updatePauseInfo();
  if ($("pause-screen")) $("pause-screen").classList.remove("hidden");
  if ($("countdown")) $("countdown").classList.add("hidden");
  if ($("pause-config-panel")) $("pause-config-panel").classList.add("hidden");
}

function cancelResumeCountdown() {
  clearInterval(countdownTimer);
  countdownTimer = null;
  resumeToken += 1;
  if (game) game.countdownActive = false;
  if ($("countdown")) $("countdown").classList.add("hidden");
}

function resumeGame() {
  if (!game || !game.isPaused || game.isGameOver || game.countdownActive) return;
  if ($("pause-screen")) $("pause-screen").classList.add("hidden");
  if ($("pause-config-panel")) $("pause-config-panel").classList.add("hidden");
  syncPauseConfigInputs();
  var countdown = $("countdown");
  if (!countdown) {
    game.isPaused = false;
    isPaused = false;
    game.pausedTotal += performance.now() - pausedAt;
    if (audio) audio.play().catch(function () {});
    raf = requestAnimationFrame(tick);
    return;
  }
  clearInterval(countdownTimer);
  var token = ++resumeToken;
  var value = 3;
  game.countdownActive = true;
  countdown.textContent = String(value);
  countdown.classList.remove("hidden");
  countdownTimer = setInterval(function () {
    if (!game || token !== resumeToken) { clearInterval(countdownTimer); return; }
    value -= 1;
    if (value > 0) {
      countdown.textContent = String(value);
      return;
    }
    if (value === 0) {
      countdown.textContent = uiText("game.go", "¡YA!");
      return;
    }
    clearInterval(countdownTimer);
    countdownTimer = null;
    countdown.classList.add("hidden");
    game.countdownActive = false;
    game.pausedTotal += performance.now() - pausedAt;
    game.isPaused = false;
    isPaused = false;
    if (audio) audio.play().catch(function () {});
    lastTick = 0;
    raf = requestAnimationFrame(tick);
  }, 800);
}

function togglePause() {
  if (!game || !game.isRunning || game.isGameOver) return;
  if (window.MuzicLocalShell && window.MuzicLocalShell.currentView && window.MuzicLocalShell.currentView !== "solo") return;
  if (game.countdownActive) {
    cancelResumeCountdown();
    game.isPaused = true;
    isPaused = true;
    updatePauseInfo();
    if ($("pause-screen")) $("pause-screen").classList.remove("hidden");
    return;
  }
  if (game.isPaused) resumeGame();
  else pauseGame();
}

window.MuzicGame = {
  pause: pauseGame,
  resume: resumeGame,
  togglePause: togglePause,
  stop: stopGame,
  start: startGame,
  state: function () { return game; },
  refreshTracks: renderTracks
};

window.showCloseDialog = function () {
  try { window.__TAURI_INTERNALS__.invoke("offline_game_close"); } catch (e) { window.close(); }
};

/* ── Entrada e inicialización ─────────────────────────────── */
function isEditableTarget(target) {
  if (!target) return false;
  var tag = String(target.tagName || "").toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable === true;
}
function inputAllowedForSolo() {
  if (window.MuzicLocalShell && window.MuzicLocalShell.currentView && window.MuzicLocalShell.currentView !== "solo") return false;
  return true;
}
function keyToLane(key) {
  if (key.indexOf("arrow") === 0) return { arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 }[key];
  if (inputMode === "wasd") return { a: 0, s: 1, w: 2, d: 3 }[key];
  if (inputMode === "custom") {
    var idx = customKeys.map(function (k) { return String(k || "").toLowerCase(); }).indexOf(key);
    return idx >= 0 ? idx : undefined;
  }
  return { d: 0, f: 1, j: 2, k: 3 }[key];
}

window.refreshLocalGameLanguage = function () {
  renderSoloDifficultyButtons();
  renderTracks();
  if (game) {
    if ($("hud-track-artist") && selectedTrack) {
      $("hud-track-artist").textContent = (selectedTrack.artist || "Local") + " · " + difficultyLabel(game.difficulty || selectedDifficulty);
    }
    updateHud();
    if (!isPaused) updatePauseInfo();
  }
  if (selectedTrack) {
    if ($("hud-track-artist")) $("hud-track-artist").textContent = (selectedTrack.artist || "Local") + " · " + difficultyLabel(selectedDifficulty);
  }
  if ($("results") && $("results").classList.contains("active") && game) {
    if ($("result-track") && selectedTrack) $("result-track").textContent = selectedTrack.name + " · " + difficultyLabel(game.difficulty || selectedDifficulty);
    if ($("result-grade-label")) $("result-grade-label").textContent = gradeInfo(accuracy()).label;
  }
};

function init() {
  if (window.self !== window.top) {
    var frameClose = $("close-app");
    if (frameClose) frameClose.style.display = "none";
  }
  renderSoloDifficultyButtons();
  buildJudgementCounts();
  document.querySelectorAll("#difficulty .diff").forEach(function (button) {
    button.addEventListener("click", function () {
      selectedDifficulty = button.getAttribute("data-diff");
      document.querySelectorAll("#difficulty .diff").forEach(function (item) {
        item.classList.toggle("active", item === button);
      });
      if (window.MuzicLocalShell) window.MuzicLocalShell.selectedDifficulty = selectedDifficulty;
      renderTracks();
    });
  });
  ["solo-search", "solo-filter-diff", "solo-filter-complexity", "solo-filter-origin", "solo-sort"].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener("input", renderTracks);
    el.addEventListener("change", renderTracks);
  });
  renderTracks();
  $("start-btn")?.addEventListener("click", startGame);
  $("retry-btn")?.addEventListener("click", startGame);
  $("back-btn")?.addEventListener("click", backToMenu);
  $("pause-btn")?.addEventListener("click", togglePause);
  $("pause-resume")?.addEventListener("click", resumeGame);
  $("pause-restart")?.addEventListener("click", function () {
    if ($("pause-screen")) $("pause-screen").classList.add("hidden");
    startGame();
  });
  $("pause-config")?.addEventListener("click", function () {
    var panel = $("pause-config-panel");
    if (!panel) return;
    syncPauseConfigInputs();
    panel.classList.toggle("hidden");
  });
  $("pause-config-close")?.addEventListener("click", function () {
    if ($("pause-config-panel")) $("pause-config-panel").classList.add("hidden");
  });
  $("pause-music-volume")?.addEventListener("input", function (event) {
    var val = Number(event.target.value) / 100;
    if (window.MuzicLocalShell && typeof window.MuzicLocalShell.setSetting === "function") window.MuzicLocalShell.setSetting("musicVolume", val);
    else { musicVolume = val; applyGameAudioVolume(); }
  });
  $("pause-scroll-speed")?.addEventListener("input", function (event) {
    var val = Number(event.target.value) || 480;
    if (window.MuzicLocalShell && typeof window.MuzicLocalShell.setSetting === "function") window.MuzicLocalShell.setSetting("scrollSpeed", val);
    else scrollSpeed = val;
  });
  $("pause-audio-offset")?.addEventListener("input", function (event) {
    var val = Number(event.target.value) || 0;
    if (window.MuzicLocalShell && typeof window.MuzicLocalShell.setSetting === "function") window.MuzicLocalShell.setSetting("audioOffset", val);
    else audioOffset = val;
  });
  $("pause-exit")?.addEventListener("click", backToMenu);
  $("close-app")?.addEventListener("click", function () {
    try {
      if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) window.__TAURI_INTERNALS__.invoke("offline_game_close");
      else window.close();
    } catch (e) { window.close(); }
  });
  window.addEventListener("resize", function () { if (game && game.isRunning && !game.isPaused) draw(); });
  window.addEventListener("blur", function () { if (game && game.isRunning && !game.isGameOver) pauseGame(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && game && game.isRunning && !game.isGameOver) pauseGame();
  });
  document.addEventListener("contextmenu", function (event) { event.preventDefault(); });
  document.addEventListener("keydown", function (event) {
    if (isEditableTarget(event.target)) return;
    var key = String(event.key || "").toLowerCase();
    if (event.repeat) {
      if (key === "escape" && inputAllowedForSolo()) event.preventDefault();
      return;
    }
    if (key === "escape") {
      if (game && game.isRunning && inputAllowedForSolo()) {
        event.preventDefault();
        togglePause();
      }
      return;
    }
    if (game && game.isRunning && !game.isGameOver && !game.isPaused && inputAllowedForSolo()) {
      var lane = keyToLane(key);
      if (lane !== undefined) {
        event.preventDefault();
        pressLane(lane);
        return;
      }
    }
    if (event.key === "F5" || event.key === "F12" || (event.ctrlKey && ["p", "r", "f", "s", "u"].indexOf(key) !== -1)) event.preventDefault();
  });
  document.addEventListener("keyup", function (event) {
    if (isEditableTarget(event.target)) return;
    var key = String(event.key || "").toLowerCase();
    var lane = keyToLane(key);
    if (lane !== undefined) releaseLane(lane);
  });
  window.addEventListener("message", function (event) {
    var data = event && event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "muzic-volume") {
      updateMasterVolume(data.volume != null ? data.volume : data.value);
    }
  });
  window.addEventListener("storage", function (event) {
    if (event.key === "muzic_launcher_master_volume") updateMasterVolume(null);
  });
}

/* API de apoyo para local-versus.js y local.js */
window.MuzicGameHelpers = {
  difficultyInfo: difficultyInfo,
  difficultyLabel: difficultyLabel,
  complexityFromDifficulty: complexityFromDifficulty,
  complexityLabel: complexityLabel,
  complexityForTrack: complexityForTrack,
  difficultyButtonHtml: difficultyButtonHtml,
  getChartForTrack: getChartForTrack,
  normalizeChartNoteList: normalizeChartNoteList,
  filterAndSortTracks: filterAndSortTracks,
  trackCardHtml: trackCardHtml,
  trackOrigin: trackOrigin,
  formatNumber: formatNumber,
  formatTime: formatTime,
  bestScore: bestScore,
  saveBest: saveBest,
  laneColor: laneColor,
  getComboColor: getComboColor,
  getKpsColor: getKpsColor,
  getMistakesColor: getMistakesColor,
  getAccuracyColor: getAccuracyColor,
  gradeInfo: gradeInfo,
  JUDGMENT_COLORS: JUDGMENT_COLORS,
  JUDGMENT_LABELS: JUDGMENT_LABELS,
  JUDGMENT_ORDER: JUDGMENT_ORDER,
  JUDGMENT_WEIGHTS: JUDGMENT_WEIGHTS,
  HIT_TOLERANCES: HIT_TOLERANCES,
  HOLD_RELEASE_GRACE: HOLD_RELEASE_GRACE,
  SCORE_VALUES: SCORE_VALUES,
  GAME_CONFIG: GAME_CONFIG
};

if (document.readyState === "complete" || document.readyState === "interactive") init();
else document.addEventListener("DOMContentLoaded", init);
