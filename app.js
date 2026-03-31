/**
 * Puck Vision — GAA Hurling Moment Tagger
 * Vanilla JS, YouTube IFrame API, localStorage, PWA
 */

'use strict';

/* ═══════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════ */
const STORAGE_PREFIX = 'puckvision_';
const CLIP_WINDOW = 15;          // seconds before/after a tag
const MERGE_GAP = 30;            // merge tags within 30s of each other
const DOUBLE_TAP_MS = 300;       // max ms between two taps for double-tap
const TIMESTAMP_INTERVAL = 500;  // ms between timestamp UI updates

/* ═══════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════ */
let ytPlayer = null;
let ytReady = false;
let currentVideoId = null;
let tags = [];                   // array of Tag objects
let isTagMenuOpen = false;
let pendingTagTime = null;       // timestamp when double-tap occurred
let timestampTimer = null;
let clipMode = null;             // { windowStart, windowEnd, tag } or null
let clipWatcher = null;          // interval watching clip end
let lastTapTime = 0;             // for double-tap detection
let lastTapTimer = null;         // pending single-tap timer

/* ═══════════════════════════════════════════════════
   ELEMENT REFS
═══════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const screens = {
  home:   $('screen-home'),
  player: $('screen-player'),
  review: $('screen-review'),
};

const urlInput    = $('url-input');
const btnStart    = $('btn-start');
const resumeSection = $('resume-section');
const resumeList  = $('resume-list');
const tapOverlay  = $('tap-overlay');
const tapFlash    = $('tap-flash');
const playerTs    = $('player-timestamp');
const tagBadge    = $('tag-count-badge');
const btnFinish   = $('btn-finish');
const tagMenu     = $('tag-menu');
const tagMenuBackdrop = $('tag-menu-backdrop');
const tagMenuTime = $('tag-menu-time');
const btnCancelTag = $('btn-cancel-tag');
const customNeg   = $('custom-negative');
const customPos   = $('custom-positive');
const btnBackToPlayer = $('btn-back-to-player');
const reviewList  = $('review-list');
const reviewStats = $('review-stats');
const reviewEmpty = $('review-empty');
const btnExport   = $('btn-export');
const clipBar     = $('clip-bar');
const clipLabel   = $('clip-label');
const btnBackFull = $('btn-back-full');
const exportModal = $('export-modal');
const exportBackdrop = $('export-backdrop');
const exportText  = $('export-text');
const btnCopyExport = $('btn-copy-export');
const btnShareExport = $('btn-share-export');
const btnCloseExport = $('btn-close-export');

/* ═══════════════════════════════════════════════════
   UTILITY: TAG DATA STRUCTURE
═══════════════════════════════════════════════════ */
/**
 * @typedef {Object} Tag
 * @property {string} id        - unique id
 * @property {number} time      - seconds from start
 * @property {string} type      - 'positive' | 'negative'
 * @property {string} label     - display label
 * @property {number} clipStart - merged window start (seconds)
 * @property {number} clipEnd   - merged window end (seconds)
 */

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
   Tags within MERGE_GAP seconds of each other get a
   single merged window spanning all of them.
═══════════════════════════════════════════════════ */
function computeMergedWindows(tagList) {
  if (!tagList.length) return tagList;

  const sorted = [...tagList].sort((a, b) => a.time - b.time);

  // Build groups of overlapping tags
  const groups = [];
  let group = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (curr.time - prev.time <= MERGE_GAP) {
      group.push(curr);
    } else {
      groups.push(group);
      group = [curr];
    }
  }
  groups.push(group);

  // For each group calculate merged window
  const result = [];
  for (const g of groups) {
    const minTime = g[0].time;
    const maxTime = g[g.length - 1].time;
    const windowStart = Math.max(0, minTime - CLIP_WINDOW);
    const windowEnd = maxTime + CLIP_WINDOW;
    const merged = g.length > 1;

    for (const t of g) {
      result.push({ ...t, clipStart: windowStart, clipEnd: windowEnd, merged });
    }
  }

  return result;
}

