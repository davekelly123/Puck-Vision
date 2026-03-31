/**
 * Puck Vision — GAA Hurling Moment Tagger
 * Vanilla JS, YouTube IFrame API, localStorage, PWA
 */

'use strict';

/* ═══════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════ */
const STORAGE_PREFIX  = 'puckvision_';
const CLIP_WINDOW     = 15;    // seconds before/after a tag
const MERGE_GAP       = 30;    // merge tags within 30s of each other
const DOUBLE_TAP_MS   = 300;   // max ms between two taps for double-tap
const HOLD_MS         = 400;   // ms to hold before 2× speed activates
const SEEK_FORWARD_S  = 10;    // seconds to jump on right double-tap
const TICK_MS         = 250;   // timestamp / progress bar refresh rate

/* ═══════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════ */
let ytPlayer       = null;
let ytReady        = false;
let currentVideoId = null;
let tags           = [];
let isTagMenuOpen  = false;
let pendingTagTime = null;
let tickTimer      = null;
let clipMode       = null;
let clipWatcher    = null;
let isFullscreen   = false;
let isScrubbing    = false;

// Touch / gesture state
let lastTapTime    = 0;
let lastTapSide    = null;   // 'left' | 'right'
let lastTapTimer   = null;
let holdTimer      = null;
let is2xActive     = false;

// Edit state
let editingTagId   = null;
let editingTagType = null;

/* ═══════════════════════════════════════════════════
   ELEMENT REFS
═══════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const screens = {
  home:   $('screen-home'),
  player: $('screen-player'),
  review: $('screen-review'),
};

const urlInput         = $('url-input');
const btnStart         = $('btn-start');
const resumeSection    = $('resume-section');
const resumeList       = $('resume-list');
const tapOverlay       = $('tap-overlay');
const tapFlash         = $('tap-flash');
const seekFeedback     = $('seek-feedback');
const speedIndicator   = $('speed-indicator');
const playerTs         = $('player-timestamp');
const tagBadge         = $('tag-count-badge');
const btnFinish        = $('btn-finish');
const btnFullscreen    = $('btn-fullscreen');
const fsIconExpand     = $('fs-icon-expand');
const fsIconShrink     = $('fs-icon-shrink');
const progressBar      = $('progress-bar');
const progressCurrent  = $('progress-current-time');
const progressDuration = $('progress-duration');
const tagMenu          = $('tag-menu');
const tagMenuBackdrop  = $('tag-menu-backdrop');
const tagMenuTime      = $('tag-menu-time');
const btnCancelTag     = $('btn-cancel-tag');
const customNeg        = $('custom-negative');
const customPos        = $('custom-positive');
const btnBackToPlayer  = $('btn-back-to-player');
const reviewList       = $('review-list');
const reviewStats      = $('review-stats');
const reviewEmpty      = $('review-empty');
const btnExport        = $('btn-export');
const clipBar          = $('clip-bar');
const clipLabel        = $('clip-label');
const btnBackFull      = $('btn-back-full');
const exportModal      = $('export-modal');
const exportBackdrop   = $('export-backdrop');
const exportText       = $('export-text');
const btnCopyExport    = $('btn-copy-export');
const btnShareExport   = $('btn-share-export');
const btnCloseExport   = $('btn-close-export');
const editModal        = $('edit-modal');
const editBackdrop     = $('edit-backdrop');
const editLabelInput   = $('edit-label-input');
const btnSaveEdit      = $('btn-save-edit');
const btnDeleteTag     = $('btn-delete-tag');
const btnCancelEdit    = $('btn-cancel-edit');
const editTypeNeg      = $('edit-type-neg');
const editTypePos      = $('edit-type-pos');

/* ═══════════════════════════════════════════════════
   UTILITY: TAG DATA
═══════════════════════════════════════════════════ */
function createTag(time, type, label) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    time,
    type,
    label,
    clipStart: Math.max(0, time - CLIP_WINDOW),
    clipEnd: time + CLIP_WINDOW,
  };
}

