import { getStoriesNearby } from '../services/firestore.js';
import { getCurrentLocation, calculateDistance } from '../services/geolocation.js';
import { DEFAULT_LOCATION, DISCOVERY_RADIUS_KM } from '../config.js';
import { showToast } from '../main.js';

let allStories = [];
let displayedCount = 0;
const PAGE_SIZE = 20;
let userLocation = DEFAULT_LOCATION;
let storyModalCallback = null;
let currentSort = 'newest';

export function setStoryModalCallback(cb) {
  storyModalCallback = cb;
}

export async function init() {
  userLocation = await getCurrentLocation();
  setupSortButtons();
  await loadStories('newest');
  setupInfiniteScroll();
}

function setupSortButtons() {
  const newestBtn = document.getElementById('sort-newest');
  const closestBtn = document.getElementById('sort-closest');
  if (newestBtn) {
    newestBtn.addEventListener('click', () => {
      currentSort = 'newest';
      newestBtn.classList.add('active');
      closestBtn?.classList.remove('active');
      loadStories('newest');
    });
  }
  if (closestBtn) {
    closestBtn.addEventListener('click', () => {
      currentSort = 'closest';
      closestBtn.classList.add('active');
      newestBtn?.classList.remove('active');
      loadStories('closest');
    });
  }
}

export async function loadStories(sortBy = 'newest') {
  const feed = document.getElementById('discover-feed');
  if (!feed) return;

  feed.innerHTML = '<div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div>';

  try {
    const stories = await getStoriesNearby(userLocation.lat, userLocation.lng, DISCOVERY_RADIUS_KM);

    if (sortBy === 'newest') {
      allStories = stories.sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
    } else {
      allStories = stories.sort((a, b) => (a.distance || 0) - (b.distance || 0));
    }

    displayedCount = 0;
    feed.innerHTML = '';

    if (allStories.length === 0) {
      feed.innerHTML = '<div class="empty-state"><p>🌙 No stories nearby yet.<br>Be the first to whisper!</p></div>';
      return;
    }

    loadMore();
  } catch (err) {
    console.error('Error loading stories:', err);
    feed.innerHTML = '<div class="empty-state"><p>Failed to load stories.</p></div>';
  }
}

export function loadMore() {
  const feed = document.getElementById('discover-feed');
  if (!feed) return;

  const nextBatch = allStories.slice(displayedCount, displayedCount + PAGE_SIZE);
  nextBatch.forEach(story => {
    feed.appendChild(renderStoryCard(story));
  });
  displayedCount += nextBatch.length;
}

export function renderStoryCard(story) {
  const card = document.createElement('div');
  card.className = 'story-card';
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');

  const time = formatRelativeTime(story.createdAt);
  const dist = story.distance ? `${story.distance.toFixed(1)} km away` : '';
  const typeIcon = story.type === 'voice' ? '🎙' : '✍';

  let contentPreview = '';
  if (story.type === 'text' && story.text) {
    contentPreview = `<p class="story-preview">${escapeHtml(story.text.slice(0, 120))}${story.text.length > 120 ? '…' : ''}</p>`;
  } else if (story.type === 'voice') {
    contentPreview = `<p class="story-preview voice-label">🎵 Voice story</p>`;
  }

  card.innerHTML = `
    <div class="story-card-header">
      <span class="story-type-badge ${story.type}">${typeIcon} ${story.type === 'voice' ? 'Voice' : 'Text'}</span>
      <span class="story-meta">${dist}</span>
    </div>
    ${contentPreview}
    <div class="story-card-footer">
      <span class="story-time">${time}</span>
    </div>
  `;

  card.addEventListener('click', () => {
    if (storyModalCallback) storyModalCallback(story, userLocation);
  });
  card.addEventListener('keypress', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (storyModalCallback) storyModalCallback(story, userLocation);
    }
  });

  return card;
}

export function setupInfiniteScroll() {
  const container = document.getElementById('discover-view');
  if (!container) return;
  container.addEventListener('scroll', () => {
    const { scrollTop, scrollHeight, clientHeight } = container;
    if (scrollTop + clientHeight >= scrollHeight - 100 && displayedCount < allStories.length) {
      loadMore();
    }
  });
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const ms = timestamp.toMillis ? timestamp.toMillis() : Date.now();
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
