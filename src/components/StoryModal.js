import { calculateDistance } from '../services/geolocation.js';

let currentStory = null;

export function show(story, userLocation) {
  currentStory = story;
  const modal = document.getElementById('story-modal');
  if (!modal) return;

  const distEl = modal.querySelector('#modal-distance');
  const typeEl = modal.querySelector('#modal-type');
  const contentEl = modal.querySelector('#modal-content');
  const timeEl = modal.querySelector('#modal-time');

  if (typeEl) {
    typeEl.textContent = story.type === 'voice' ? '🎙 Voice Story' : '✍ Text Story';
  }

  if (distEl && userLocation) {
    const dist = calculateDistance(userLocation.lat, userLocation.lng, story.lat, story.lng);
    distEl.textContent = `${dist.toFixed(1)} km away`;
  } else if (distEl) {
    distEl.textContent = '';
  }

  if (timeEl) {
    timeEl.textContent = formatTime(story.createdAt);
  }

  if (contentEl) {
    if (story.type === 'voice' && story.audioUrl) {
      contentEl.innerHTML = renderVoiceContent(story.audioUrl);
    } else if (story.type === 'text' && story.text) {
      contentEl.innerHTML = renderTextContent(story.text);
    } else {
      contentEl.innerHTML = '<p class="no-content">Content not available.</p>';
    }
  }

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');

  setupCloseListeners(modal);
}

export function hide() {
  const modal = document.getElementById('story-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');

  // Stop any playing audio
  const audio = modal.querySelector('audio');
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }

  currentStory = null;
}

export function renderVoiceContent(audioUrl) {
  return `
    <div class="voice-player">
      <div class="voice-icon">🎙</div>
      <audio controls src="${audioUrl}" class="audio-player" preload="metadata">
        Your browser does not support the audio element.
      </audio>
    </div>
  `;
}

export function renderTextContent(text) {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<div class="text-story-content"><p>${escaped}</p></div>`;
}

function setupCloseListeners(modal) {
  const closeBtn = modal.querySelector('.modal-close-btn');
  if (closeBtn) {
    closeBtn.onclick = hide;
  }

  modal.addEventListener('click', e => {
    if (e.target === modal) hide();
  }, { once: true });

  const escHandler = e => {
    if (e.key === 'Escape') {
      hide();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const ms = timestamp.toMillis ? timestamp.toMillis() : Date.now();
  return new Date(ms).toLocaleString();
}