/* ═══════════════════════════════════════════════════
   UTILITY: MERGE CLIP WINDOWS
═══════════════════════════════════════════════════ */
function computeMergedWindows(tagList) {
  if (!tagList.length) return tagList;
  const sorted = [...tagList].sort((a, b) => a.time - b.time);
  const groups = [];
  let group = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].time - sorted[i - 1].time <= MERGE_GAP) {
      group.push(sorted[i]);
    } else {
      groups.push(group);
      group = [sorted[i]];
    }
  }
  groups.push(group);
  const result = [];
  for (const g of groups) {
    const windowStart = Math.max(0, g[0].time - CLIP_WINDOW);
    const windowEnd   = g[g.length - 1].time + CLIP_WINDOW;
    const merged      = g.length > 1;
    for (const t of g) {
      result.push({ ...t, clipStart: windowStart, clipEnd: windowEnd, merged });
    }
  }
  return result;
}

/* ═══════════════════════════════════════════════════
   UTILITY: FORMAT
═══════════════════════════════════════════════════ */
function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const s  = Math.floor(seconds);
  const m  = Math.floor(s / 60);
  const h  = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function extractVideoId(url) {
  if (!url) return null;
  url = url.trim();
  let m = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  m = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  m = url.match(/embed\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  m = url.match(/shorts\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
  return null;
}

/* ═══════════════════════════════════════════════════
   LOCALSTORAGE
═══════════════════════════════════════════════════ */
function storageKey(id)   { return STORAGE_PREFIX + id; }

function saveTags(videoId, tagList) {
  try { localStorage.setItem(storageKey(videoId), JSON.stringify(tagList)); }
  catch (e) { console.warn('localStorage write failed', e); }
}

function loadTags(videoId) {
  try { const r = localStorage.getItem(storageKey(videoId)); return r ? JSON.parse(r) : []; }
  catch { return []; }
}

function getAllSessions() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
    const videoId = key.slice(STORAGE_PREFIX.length);
    try {
      const t = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(t) && t.length > 0) out.push({ videoId, count: t.length });
    } catch { /* skip */ }
  }
  return out;
}

/* ═══════════════════════════════════════════════════
   SCREEN NAV
═══════════════════════════════════════════════════ */
function showScreen(name) {
  Object.keys(screens).forEach(k =>
    screens[k].classList.toggle('active', k === name)
  );
}

/* ═══════════════════════════════════════════════════
   HOME SCREEN
═══════════════════════════════════════════════════ */
function initHomeScreen() {
  populateResumeSessions();
  urlInput.addEventListener('input', () => {
    btnStart.disabled = !extractVideoId(urlInput.value);
  });
  urlInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !btnStart.disabled) startWatching();
  });
  btnStart.addEventListener('click', startWatching);
}

function populateResumeSessions() {
  const sessions = getAllSessions();
  if (!sessions.length) { resumeSection.hidden = true; return; }
  resumeSection.hidden = false;
  resumeList.innerHTML = '';
  sessions.forEach(({ videoId, count }) => {
    const card = document.createElement('div');
    card.className = 'resume-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="resume-card-info">
        <span class="resume-card-title">Video: ${videoId}</span>
        <span class="resume-card-meta">${count} tag${count !== 1 ? 's' : ''} saved</span>
      </div>
      <span class="resume-card-arrow">▶</span>`;
    card.addEventListener('click', () => {
      urlInput.value = `https://www.youtube.com/watch?v=${videoId}`;
      btnStart.disabled = false;
      startWatching();
    });
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') card.click(); });
    resumeList.appendChild(card);
  });
}

function startWatching() {
  const vid = extractVideoId(urlInput.value);
  if (!vid) return;
  currentVideoId = vid;
  tags = loadTags(vid);
  showScreen('player');
  initPlayer(vid);
}

/* ═══════════════════════════════════════════════════
   YOUTUBE PLAYER
═══════════════════════════════════════════════════ */
window.onYouTubeIframeAPIReady = function () {
  ytReady = true;
  if (currentVideoId && screens.player.classList.contains('active')) {
    createPlayer(currentVideoId);
  }
};

function initPlayer(videoId) {
  showLoadingState(true);
  updateTagBadge();
  resetProgress();
  if (ytReady) createPlayer(videoId);
}

