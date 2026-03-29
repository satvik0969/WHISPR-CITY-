import { getApps, initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  getDocs,
  deleteDoc,
  doc,
  serverTimestamp,
  limit,
  Timestamp
} from 'firebase/firestore';
import { firebaseConfig } from '../config.js';
import { generateGeohash, calculateDistance } from './geolocation.js';

let db = null;

export function initFirestore() {
  if (getApps().length === 0) {
    initializeApp(firebaseConfig);
  }
  db = getFirestore();
  return db;
}

function getDb() {
  if (!db) initFirestore();
  return db;
}

export async function postStory(storyData) {
  try {
    const database = getDb();
    const geohash = generateGeohash(storyData.lat, storyData.lng);
    const docRef = await addDoc(collection(database, 'stories'), {
      ...storyData,
      geohash,
      createdAt: serverTimestamp()
    });
    return docRef.id;
  } catch (err) {
    console.error('Error posting story:', err);
    throw err;
  }
}

export async function getStoriesNearby(lat, lng, radiusKm) {
  try {
    const database = getDb();
    // Use a bounding-box geohash prefix approach for efficiency
    const geohash = generateGeohash(lat, lng);
    const prefix = geohash.slice(0, 4); // ~40km precision prefix

    const q = query(
      collection(database, 'stories'),
      where('geohash', '>=', prefix),
      where('geohash', '<=', prefix + '\uf8ff'),
      orderBy('geohash'),
      limit(200)
    );

    const snapshot = await getDocs(q);
    const stories = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      const dist = calculateDistance(lat, lng, data.lat, data.lng);
      if (dist <= radiusKm) {
        stories.push({ id: docSnap.id, ...data, distance: dist });
      }
    });
    return stories.sort((a, b) => a.distance - b.distance);
  } catch (err) {
    console.error('Error fetching nearby stories:', err);
    return [];
  }
}

export async function getUserStories(userId) {
  try {
    const database = getDb();
    const q = query(
      collection(database, 'stories'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    const stories = [];
    snapshot.forEach(docSnap => {
      stories.push({ id: docSnap.id, ...docSnap.data() });
    });
    return stories;
  } catch (err) {
    console.error('Error fetching user stories:', err);
    return [];
  }
}

export async function deleteStory(storyId, userId) {
  try {
    const database = getDb();
    const storyRef = doc(database, 'stories', storyId);
    // Verify ownership via query before delete
    const q = query(
      collection(database, 'stories'),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(q);
    const owns = snapshot.docs.some(d => d.id === storyId);
    if (!owns) throw new Error('Unauthorized');
    await deleteDoc(storyRef);
    return true;
  } catch (err) {
    console.error('Error deleting story:', err);
    throw err;
  }
}

export async function postMoodVote(neighborhood, emoji, userId) {
  try {
    const database = getDb();
    await addDoc(collection(database, 'moodVotes'), {
      neighborhood,
      emoji,
      userId,
      createdAt: serverTimestamp()
    });
    return true;
  } catch (err) {
    console.error('Error posting mood vote:', err);
    throw err;
  }
}

export async function getMoodVotes(neighborhood) {
  try {
    const database = getDb();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(database, 'moodVotes'),
      where('neighborhood', '==', neighborhood),
      where('createdAt', '>=', Timestamp.fromDate(since))
    );
    const snapshot = await getDocs(q);
    const votes = {};
    snapshot.forEach(docSnap => {
      const { emoji } = docSnap.data();
      votes[emoji] = (votes[emoji] || 0) + 1;
    });
    return votes;
  } catch (err) {
    console.error('Error fetching mood votes:', err);
    return {};
  }
}

export async function hasUserVotedToday(neighborhood, userId) {
  try {
    const database = getDb();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(database, 'moodVotes'),
      where('neighborhood', '==', neighborhood),
      where('userId', '==', userId),
      where('createdAt', '>=', Timestamp.fromDate(since)),
      limit(1)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (err) {
    console.error('Error checking user vote:', err);
    return false;
  }
}
