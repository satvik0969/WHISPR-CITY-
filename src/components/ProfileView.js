import { getUserStories, deleteStory } from '../services/firestore.js';
import { getUserId } from '../services/auth.js';
import { showToast } from '../main.js';

let storyModalCallback = null;

export function setStoryModalCallback(cb) {
  storyModalCallback = cb;
}

export async function init() {
  loadSavedSettings();
  await loadMyStories();
  setupSettingsForm();
}

export async function loadMyStories() {
  const container = document.getElementById('my-stories-list');
  if (!container) return;

  const userId = getUserId();
  if (!userId) {
    container.innerHTML = '<p class="empty-state">Sign-in required to view your stories.</p>';
    return;
  }

  container.innerHTML = '<div class="skeleton-card"></div>';

  try {
    const stories = await getUserStories(userId);
    container.innerHTML = '';

    if (stories.length === 0) {
      container.innerHTML = '<p class="empty-state">🌙 You haven\'t posted any stories yet.</p>';
      return;
    }

    stories.forEach(story => {
      container.appendChild(renderMyStoryCard(story));
    });
  } catch (err) {
    console.error('Error loading user stories:', err);
    container.innerHTML = '<p class="empty-state">Failed to load your stories.</p>';
  }
}

function renderMyStoryCard(story) {
  const card = document.createElement('div');
  card.className = 'story-card my-story-card';

  const typeIcon = story.type === 'voice' ? '🎙' : '✍';
  let preview = '';
  if (story.type === 'text' && story.text) {
    preview = `<p class="story-preview">${escapeHtml(story.text.slice(0, 100))}${story.text.length > 100 ? '…' : ''}</p>`;
  } else {
    preview = `<p class="story-preview voice-label">🎵 Voice story</p>`;
  }

  card.innerHTML = `
    <div class="story-card-header">
      <span class="story-type-badge ${story.type}">${typeIcon} ${story.type === 'voice' ? 'Voice' : 'Text'}</span>
      <button class="delete-btn" aria-label="Delete story" data-id="${story.id}">🗑</button>
    </div>
    ${preview}
  `;

  card.querySelector('.delete-btn').addEventListener('click', e => {
    e.stopPropagation();
    deleteStoryWithConfirm(story.id);
  });

  if (storyModalCallback) {
    card.addEventListener('click', () => storyModalCallback(story, null));
  }

  return card;
}

export async function deleteStoryItem(storyId) {
  const userId = getUserId();
  if (!userId) return;
  try {
    await deleteStory(storyId, userId);
    showToast('Story deleted.');
    await loadMyStories();
  } catch (err) {
    console.error('Delete error:', err);
    showToast('Failed to delete story.');
  }
}

function deleteStoryWithConfirm(storyId) {
  if (confirm('Delete this story? This cannot be undone.')) {
    deleteStoryItem(storyId);
  }
}

function setupSettingsForm() {
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('change', e => {
      saveSettings({ darkMode: e.target.checked });
    });
  }

  const radiusInput = document.getElementById('radius-input');
  if (radiusInput) {
    radiusInput.addEventListener('change', e => {
      saveSettings({ discoveryRadius: parseFloat(e.target.value) || 5 });
    });
  }
}

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem('whispr_settings');
    if (!raw) return;
    const settings = JSON.parse(raw);
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle && settings.darkMode !== undefined) {
      themeToggle.checked = settings.darkMode;
    }
    const radiusInput = document.getElementById('radius-input');
    if (radiusInput && settings.discoveryRadius) {
      radiusInput.value = settings.discoveryRadius;
    }
  } catch (err) {
    console.error('Error loading settings:', err);
  }
}

export function saveSettings(settings) {
  try {
    const existing = JSON.parse(localStorage.getItem('whispr_settings') || '{}');
    const merged = { ...existing, ...settings };
    localStorage.setItem('whispr_settings', JSON.stringify(merged));
    showToast('Settings saved.');
  } catch (err) {
    console.error('Error saving settings:', err);
  }
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
