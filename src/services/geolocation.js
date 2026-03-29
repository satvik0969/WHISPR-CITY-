import ngeohash from 'ngeohash';
import { DEFAULT_LOCATION, GOOGLE_MAPS_API_KEY } from '../config.js';

export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      resolve(DEFAULT_LOCATION);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(DEFAULT_LOCATION),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  });
}

export function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth radius km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg) {
  return deg * (Math.PI / 180);
}

export function getNeighborhoodKey(lat, lng) {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

export async function reverseGeocode(lat, lng) {
  if (!GOOGLE_MAPS_API_KEY || GOOGLE_MAPS_API_KEY === 'YOUR_GOOGLE_MAPS_API_KEY') {
    return getNeighborhoodKey(lat, lng);
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_MAPS_API_KEY}&result_type=sublocality|locality`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const components = data.results[0].address_components;
      const district =
        components.find(c => c.types.includes('sublocality_level_1')) ||
        components.find(c => c.types.includes('locality'));
      return district ? district.long_name : getNeighborhoodKey(lat, lng);
    }
  } catch (err) {
    console.error('Reverse geocode error:', err);
  }
  return getNeighborhoodKey(lat, lng);
}

export function generateGeohash(lat, lng) {
  return ngeohash.encode(lat, lng, 7);
}
