import { getMoodVotes } from '../services/firestore.js';

let pollingInterval = null;
let currentNeighborhood = null;
let moodVoteModalCallback = null;

export function setMoodVoteModalCallback(cb) {
  moodVoteModalCallback = cb;
}

export async function init(neighborhood) {
  currentNeighborhood = neighborhood;
  const widget = document.getElementById('mood-widget');
  if (!widget) return;

  widget.addEventListener('click', () => {
    if (moodVoteModalCallback) moodVoteModalCallback(neighborhood);
  });

  const votes = await getMoodVotes(neighborhood);
  update(votes);
  startPolling();
}

export function update(votes) {
  const display = document.getElementById('mood-display');
  if (!display) return;

  const sorted = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) {
    display.textContent = '😶';
    return;
  }

  // Show top 3 emojis
  display.textContent = sorted
    .slice(0, 3)
    .map(([emoji]) => emoji)
    .join('');
}

export function startPolling() {
  stopPolling();
  pollingInterval = setInterval(async () => {
    if (!currentNeighborhood) return;
    try {
      const votes = await getMoodVotes(currentNeighborhood);
      update(votes);
    } catch (err) {
      console.error('Mood poll error:', err);
    }
  }, 30000);
}

export function stopPolling() {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}