function createPlayer(videoId) {
  if (ytPlayer) { try { ytPlayer.destroy(); } catch { /* ignore */ } ytPlayer = null; }
  const container = document.querySelector('.player-video-wrap');
  const oldDiv = $('yt-player');
  if (oldDiv) {
    const newDiv = document.createElement('div');
    newDiv.id = 'yt-player';
    container.insertBefore(newDiv, oldDiv);
    oldDiv.remove();
  }
  ytPlayer = new YT.Player('yt-player', {
    videoId,
    playerVars: {
      autoplay: 1,
      playsinline: 1,
      controls: 0,
      modestbranding: 1,
      rel: 0,
      fs: 0,
      iv_load_policy: 3,
      disablekb: 1,
      enablejsapi: 1,
      origin: window.location.origin,
    },
    events: {
      onReady: onPlayerReady,
      onStateChange: onPlayerStateChange,
      onError: onPlayerError,
    },
  });
}

function onPlayerReady() {
  showLoadingState(false);
  startTickLoop();
}

function onPlayerStateChange(event) {
  if (clipMode && event.data === YT.PlayerState.PLAYING) startClipWatcher();
}

function onPlayerError() {
  showLoadingState(false);
  showToast('Could not load video. Check URL.');
}

function showLoadingState(loading) {
  let el = document.querySelector('.player-loading');
  if (loading && !el) {
    el = document.createElement('div');
    el.className = 'player-loading';
    el.innerHTML = '<div class="spinner"></div><span>Loading video…</span>';
    document.querySelector('.player-video-wrap').appendChild(el);
  } else if (!loading && el) {
    el.remove();
  }
}

function getCurrentTime() {
  try { return ytPlayer ? ytPlayer.getCurrentTime() : 0; } catch { return 0; }
}

function getDuration() {
  try { const d = ytPlayer ? ytPlayer.getDuration() : 0; return isFinite(d) && d > 0 ? d : 0; }
  catch { return 0; }
}

function seekTo(time) {
  try { if (ytPlayer) ytPlayer.seekTo(Math.max(0, time), true); } catch { /* ignore */ }
}

function pausePlayer() {
  try { if (ytPlayer) ytPlayer.pauseVideo(); } catch { /* ignore */ }
}

function playPlayer() {
  try { if (ytPlayer) ytPlayer.playVideo(); } catch { /* ignore */ }
}

function setSpeed(rate) {
  try { if (ytPlayer) ytPlayer.setPlaybackRate(rate); } catch { /* ignore */ }
}

/* ═══════════════════════════════════════════════════
   TICK LOOP — updates timestamp, progress bar
═══════════════════════════════════════════════════ */
function startTickLoop() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(onTick, TICK_MS);
}

function onTick() {
  const t = getCurrentTime();
  const d = getDuration();

  // Timestamp in player bar
  playerTs.textContent = formatTime(t);

  // Progress bar (don't update while user is scrubbing)
  if (!isScrubbing) {
    const pct = d > 0 ? (t / d) * 1000 : 0;
    progressBar.value = pct;
    progressBar.style.setProperty('--pct', (pct / 10) + '%');
    progressCurrent.textContent = formatTime(t);
    progressDuration.textContent = d > 0 ? formatTime(d) : '–:––';
  }
}

function resetProgress() {
  progressBar.value = 0;
  progressBar.style.setProperty('--pct', '0%');
  progressCurrent.textContent = '0:00';
  progressDuration.textContent = '–:––';
}

/* ═══════════════════════════════════════════════════
   PROGRESS BAR INTERACTION
═══════════════════════════════════════════════════ */
progressBar.addEventListener('touchstart', () => { isScrubbing = true; }, { passive: true });
progressBar.addEventListener('mousedown',  () => { isScrubbing = true; });

progressBar.addEventListener('input', () => {
  const pct = progressBar.value / 10;          // 0–100
  progressBar.style.setProperty('--pct', pct + '%');
  const d = getDuration();
  if (d > 0) {
    const t = (progressBar.value / 1000) * d;
    progressCurrent.textContent = formatTime(t);
  }
});

progressBar.addEventListener('change', () => {
  const d = getDuration();
  if (d > 0) seekTo((progressBar.value / 1000) * d);
  isScrubbing = false;
});

progressBar.addEventListener('touchend',  () => { isScrubbing = false; }, { passive: true });
progressBar.addEventListener('mouseup',   () => { isScrubbing = false; });

/* ═══════════════════════════════════════════════════
   FULLSCREEN
═══════════════════════════════════════════════════ */
btnFullscreen.addEventListener('click', toggleFullscreen);

