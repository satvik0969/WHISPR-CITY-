import { initializeApp, getApps } from 'firebase/app';
import { firebaseConfig } from './config.js';
import { initAuth, signInAnonymousUser, onAuthStateChange, getUserId } from './services/auth.js';
import { initFirestore, getMoodVotes } from './services/firestore.js';
import { getCurrentLocation, getNeighborhoodKey, reverseGeocode } from './services/geolocation.js';
import { init as initMapView, setStoryModalCallback as setMapStoryModal, getUserLocation } from './components/MapView.js';
import { init as initRecordView } from './components/RecordView.js';
import { init as initDiscoverView, setStoryModalCallback as setDiscoverStoryModal } from './components/DiscoverView.js';
import { init as initProfileView, setStoryModalCallback as setProfileStoryModal } from './components/ProfileView.js';
import { show as showStoryModal } from './components/StoryModal.js';
import { init as initMoodWidget, setMoodVoteModalCallback, update as updateMoodWidget } from './components/MoodWidget.js';
import { show as showMoodVoteModal, setOnVoteCallback } from './components/MoodVoteModal.js';
import './styles/main.css';

// Firebase initialization
if (getApps().length === 0) {
  initializeApp(firebaseConfig);
}
initAuth();
initFirestore();

// View management
const views = ['map-view', 'record-view', 'discover-view', 'profile-view'];
let activeView = 'map-view';
let viewsInitialized = new Set();

function showView(viewId) {
  views.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== viewId);
  });
  activeView = viewId;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });
}

async function initView(viewId) {
  if (viewsInitialized.has(viewId)) return;
  viewsInitialized.add(viewId);

  try {
    if (viewId === 'map-view') await initMapView();
    else if (viewId === 'record-view') initRecordView();
    else if (viewId === 'discover-view') await initDiscoverView();
    else if (viewId === 'profile-view') await initProfileView();
  } catch (err) {
    console.error(`Error initializing ${viewId}:`, err);
  }
}

// Set up story modal callbacks
setMapStoryModal((story, loc) => showStoryModal(story, loc));
setDiscoverStoryModal((story, loc) => showStoryModal(story, loc));
setProfileStoryModal((story, loc) => showStoryModal(story, loc));

// Bottom navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const viewId = btn.dataset.view;
    showView(viewId);
    await initView(viewId);
  });
});

// App startup
async function start() {
  showLoading();
  try {
    // Sign in anonymously
    await signInAnonymousUser();
  } catch (err) {
    console.warn('Auth failed (using placeholder config):', err.message);
  }

  // Load initial view
  showView('map-view');
  await initView('map-view');

  // Init mood widget
  try {
    const loc = await getCurrentLocation();
    const neighborhood = await reverseGeocode(loc.lat, loc.lng);
    const userId = getUserId();

    setMoodVoteModalCallback(nb => {
      showMoodVoteModal(nb, userId || 'anonymous');
    });
    setOnVoteCallback(async () => {
      const votes = await getMoodVotes(neighborhood);
      updateMoodWidget(votes);
    });

    await initMoodWidget(neighborhood);
  } catch (err) {
    console.error('Mood widget init error:', err);
  }

  hideLoading();
}

// Toast notifications
export function showToast(message, duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => toast.classList.add('visible'));

  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Loading overlay
export function showLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.remove('hidden');
}

export function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('hidden');
}

start();
