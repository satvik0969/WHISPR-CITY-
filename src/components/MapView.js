import { initMap, addStoryMarker, clearMarkers, updateMapCenter } from '../services/maps.js';
import { getStoriesNearby } from '../services/firestore.js';
import { getCurrentLocation } from '../services/geolocation.js';
import { DEFAULT_LOCATION, DISCOVERY_RADIUS_KM } from '../config.js';
import { showToast } from '../main.js';

let map = null;
let userLocation = DEFAULT_LOCATION;
let storyModalCallback = null;

export function setStoryModalCallback(cb) {
  storyModalCallback = cb;
}

export async function init() {
  userLocation = await getCurrentLocation();

  try {
    map = await initMap('map-container', userLocation.lat, userLocation.lng);
  } catch (err) {
    console.warn('Google Maps not available:', err.message);
    document.getElementById('map-container').innerHTML =
      '<div class="map-placeholder"><p>🗺️ Map requires Google Maps API key</p></div>';
  }

  await loadNearbyStories();
  setupLocateButton();
}

export async function loadNearbyStories() {
  try {
    const stories = await getStoriesNearby(userLocation.lat, userLocation.lng, DISCOVERY_RADIUS_KM);
    clearMarkers();
    stories.forEach(story => {
      if (map) {
        addStoryMarker(map, story, onMarkerClick);
      }
    });
    return stories;
  } catch (err) {
    console.error('Error loading nearby stories:', err);
    return [];
  }
}

function onMarkerClick(story) {
  if (storyModalCallback) {
    storyModalCallback(story, userLocation);
  }
}

export async function refresh() {
  userLocation = await getCurrentLocation();
  if (map) updateMapCenter(map, userLocation.lat, userLocation.lng);
  await loadNearbyStories();
}

export function getUserLocation() {
  return userLocation;
}

function setupLocateButton() {
  const btn = document.getElementById('locate-btn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    showToast('Finding your location…');
    userLocation = await getCurrentLocation();
    if (map) updateMapCenter(map, userLocation.lat, userLocation.lng);
    await loadNearbyStories();
    showToast('Map updated!');
  });
}