function toggleFullscreen() {
  const playerScreen = $('screen-player');

  if (isFullscreen) {
    // Exit
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitFullscreenElement) {
      document.webkitExitFullscreen();
    }
    playerScreen.classList.remove('fullscreen', 'landscape-rotate');
    if (screen.orientation && screen.orientation.unlock) {
      try { screen.orientation.unlock(); } catch { /* ignore */ }
    }
    isFullscreen = false;
  } else {
    // Enter — try native fullscreen first
    const tried = tryNativeFullscreen(playerScreen);
    if (!tried) {
      // CSS fallback: try landscape lock then expand
      playerScreen.classList.add('fullscreen');
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {
          // Lock failed — apply CSS rotation for iOS portrait
          playerScreen.classList.remove('fullscreen');
          playerScreen.classList.add('landscape-rotate');
        });
      } else {
        playerScreen.classList.add('landscape-rotate');
      }
    }
    isFullscreen = true;
  }
  updateFullscreenIcon();
}

function tryNativeFullscreen(el) {
  if (el.requestFullscreen) {
    el.requestFullscreen().catch(() => {
      // Native failed, use CSS
      el.classList.add('fullscreen');
    });
    return true;
  }
  if (el.webkitRequestFullscreen) {
    el.webkitRequestFullscreen();
    return true;
  }
  return false;
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) {
    isFullscreen = false;
    $('screen-player').classList.remove('fullscreen', 'landscape-rotate');
    updateFullscreenIcon();
  }
});
document.addEventListener('webkitfullscreenchange', () => {
  if (!document.webkitFullscreenElement) {
    isFullscreen = false;
    $('screen-player').classList.remove('fullscreen', 'landscape-rotate');
    updateFullscreenIcon();
  }
});

function updateFullscreenIcon() {
  fsIconExpand.hidden = isFullscreen;
  fsIconShrink.hidden = !isFullscreen;
}

/* ═══════════════════════════════════════════════════
   TAP HANDLING
   Single tap anywhere    → play / pause
   Double-tap LEFT half   → open tag menu
   Double-tap RIGHT half  → seek forward 10s
   Hold RIGHT half        → 2× speed while held
═══════════════════════════════════════════════════ */
tapOverlay.addEventListener('touchstart', onTouchStart, { passive: false });
tapOverlay.addEventListener('touchend',   onTouchEnd,   { passive: false });

// Mouse fallback for desktop testing
tapOverlay.addEventListener('mousedown', onMouseDown);
tapOverlay.addEventListener('mouseup',   onMouseUp);

function getTapSide(clientX) {
  return clientX > window.innerWidth / 2 ? 'right' : 'left';
}

function onTouchStart(e) {
  e.preventDefault();
  const touch = e.changedTouches[0];
  const side  = getTapSide(touch.clientX);

  if (side === 'right') {
    holdTimer = setTimeout(() => {
      // Activate 2× speed
      is2xActive = true;
      setSpeed(2);
      speedIndicator.hidden = false;
      // Cancel any pending double-tap single-tap timers
      clearTimeout(lastTapTimer);
      lastTapTime = 0;
      lastTapSide = null;
    }, HOLD_MS);
  }
}

function onTouchEnd(e) {
  e.preventDefault();
  clearTimeout(holdTimer);

  if (is2xActive) {
    is2xActive = false;
    setSpeed(1);
    speedIndicator.hidden = true;
    showSeekFeedback('1×');
    return;
  }

  const touch = e.changedTouches[0];
  const side  = getTapSide(touch.clientX);
  const now   = Date.now();
  const delta = now - lastTapTime;

  if (delta < DOUBLE_TAP_MS && delta > 0 && lastTapSide === side) {
    // Double-tap
    clearTimeout(lastTapTimer);
    lastTapTime = 0;
    lastTapSide = null;
    if (side === 'right') {
      seekForward();
    } else {
      triggerTagMenu();
    }
  } else {
    lastTapTime = now;
    lastTapSide = side;
    clearTimeout(lastTapTimer);
    lastTapTimer = setTimeout(() => {
      lastTapTime = 0;
      lastTapSide = null;
      togglePlayPause();
    }, DOUBLE_TAP_MS);
  }
}

