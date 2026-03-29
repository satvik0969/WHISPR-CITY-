import { postStory } from '../services/firestore.js';
import { uploadAudio } from '../services/cloudinary.js';
import { getCurrentLocation } from '../services/geolocation.js';
import { getUserId } from '../services/auth.js';
import { MAX_RECORDING_SECONDS, MAX_TEXT_LENGTH } from '../config.js';
import { showToast, showLoading, hideLoading } from '../main.js';

let mediaRecorder = null;
let audioChunks = [];
let recordingTimer = null;
let currentMode = 'voice';
let isRecording = false;
let waveformInterval = null;

export function init() {
  setupModeToggle();
  setupVoiceMode();
  setupTextMode();
  setupSubmitButton();
}

function setupModeToggle() {
  const voiceBtn = document.getElementById('mode-voice');
  const textBtn = document.getElementById('mode-text');
  if (voiceBtn) voiceBtn.addEventListener('click', () => switchMode('voice'));
  if (textBtn) textBtn.addEventListener('click', () => switchMode('text'));
}

export function switchMode(mode) {
  currentMode = mode;
  const voicePanel = document.getElementById('voice-panel');
  const textPanel = document.getElementById('text-panel');
  const voiceBtn = document.getElementById('mode-voice');
  const textBtn = document.getElementById('mode-text');

  if (mode === 'voice') {
    voicePanel?.classList.remove('hidden');
    textPanel?.classList.add('hidden');
    voiceBtn?.classList.add('active');
    textBtn?.classList.remove('active');
  } else {
    voicePanel?.classList.add('hidden');
    textPanel?.classList.remove('hidden');
    textBtn?.classList.add('active');
    voiceBtn?.classList.remove('active');
  }
}

export function setupVoiceMode() {
  const recordBtn = document.getElementById('record-btn');
  if (!recordBtn) return;

  recordBtn.addEventListener('click', () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });
}

export async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    mediaRecorder = new MediaRecorder(stream, { mimeType });
    mediaRecorder.ondataavailable = e => {
      if (e.data.size > 0) audioChunks.push(e.data);
    };
    mediaRecorder.start(100);
    isRecording = true;

    updateRecordButtonState(true);
    startWaveformAnimation();
    startRecordingTimer();
  } catch (err) {
    console.error('Microphone access error:', err);
    showToast('Microphone access denied. Please allow microphone use.');
  }
}

export function stopRecording() {
  return new Promise(resolve => {
    if (!mediaRecorder || !isRecording) {
      resolve(null);
      return;
    }
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType });
      audioChunks = [];
      isRecording = false;
      stopWaveformAnimation();
      stopRecordingTimer();
      updateRecordButtonState(false);

      // Stop all tracks
      mediaRecorder.stream.getTracks().forEach(t => t.stop());

      showAudioPreview(blob);
      resolve(blob);
    };
    mediaRecorder.stop();
  });
}

function updateRecordButtonState(recording) {
  const btn = document.getElementById('record-btn');
  const statusEl = document.getElementById('record-status');
  if (!btn) return;
  if (recording) {
    btn.classList.add('recording');
    btn.innerHTML = '⏹';
    if (statusEl) statusEl.textContent = 'Recording… tap to stop';
  } else {
    btn.classList.remove('recording');
    btn.innerHTML = '🎙';
    if (statusEl) statusEl.textContent = 'Tap to record';
  }
}

function startWaveformAnimation() {
  const bars = document.querySelectorAll('.waveform-bar');
  waveformInterval = setInterval(() => {
    bars.forEach(bar => {
      const h = Math.random() * 40 + 4;
      bar.style.height = `${h}px`;
    });
  }, 150);
}

function stopWaveformAnimation() {
  clearInterval(waveformInterval);
  document.querySelectorAll('.waveform-bar').forEach(bar => {
    bar.style.height = '4px';
  });
}

function startRecordingTimer() {
  let seconds = 0;
  const timerEl = document.getElementById('record-timer');
  recordingTimer = setInterval(() => {
    seconds++;
    if (timerEl) timerEl.textContent = formatTime(seconds);
    if (seconds >= MAX_RECORDING_SECONDS) {
      showToast('Maximum recording length reached.');
      stopRecording();
    }
  }, 1000);
}

function stopRecordingTimer() {
  clearInterval(recordingTimer);
  const timerEl = document.getElementById('record-timer');
  if (timerEl) timerEl.textContent = '0:00';
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function showAudioPreview(blob) {
  const preview = document.getElementById('audio-preview');
  if (!preview) return;
  const url = URL.createObjectURL(blob);
  preview.innerHTML = `<audio controls src="${url}" class="audio-player"></audio>`;
  preview.dataset.blob = 'pending';
  preview._blob = blob;
}

export function setupTextMode() {
  const textarea = document.getElementById('story-text');
  const counter = document.getElementById('char-counter');
  if (!textarea || !counter) return;

  textarea.addEventListener('input', () => {
    const len = textarea.value.length;
    counter.textContent = `${len} / ${MAX_TEXT_LENGTH}`;
    if (len > MAX_TEXT_LENGTH) {
      textarea.value = textarea.value.slice(0, MAX_TEXT_LENGTH);
      counter.textContent = `${MAX_TEXT_LENGTH} / ${MAX_TEXT_LENGTH}`;
    }
  });
}

function setupSubmitButton() {
  const btn = document.getElementById('post-story-btn');
  if (!btn) return;
  btn.addEventListener('click', handleSubmit);
}

async function handleSubmit() {
  const userId = getUserId();
  if (!userId) {
    showToast('Please wait, signing you in…');
    return;
  }

  const location = await getCurrentLocation();

  if (currentMode === 'voice') {
    const preview = document.getElementById('audio-preview');
    if (!preview || !preview._blob) {
      showToast('Please record a voice message first.');
      return;
    }
    await uploadAndPost({ type: 'voice', blob: preview._blob }, location);
  } else {
    const text = document.getElementById('story-text')?.value?.trim();
    if (!text) {
      showToast('Please write something first.');
      return;
    }
    await uploadAndPost({ type: 'text', text }, location);
  }
}

export async function uploadAndPost(content, location) {
  showLoading();
  try {
    let storyData = {
      type: content.type,
      lat: location.lat,
      lng: location.lng,
      userId: getUserId(),
      district: location.district || ''
    };

    if (content.type === 'voice') {
      const audioUrl = await uploadAudio(content.blob);
      storyData.audioUrl = audioUrl;
    } else {
      storyData.text = content.text;
    }

    await postStory(storyData);
    showToast('Story posted! 🎉');
    resetForm();
  } catch (err) {
    console.error('Post error:', err);
    showToast(`Failed to post: ${err.message}`);
  } finally {
    hideLoading();
  }
}

function resetForm() {
  const textarea = document.getElementById('story-text');
  const counter = document.getElementById('char-counter');
  const preview = document.getElementById('audio-preview');
  if (textarea) textarea.value = '';
  if (counter) counter.textContent = `0 / ${MAX_TEXT_LENGTH}`;
  if (preview) { preview.innerHTML = ''; preview._blob = null; }
  switchMode('voice');
}