/* ═══════════════════════════════════════════════════
   UTILITY: FORMATTING
═══════════════════════════════════════════════════ */
function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function extractVideoId(url) {
  if (!url) return null;
  url = url.trim();
  // Handle youtu.be/ID
  let m = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  // Handle youtube.com/watch?v=ID
  m = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  // Handle youtube.com/embed/ID
  m = url.match(/embed\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  // Handle youtube.com/shorts/ID
  m = url.match(/shorts\/([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  // Raw ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
  return null;
}

/* ═══════════════════════════════════════════════════
   LOCALSTORAGE
═══════════════════════════════════════════════════ */
function storageKey(videoId) {
  return STORAGE_PREFIX + videoId;
}

function saveTags(videoId, tagList) {
  try {
    localStorage.setItem(storageKey(videoId), JSON.stringify(tagList));
  } catch (e) {
    console.warn('Could not save to localStorage', e);
  }
}

function loadTags(videoId) {
  try {
    const raw = localStorage.getItem(storageKey(videoId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function getAllSessions() {
  const sessions = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      const videoId = key.slice(STORAGE_PREFIX.length);
      try {
        const t = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(t) && t.length > 0) {
          sessions.push({ videoId, count: t.length });
        }
      } catch { /* skip */ }
    }
  }
  return sessions;
}

/* ═══════════════════════════════════════════════════
   SCREEN NAVIGATION
═══════════════════════════════════════════════════ */
function showScreen(name) {
  Object.keys(screens).forEach(k => {
    screens[k].classList.toggle('active', k === name);
  });
}

/* ═══════════════════════════════════════════════════
   HOME SCREEN
═══════════════════════════════════════════════════ */
function initHomeScreen() {
  populateResumeSessions();

  urlInput.addEventListener('input', () => {
    const vid = extractVideoId(urlInput.value);
    btnStart.disabled = !vid;
  });

  urlInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !btnStart.disabled) startWatching();
  });

  btnStart.addEventListener('click', startWatching);
}

function populateResumeSessions() {
  const sessions = getAllSessions();
  if (sessions.length === 0) {
    resumeSection.hidden = true;
    return;
  }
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
      <span class="resume-card-arrow">▶</span>
    `;
    card.addEventListener('click', () => {
      urlInput.value = `https://www.youtube.com/watch?v=${videoId}`;
      btnStart.disabled = false;
      startWatching();
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') card.click();
    });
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

// Called by YouTube IFrame API when ready
window.onYouTubeIframeAPIReady = function () {
  ytReady = true;
  // If player init was already requested, create now
  if (currentVideoId && screens.player.classList.contains('active')) {
    createPlayer(currentVideoId);
  }
};

function initPlayer(videoId) {
  showLoadingState(true);
  updateTagBadge();

  if (ytReady) {
    createPlayer(videoId);
  }
  // else onYouTubeIframeAPIReady will call createPlayer
}

function createPlayer(videoId) {
  // Destroy old player if any
  if (ytPlayer) {
    try { ytPlayer.destroy(); } catch (e) { /* ignore */ }
    ytPlayer = null;
  }

  // Recreate the div (YouTube API replaces it with an iframe)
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
      playsinline: 1,       // critical for iOS inline play
      controls: 0,           // hide native controls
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
  startTimestampLoop();
}

function onPlayerStateChange(event) {
  // If clip mode is active and video ends its window, pause it
  if (clipMode && event.data === YT.PlayerState.PLAYING) {
    startClipWatcher();
  }
}

function onPlayerError(event) {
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
  try {
    return ytPlayer ? ytPlayer.getCurrentTime() : 0;
  } catch { return 0; }
}

function seekTo(time) {
  try {
    if (ytPlayer) ytPlayer.seekTo(time, true);
  } catch { /* ignore */ }
}

function pausePlayer() {
  try {
    if (ytPlayer) ytPlayer.pauseVideo();
  } catch { /* ignore */ }
}

function playPlayer() {
  try {
    if (ytPlayer) ytPlayer.playVideo();
  } catch { /* ignore */ }
}

function startTimestampLoop() {
  if (timestampTimer) clearInterval(timestampTimer);
  timestampTimer = setInterval(() => {
    const t = getCurrentTime();
    playerTs.textContent = formatTime(t);
  }, TIMESTAMP_INTERVAL);
}

/* ═══════════════════════════════════════════════════
   DOUBLE-TAP DETECTION
   Mobile Safari doesn't reliably fire dblclick on
   video overlays, so we implement manually.
═══════════════════════════════════════════════════ */
tapOverlay.addEventListener('touchend', handleTapOverlayTouch, { passive: false });
// Also handle mouse for desktop testing
tapOverlay.addEventListener('click', handleTapOverlayClick);

function handleTapOverlayTouch(e) {
  e.preventDefault(); // prevent ghost mouse events
  const now = Date.now();
  const delta = now - lastTapTime;

  if (delta < DOUBLE_TAP_MS && delta > 0) {
    // Double tap
    clearTimeout(lastTapTimer);
    lastTapTime = 0;
    triggerDoubleTap();
  } else {
    // Potential single tap — wait to see if second tap comes
    lastTapTime = now;
    clearTimeout(lastTapTimer);
    lastTapTimer = setTimeout(() => {
      lastTapTime = 0;
      // Single tap: toggle play/pause
      togglePlayPause();
    }, DOUBLE_TAP_MS);
  }
}

function handleTapOverlayClick(e) {
  // For mouse-based testing only — touchend handles mobile
  // Avoid double-firing on mobile (touchend already called preventDefault)
  if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;

  const now = Date.now();
  const delta = now - lastTapTime;

  if (delta < DOUBLE_TAP_MS && delta > 0) {
    clearTimeout(lastTapTimer);
    lastTapTime = 0;
    triggerDoubleTap();
  } else {
    lastTapTime = now;
    clearTimeout(lastTapTimer);
    lastTapTimer = setTimeout(() => {
      lastTapTime = 0;
      togglePlayPause();
    }, DOUBLE_TAP_MS);
  }
}

function togglePlayPause() {
  if (!ytPlayer) return;
  try {
    const state = ytPlayer.getPlayerState();
    if (state === YT.PlayerState.PLAYING) {
      pausePlayer();
    } else {
      playPlayer();
    }
  } catch { /* ignore */ }
}

function triggerDoubleTap() {
  if (isTagMenuOpen) return;

  const time = getCurrentTime();
  pendingTagTime = time;

  // Flash feedback
  tapFlash.classList.add('flash');
  setTimeout(() => tapFlash.classList.remove('flash'), 200);

  // Pause video
  pausePlayer();

  // Show tag menu
  openTagMenu(time);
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
  requestAnimationFrame(() => {
    tagMenu.classList.add('open');
  });

  // Prevent body scroll
  document.body.style.overflow = 'hidden';
}

function closeTagMenu(resumePlayback = true) {
  isTagMenuOpen = false;
  tagMenu.classList.remove('open');

  setTimeout(() => {
    tagMenu.hidden = true;
    tagMenuBackdrop.hidden = true;
  }, 300); // match CSS transition

  document.body.style.overflow = '';

  if (resumePlayback) {
    playPlayer();
  }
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

// Preset tag buttons
document.querySelectorAll('.tag-btn[data-label]').forEach(btn => {
  btn.addEventListener('click', () => {
    const type  = btn.dataset.type;
    const label = btn.dataset.label;
    saveTag(type, label);
  });
});

// Custom save buttons
document.querySelectorAll('.tag-btn[data-custom]').forEach(btn => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.type;
    const input = type === 'negative' ? customNeg : customPos;
    const label = input.value.trim();
    if (!label) {
      input.focus();
      input.classList.add('shake');
      setTimeout(() => input.classList.remove('shake'), 400);
      return;
    }
    saveTag(type, label);
  });
});