// Mouse equivalents (desktop only)
let mouseHoldTimer = null;
let isMouseDown    = false;
function onMouseDown(e) {
  if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
  isMouseDown = true;
  const side = getTapSide(e.clientX);
  if (side === 'right') {
    mouseHoldTimer = setTimeout(() => {
      is2xActive = true;
      setSpeed(2);
      speedIndicator.hidden = false;
    }, HOLD_MS);
  }
}
function onMouseUp(e) {
  if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
  clearTimeout(mouseHoldTimer);
  if (!isMouseDown) return;
  isMouseDown = false;
  if (is2xActive) {
    is2xActive = false;
    setSpeed(1);
    speedIndicator.hidden = true;
    return;
  }
  const side  = getTapSide(e.clientX);
  const now   = Date.now();
  const delta = now - lastTapTime;
  if (delta < DOUBLE_TAP_MS && delta > 0 && lastTapSide === side) {
    clearTimeout(lastTapTimer);
    lastTapTime = 0; lastTapSide = null;
    if (side === 'right') seekForward(); else triggerTagMenu();
  } else {
    lastTapTime = now; lastTapSide = side;
    clearTimeout(lastTapTimer);
    lastTapTimer = setTimeout(() => {
      lastTapTime = 0; lastTapSide = null;
      togglePlayPause();
    }, DOUBLE_TAP_MS);
  }
}

function togglePlayPause() {
  if (!ytPlayer) return;
  try {
    const state = ytPlayer.getPlayerState();
    if (state === YT.PlayerState.PLAYING) pausePlayer(); else playPlayer();
  } catch { /* ignore */ }
}

function seekForward() {
  const newTime = getCurrentTime() + SEEK_FORWARD_S;
  seekTo(newTime);
  tapFlash.classList.add('flash');
  setTimeout(() => tapFlash.classList.remove('flash'), 180);
  showSeekFeedback(`+${SEEK_FORWARD_S}s`);
}

function triggerTagMenu() {
  if (isTagMenuOpen) return;
  const time = getCurrentTime();
  pendingTagTime = time;
  tapFlash.classList.add('flash');
  setTimeout(() => tapFlash.classList.remove('flash'), 200);
  pausePlayer();
  openTagMenu(time);
}

/* ═══════════════════════════════════════════════════
   SEEK FEEDBACK OVERLAY
═══════════════════════════════════════════════════ */
let seekFeedbackTimer = null;
function showSeekFeedback(text) {
  seekFeedback.textContent = text;
  seekFeedback.classList.add('show');
  clearTimeout(seekFeedbackTimer);
  seekFeedbackTimer = setTimeout(() => seekFeedback.classList.remove('show'), 700);
}

/* ═══════════════════════════════════════════════════
   TAG MENU
═══════════════════════════════════════════════════ */
function openTagMenu(time) {
  isTagMenuOpen = true;
  tagMenuTime.textContent = formatTime(time);
  customNeg.value = '';
  customPos.value = '';
  tagMenu.hidden = false;
  tagMenuBackdrop.hidden = false;
  requestAnimationFrame(() => tagMenu.classList.add('open'));
  document.body.style.overflow = 'hidden';
}

function closeTagMenu(resumePlayback = true) {
  isTagMenuOpen = false;
  tagMenu.classList.remove('open');
  setTimeout(() => { tagMenu.hidden = true; tagMenuBackdrop.hidden = true; }, 300);
  document.body.style.overflow = '';
  if (resumePlayback) playPlayer();
}

function saveTag(type, label) {
  if (!currentVideoId || pendingTagTime === null) return;
  const tag = createTag(pendingTagTime, type, label);
  tags.push(tag);
  saveTags(currentVideoId, tags);
  updateTagBadge();
  closeTagMenu(true);
  showToast(`Tagged: ${label}`);
  pendingTagTime = null;
}

// Preset buttons
document.querySelectorAll('.tag-btn[data-label]').forEach(btn => {
  btn.addEventListener('click', () => saveTag(btn.dataset.type, btn.dataset.label));
});

// Custom save buttons
document.querySelectorAll('.tag-btn[data-custom]').forEach(btn => {
  btn.addEventListener('click', () => {
    const type  = btn.dataset.type;
    const input = type === 'negative' ? customNeg : customPos;
    const label = input.value.trim();
    if (!label) { input.focus(); return; }
    saveTag(type, label);
  });
});

customNeg.addEventListener('keydown', e => {
  if (e.key === 'Enter' && customNeg.value.trim()) saveTag('negative', customNeg.value.trim());
});
customPos.addEventListener('keydown', e => {
  if (e.key === 'Enter' && customPos.value.trim()) saveTag('positive', customPos.value.trim());
});

