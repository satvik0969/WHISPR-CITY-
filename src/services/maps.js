import { DEFAULT_LOCATION } from '../config.js';

let mapInstance = null;
const markers = [];

export function initMap(containerId, lat, lng) {
  return new Promise((resolve, reject) => {
    if (typeof google === 'undefined' || !google.maps) {
      reject(new Error('Google Maps not loaded'));
      return;
    }

    const center = { lat, lng };
    const mapEl = document.getElementById(containerId);
    if (!mapEl) {
      reject(new Error(`Element #${containerId} not found`));
      return;
    }

    mapInstance = new google.maps.Map(mapEl, {
      center,
      zoom: 14,
      disableDefaultUI: true,
      zoomControl: true,
      styles: darkMapStyles
    });

    resolve(mapInstance);
  });
}

export function addStoryMarker(map, story, onClick) {
  if (!map || typeof google === 'undefined') return null;

  const icon = {
    path: google.maps.SymbolPath.CIRCLE,
    scale: story.type === 'voice' ? 12 : 10,
    fillColor: story.type === 'voice' ? '#FF6B35' : '#4A90E2',
    fillOpacity: 0.9,
    strokeColor: '#ffffff',
    strokeWeight: 2
  };

  const marker = new google.maps.Marker({
    position: { lat: story.lat, lng: story.lng },
    map,
    icon,
    title: story.type === 'voice' ? '🎙 Voice Story' : '✍ Text Story',
    animation: google.maps.Animation.DROP
  });

  if (onClick) {
    marker.addListener('click', () => onClick(story));
  }

  markers.push(marker);
  return marker;
}

export function clearMarkers() {
  markers.forEach(m => m.setMap(null));
  markers.length = 0;
}

export function updateMapCenter(map, lat, lng) {
  if (!map) return;
  map.panTo({ lat, lng });
}

export function getMap() {
  return mapInstance;
}

const darkMapStyles = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#757575' }] },
  { featureType: 'administrative.country', elementType: 'labels.text.fill', stylers: [{ color: '#9e9e9e' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#bdbdbd' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#181818' }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ color: '#616161' }] },
  { featureType: 'poi.park', elementType: 'labels.text.stroke', stylers: [{ color: '#1b1b1b' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#8a8a8a' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#373737' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'road.highway.controlled_access', elementType: 'geometry', stylers: [{ color: '#4e4e4e' }] },
  { featureType: 'road.local', elementType: 'labels.text.fill', stylers: [{ color: '#616161' }] },
  { featureType: 'transit', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3d3d3d' }] }
];
