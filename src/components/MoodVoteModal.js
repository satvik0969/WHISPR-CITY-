import { postMoodVote, getMoodVotes, hasUserVotedToday } from '../services/firestore.js';
import { showToast } from '../main.js';

const EMOJIS = [
  { emoji: '😊', label: 'happy' },
  { emoji: '😢', label: 'sad' },
  { emoji: '😡', label: 'angry' },
  { emoji: '😰', label: 'anxious' },
  { emoji: '😴', label: 'tired' },
  { emoji: '🎉', label: 'celebrating' },
  { emoji: '🤔', label: 'thoughtful' },
  { emoji: '😎', label: 'cool' },
  { emoji: '😭', label: 'crying' },
  { emoji: '🔥', label: 'on fire' },
  { emoji: '💪', label: 'strong' },
  { emoji: '🙏', label: 'grateful' }
];

let currentNeighborhood = null;
let currentUserId = null;
let onVoteCallback = null;

export function setOnVoteCallback(cb) {
  onVoteCallback = cb;
}

export async function show(neighborhood, userId) {
  currentNeighborhood = neighborhood;
  currentUserId = userId;

  const modal = document.getElementById('mood-vote-modal');
  if (!modal) return;

  const gridEl = modal.querySelector('#emoji-grid');
  if (gridEl) {
    gridEl.innerHTML = renderEmojiGrid();
    attachEmojiListeners(gridEl);
  }

  // Load current votes
  try {
    const votes = await getMoodVotes(neighborhood);
    renderVoteCounts(modal, votes);
  } catch (err) {
    console.error('Error loading mood votes:', err);
  }

  // Check if already voted
  let voted = false;
  try {
    voted = await hasUserVotedToday(neighborhood, userId);
  } catch (err) {
    console.error('Error checking vote status:', err);
  }

  if (voted) {
    const gridEl2 = modal.querySelector('#emoji-grid');
    if (gridEl2) {
      gridEl2.querySelectorAll('.emoji-btn').forEach(btn => {
        btn.disabled = true;
        btn.title = 'You already voted today';
      });
    }
    showToast('You already voted today!');
  }

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');

  const closeBtn = modal.querySelector('.modal-close-btn');
  if (closeBtn) closeBtn.onclick = hide;

  modal.addEventListener('click', e => {
    if (e.target === modal) hide();
  }, { once: true });

  const escHandler = e => {
    if (e.key === 'Escape') {
      hide();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);
}

export function hide() {
  const modal = document.getElementById('mood-vote-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}

export async function submitVote(emoji) {
  if (!currentNeighborhood || !currentUserId) return;

  try {
    const alreadyVoted = await hasUserVotedToday(currentNeighborhood, currentUserId);
    if (alreadyVoted) {
      showToast('You already voted today!');
      return;
    }

    await postMoodVote(currentNeighborhood, emoji, currentUserId);
    showToast(`Voted ${emoji}!`);

    if (onVoteCallback) onVoteCallback();
    hide();
  } catch (err) {
    console.error('Vote error:', err);
    showToast('Failed to submit vote.');
  }
}

export function renderEmojiGrid() {
  return EMOJIS.map(({ emoji, label }) =>
    `<button class="emoji-btn" data-emoji="${emoji}" aria-label="Vote ${label} ${emoji}">${emoji}</button>`
  ).join('');
}

function attachEmojiListeners(gridEl) {
  gridEl.querySelectorAll('.emoji-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const emoji = btn.dataset.emoji;
      submitVote(emoji);
    });
  });
}

function renderVoteCounts(modal, votes) {
  const sorted = Object.entries(votes).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const summaryEl = modal.querySelector('#vote-summary');
  if (!summaryEl) return;
  if (sorted.length === 0) {
    summaryEl.textContent = 'No votes yet today.';
    return;
  }
  summaryEl.textContent = sorted.map(([e, c]) => `${e} ${c}`).join('  ');
}