btnCancelTag.addEventListener('click', () => closeTagMenu(true));
tagMenuBackdrop.addEventListener('click', () => closeTagMenu(true));

/* ═══════════════════════════════════════════════════
   PLAYER CONTROLS
═══════════════════════════════════════════════════ */
function updateTagBadge() {
  if (tags.length === 0) { tagBadge.hidden = true; return; }
  tagBadge.hidden = false;
  tagBadge.textContent = `${tags.length} tag${tags.length !== 1 ? 's' : ''}`;
}

btnFinish.addEventListener('click', () => {
  pausePlayer();
  if (tickTimer) clearInterval(tickTimer);
  // Exit fullscreen if active
  if (isFullscreen) toggleFullscreen();
  buildReviewScreen();
  showScreen('review');
});

/* ═══════════════════════════════════════════════════
   REVIEW SCREEN
═══════════════════════════════════════════════════ */
function buildReviewScreen() {
  const merged = computeMergedWindows(tags);
  const sorted = [...merged].sort((a, b) => a.time - b.time);
  const pos    = sorted.filter(t => t.type === 'positive').length;
  const neg    = sorted.filter(t => t.type === 'negative').length;

  reviewStats.innerHTML = `
    <span class="stat-pill stat-pill--total">${sorted.length} total</span>
    <span class="stat-pill stat-pill--good">✓ ${pos} good</span>
    <span class="stat-pill stat-pill--bad">✕ ${neg} bad</span>
  `;

  reviewList.innerHTML = '';

  if (sorted.length === 0) {
    reviewEmpty.hidden = false;
    reviewList.hidden  = true;
    return;
  }

  reviewEmpty.hidden = true;
  reviewList.hidden  = false;

  sorted.forEach(tag => {
    const item = document.createElement('div');
    item.className = `review-item review-item--${tag.type}`;
    item.dataset.tagId = tag.id;

    const windowDuration = tag.clipEnd - tag.clipStart;
    const mergedNote = tag.merged
      ? `<span class="review-item-merged">⊞ merged ${formatTime(windowDuration)} clip</span>`
      : `<span>${CLIP_WINDOW * 2}s clip</span>`;

    item.innerHTML = `
      <div class="review-item-dot"></div>
      <div class="review-item-info">
        <span class="review-item-label">${escapeHtml(tag.label)}</span>
        <div class="review-item-meta">
          <span>${formatTime(tag.clipStart)} – ${formatTime(tag.clipEnd)}</span>
          ${mergedNote}
        </div>
      </div>
      <span class="review-item-time">${formatTime(tag.time)}</span>
      <button class="review-item-edit-btn" aria-label="Edit tag" title="Edit">✎</button>
      <span class="review-item-play">▶</span>
    `;

    // Play clip on row click (but not on edit button)
    item.addEventListener('click', e => {
      if (e.target.closest('.review-item-edit-btn')) return;
      playClip(tag);
    });

    // Edit button
    item.querySelector('.review-item-edit-btn').addEventListener('click', e => {
      e.stopPropagation();
      openEditModal(tag.id);
    });

    reviewList.appendChild(item);
  });
}

btnBackToPlayer.addEventListener('click', () => {
  showScreen('player');
  startTickLoop();
});

/* ═══════════════════════════════════════════════════
   EDIT / DELETE TAGS
═══════════════════════════════════════════════════ */
function openEditModal(tagId) {
  const tag = tags.find(t => t.id === tagId);
  if (!tag) return;

  editingTagId   = tagId;
  editingTagType = tag.type;

  editLabelInput.value = tag.label;
  setEditTypeUI(tag.type);

  editModal.hidden    = false;
  editBackdrop.hidden = false;
  requestAnimationFrame(() => editModal.classList.add('open'));
  editLabelInput.focus();
}

function closeEditModal() {
  editModal.classList.remove('open');
  setTimeout(() => { editModal.hidden = true; editBackdrop.hidden = true; }, 300);
  editingTagId = null;
}

function setEditTypeUI(type) {
  editingTagType = type;
  editTypeNeg.classList.toggle('selected', type === 'negative');
  editTypePos.classList.toggle('selected', type === 'positive');
}

editTypeNeg.addEventListener('click', () => setEditTypeUI('negative'));
editTypePos.addEventListener('click', () => setEditTypeUI('positive'));