// Allow Enter key in custom inputs to save
customNeg.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const label = customNeg.value.trim();
    if (label) saveTag('negative', label);
  }
});
customPos.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const label = customPos.value.trim();
    if (label) saveTag('positive', label);
  }
});

btnCancelTag.addEventListener('click', () => closeTagMenu(true));
tagMenuBackdrop.addEventListener('click', () => closeTagMenu(true));

/* ═══════════════════════════════════════════════════
   PLAYER CONTROLS
═══════════════════════════════════════════════════ */
function updateTagBadge() {
  if (tags.length === 0) {
    tagBadge.hidden = true;
  } else {
    tagBadge.hidden = false;
    tagBadge.textContent = `${tags.length} tag${tags.length !== 1 ? 's' : ''}`;
  }
}

btnFinish.addEventListener('click', () => {
  pausePlayer();
  if (timestampTimer) clearInterval(timestampTimer);
  buildReviewScreen();
  showScreen('review');
});

/* ═══════════════════════════════════════════════════
   REVIEW SCREEN
═══════════════════════════════════════════════════ */
function buildReviewScreen() {
  const merged = computeMergedWindows(tags);
  // Sort by time ascending
  const sorted = [...merged].sort((a, b) => a.time - b.time);

  // Stats
  const pos = sorted.filter(t => t.type === 'positive').length;
  const neg = sorted.filter(t => t.type === 'negative').length;
  reviewStats.innerHTML = `
    <span class="stat-pill stat-pill--total">${sorted.length} total</span>
    <span class="stat-pill stat-pill--good">✓ ${pos} good</span>
    <span class="stat-pill stat-pill--bad">✕ ${neg} bad</span>
  `;

  reviewList.innerHTML = '';

  if (sorted.length === 0) {
    reviewEmpty.hidden = false;
    reviewList.hidden = true;
    return;
  }

  reviewEmpty.hidden = true;
  reviewList.hidden = false;

  sorted.forEach(tag => {
    const item = document.createElement('div');
    item.className = `review-item review-item--${tag.type}`;
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', `${tag.label} at ${formatTime(tag.time)}, tap to play clip`);

    const windowDuration = tag.clipEnd - tag.clipStart;
    const mergedNote = tag.merged
      ? `<span class="review-item-merged">⊞ merged ${formatTime(windowDuration)} clip</span>`
      : `<span>${formatTime(CLIP_WINDOW * 2)}s clip</span>`;

    item.innerHTML = `
      <div class="review-item-dot"></div>
      <div class="review-item-info">
        <span class="review-item-label">${escapeHtml(tag.label)}</span>
        <div class="review-item-meta">
          <span>Window: ${formatTime(tag.clipStart)} – ${formatTime(tag.clipEnd)}</span>
          ${mergedNote}
        </div>
      </div>
      <span class="review-item-time">${formatTime(tag.time)}</span>
      <span class="review-item-play">▶</span>
    `;

    item.addEventListener('click', () => playClip(tag));
    item.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') playClip(tag);
    });

    reviewList.appendChild(item);
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

btnBackToPlayer.addEventListener('click', () => {
  showScreen('player');
  startTimestampLoop();
});

/* ═══════════════════════════════════════════════════
   CLIP PLAYBACK MODE
═══════════════════════════════════════════════════ */
function playClip(tag) {
  clipMode = {
    windowStart: tag.clipStart,
    windowEnd: tag.clipEnd,
    tag,
  };

  showScreen('player');
  seekTo(tag.clipStart);
  playPlayer();
  startTimestampLoop();

  // Show clip bar
  clipBar.hidden = false;
  clipLabel.textContent = `▶ Clip: ${escapeHtml(tag.label)} (${formatTime(tag.clipStart)} – ${formatTime(tag.clipEnd)})`;

  startClipWatcher();
}

function startClipWatcher() {
  if (clipWatcher) clearInterval(clipWatcher);
  if (!clipMode) return;

  clipWatcher = setInterval(() => {
    if (!clipMode) {
      clearInterval(clipWatcher);
      return;
    }
    const t = getCurrentTime();
    if (t >= clipMode.windowEnd) {
      pausePlayer();
      clearInterval(clipWatcher);
      clipWatcher = null;
      showToast('Clip ended');
    }
  }, 200);
}

function exitClipMode() {
  if (clipWatcher) {
    clearInterval(clipWatcher);
    clipWatcher = null;
  }
  clipMode = null;
  clipBar.hidden = true;
}

btnBackFull.addEventListener('click', () => {
  const resumeTime = getCurrentTime();
  exitClipMode();
  seekTo(resumeTime);
  playPlayer();
});

/* ═══════════════════════════════════════════════════
   EXPORT
═══════════════════════════════════════════════════ */
btnExport.addEventListener('click', () => {
  const merged = computeMergedWindows(tags);
  const sorted = [...merged].sort((a, b) => a.time - b.time);

  if (sorted.length === 0) {
    showToast('No tags to export.');
    return;
  }

  const lines = [
    `Puck Vision — Tag Export`,
    `Video ID: ${currentVideoId}`,
    `Exported: ${new Date().toLocaleString()}`,
    `Total tags: ${sorted.length}`,
    ``,
    `Timestamp,Type,Label,Clip Start,Clip End,Merged`,
    ...sorted.map(t =>
      `${formatTime(t.time)},${t.type},${t.label},${formatTime(t.clipStart)},${formatTime(t.clipEnd)},${t.merged ? 'yes' : 'no'}`
    ),
  ];

  exportText.value = lines.join('\n');

  // Show share button if Web Share API available
  btnShareExport.hidden = !navigator.share;

  exportModal.hidden = false;
  exportBackdrop.hidden = false;
});

btnCloseExport.addEventListener('click', closeExportModal);
exportBackdrop.addEventListener('click', closeExportModal);

function closeExportModal() {
  exportModal.hidden = true;
  exportBackdrop.hidden = true;
}

btnCopyExport.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(exportText.value);
    showToast('Copied to clipboard!');
  } catch {
    // Fallback: select text
    exportText.select();
    document.execCommand('copy');
    showToast('Copied!');
  }
});

btnShareExport.addEventListener('click', async () => {
  try {
    await navigator.share({
      title: 'Puck Vision Tags',
      text: exportText.value,
    });
  } catch (e) {
    if (e.name !== 'AbortError') showToast('Could not share.');
  }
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
   SERVICE WORKER REGISTRATION
═══════════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => {
      console.warn('SW registration failed:', err);
    });
  });
}

/* ═══════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════ */
initHomeScreen();
