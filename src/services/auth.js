import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from 'firebase/auth';
import { firebaseConfig } from '../config.js';

let auth = null;

export function initAuth() {
  if (getApps().length === 0) {
    initializeApp(firebaseConfig);
  }
  auth = getAuth();
  return auth;
}

export function getCurrentUser() {
  if (!auth) return null;
  return auth.currentUser;
}

export async function signInAnonymousUser() {
  try {
    if (!auth) initAuth();
    const credential = await signInAnonymously(auth);
    return credential.user;
  } catch (err) {
    console.error('Anonymous sign-in failed:', err);
    throw err;
  }
}

export function onAuthStateChange(callback) {
  if (!auth) initAuth();
  return onAuthStateChanged(auth, callback);
}

export function getUserId() {
  if (!auth || !auth.currentUser) return null;
  return auth.currentUser.uid;
}