btnSaveEdit.addEventListener('click', () => {
  const label = editLabelInput.value.trim();
  if (!label) { editLabelInput.focus(); return; }

  const idx = tags.findIndex(t => t.id === editingTagId);
  if (idx !== -1) {
    tags[idx].type  = editingTagType;
    tags[idx].label = label;
    saveTags(currentVideoId, tags);
    updateTagBadge();
    buildReviewScreen();
    showToast('Tag updated');
  }
  closeEditModal();
});

btnDeleteTag.addEventListener('click', () => {
  const idx = tags.findIndex(t => t.id === editingTagId);
  if (idx !== -1) {
    tags.splice(idx, 1);
    saveTags(currentVideoId, tags);
    updateTagBadge();
    buildReviewScreen();
    showToast('Tag deleted');
  }
  closeEditModal();
});

btnCancelEdit.addEventListener('click', closeEditModal);
editBackdrop.addEventListener('click',  closeEditModal);

editLabelInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') btnSaveEdit.click();
  if (e.key === 'Escape') closeEditModal();
});

/* ═══════════════════════════════════════════════════
   CLIP PLAYBACK MODE
═══════════════════════════════════════════════════ */
function playClip(tag) {
  clipMode = { windowStart: tag.clipStart, windowEnd: tag.clipEnd, tag };
  showScreen('player');
  seekTo(tag.clipStart);
  playPlayer();
  startTickLoop();
  clipBar.hidden = false;
  clipLabel.textContent = `▶ ${escapeHtml(tag.label)}  ${formatTime(tag.clipStart)} – ${formatTime(tag.clipEnd)}`;
  startClipWatcher();
}

function startClipWatcher() {
  if (clipWatcher) clearInterval(clipWatcher);
  if (!clipMode) return;
  clipWatcher = setInterval(() => {
    if (!clipMode) { clearInterval(clipWatcher); return; }
    if (getCurrentTime() >= clipMode.windowEnd) {
      pausePlayer();
      clearInterval(clipWatcher);
      clipWatcher = null;
      showToast('Clip ended');
    }
  }, 200);
}

function exitClipMode() {
  if (clipWatcher) { clearInterval(clipWatcher); clipWatcher = null; }
  clipMode = null;
  clipBar.hidden = true;
}

btnBackFull.addEventListener('click', () => {
  const t = getCurrentTime();
  exitClipMode();
  seekTo(t);
  playPlayer();
});

/* ═══════════════════════════════════════════════════
   EXPORT
═══════════════════════════════════════════════════ */
btnExport.addEventListener('click', () => {
  const sorted = [...computeMergedWindows(tags)].sort((a, b) => a.time - b.time);
  if (!sorted.length) { showToast('No tags to export.'); return; }

  const lines = [
    'Puck Vision — Tag Export',
    `Video ID: ${currentVideoId}`,
    `Exported: ${new Date().toLocaleString()}`,
    `Total tags: ${sorted.length}`,
    '',
    'Timestamp,Type,Label,Clip Start,Clip End,Merged',
    ...sorted.map(t =>
      `${formatTime(t.time)},${t.type},${t.label},${formatTime(t.clipStart)},${formatTime(t.clipEnd)},${t.merged ? 'yes' : 'no'}`
    ),
  ];
  exportText.value       = lines.join('\n');
  btnShareExport.hidden  = !navigator.share;
  exportModal.hidden     = false;
  exportBackdrop.hidden  = false;
});

btnCloseExport.addEventListener('click',  closeExportModal);
exportBackdrop.addEventListener('click',  closeExportModal);
function closeExportModal() { exportModal.hidden = true; exportBackdrop.hidden = true; }

btnCopyExport.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(exportText.value);
    showToast('Copied to clipboard!');
  } catch {
    exportText.select();
    document.execCommand('copy');
    showToast('Copied!');
  }
});

btnShareExport.addEventListener('click', async () => {
  try { await navigator.share({ title: 'Puck Vision Tags', text: exportText.value }); }
  catch (e) { if (e.name !== 'AbortError') showToast('Could not share.'); }
});

/* ═══════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════ */
let toastTimer = null;
function showToast(msg) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

/* ═══════════════════════════════════════════════════
   SERVICE WORKER
═══════════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err =>
      console.warn('SW registration failed:', err)
    );
  });
}

/* ═══════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════ */
initHomeScreen();
