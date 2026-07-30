const STORAGE_KEY = 'yoga-flashcards:cards';

let cards = loadCards();
let editingId = null;

let reviewQueue = [];
let reviewIndex = 0;
let isFlipped = false;
let sessionStats = { known: 0, learning: 0 };

// Elements
const deckView = document.getElementById('deck-view');
const reviewView = document.getElementById('review-view');

const cardForm = document.getElementById('card-form');
const cardIdInput = document.getElementById('card-id');
const poseInput = document.getElementById('pose-input');
const sanskritInput = document.getElementById('sanskrit-input');
const cueInput = document.getElementById('cue-input');
const saveCardBtn = document.getElementById('save-card-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const startReviewBtn = document.getElementById('start-review-btn');
const reviewUnavailable = document.getElementById('review-unavailable');
const emptyState = document.getElementById('empty-state');
const filterEmptyState = document.getElementById('filter-empty-state');
const cardList = document.getElementById('card-list');

const filterControl = document.querySelector('.filter-control');
const filterButtons = document.querySelectorAll('.filter-btn');
const countAll = document.getElementById('count-all');
const countKnown = document.getElementById('count-known');
const countLearning = document.getElementById('count-learning');

const FILTER_LABELS = { all: 'All', known: 'Known', learning: 'Still learning' };

let activeFilter = 'all';

const exitReviewBtn = document.getElementById('exit-review-btn');
const reviewProgress = document.getElementById('review-progress');
const reviewContext = document.getElementById('review-context');
const reviewCardEl = document.getElementById('review-card');
const reviewPoseEl = document.getElementById('review-pose');
const reviewSanskritEl = document.getElementById('review-sanskrit');
const reviewCueEl = document.getElementById('review-cue');
const flipBtn = document.getElementById('flip-btn');
const markActions = document.getElementById('mark-actions');
const markKnownBtn = document.getElementById('mark-known-btn');
const markLearningBtn = document.getElementById('mark-learning-btn');
const reviewSummaryEl = document.getElementById('review-summary');
const summaryText = document.getElementById('summary-text');
const backToDeckBtn = document.getElementById('back-to-deck-btn');

function loadCards() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveCards() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
}

function getFilteredCards() {
  return cards.filter((c) => activeFilter === 'all' || c.status === activeFilter);
}

function renderDeck() {
  cardList.innerHTML = '';

  const knownCount = cards.filter((c) => c.status === 'known').length;
  const learningCount = cards.filter((c) => c.status === 'learning').length;
  countAll.textContent = `· ${cards.length}`;
  countKnown.textContent = `· ${knownCount}`;
  countLearning.textContent = `· ${learningCount}`;

  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === activeFilter;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  const filteredCards = getFilteredCards();

  emptyState.classList.toggle('hidden', cards.length > 0);
  startReviewBtn.classList.toggle('hidden', cards.length === 0);
  startReviewBtn.disabled = filteredCards.length === 0;

  const showFilterEmpty = cards.length > 0 && filteredCards.length === 0;
  reviewUnavailable.classList.toggle('hidden', !showFilterEmpty);
  if (showFilterEmpty) {
    reviewUnavailable.textContent = activeFilter === 'known'
      ? 'No known cards to review.'
      : 'No cards still learning to review.';
  }
  filterEmptyState.classList.toggle('hidden', !showFilterEmpty);
  if (showFilterEmpty) {
    filterEmptyState.textContent = activeFilter === 'known'
      ? 'No known cards yet.'
      : 'No cards still learning.';
  }

  for (const card of filteredCards) {
    const li = document.createElement('li');
    li.className = 'card-item';
    li.dataset.id = card.id;
    li.innerHTML = `
      <p class="card-question">${escapeHtml(card.pose)} <em>(${escapeHtml(card.sanskritName)})</em></p>
      <p class="card-answer">${escapeHtml(card.cue)}</p>
      <div class="card-item-actions">
        <button type="button" class="secondary edit-btn">Edit</button>
        <button type="button" class="danger delete-btn">Delete</button>
      </div>
    `;
    cardList.appendChild(li);
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function resetForm() {
  editingId = null;
  cardForm.reset();
  saveCardBtn.textContent = 'Add card';
  cancelEditBtn.classList.add('hidden');
}

cardForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const pose = poseInput.value.trim();
  const sanskritName = sanskritInput.value.trim();
  const cue = cueInput.value.trim();
  if (!pose || !sanskritName || !cue) return;

  if (editingId) {
    const card = cards.find((c) => c.id === editingId);
    card.pose = pose;
    card.sanskritName = sanskritName;
    card.cue = cue;
  } else {
    cards.push({
      id: crypto.randomUUID(),
      pose,
      sanskritName,
      cue,
      status: 'new',
    });
  }

  saveCards();
  resetForm();
  renderDeck();
});

cancelEditBtn.addEventListener('click', () => {
  resetForm();
});

filterControl.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  renderDeck();
});

cardList.addEventListener('click', (e) => {
  const li = e.target.closest('.card-item');
  if (!li) return;
  const id = li.dataset.id;

  if (e.target.classList.contains('edit-btn')) {
    const card = cards.find((c) => c.id === id);
    editingId = id;
    cardIdInput.value = id;
    poseInput.value = card.pose;
    sanskritInput.value = card.sanskritName;
    cueInput.value = card.cue;
    saveCardBtn.textContent = 'Save changes';
    cancelEditBtn.classList.remove('hidden');
    poseInput.focus();
  }

  if (e.target.classList.contains('delete-btn')) {
    if (confirm('Delete this card? This cannot be undone.')) {
      cards = cards.filter((c) => c.id !== id);
      saveCards();
      if (editingId === id) resetForm();
      renderDeck();
    }
  }
});

startReviewBtn.addEventListener('click', () => {
  reviewQueue = getFilteredCards();
  reviewIndex = 0;
  sessionStats = { known: 0, learning: 0 };
  reviewContext.textContent = `Reviewing: ${FILTER_LABELS[activeFilter]}`;
  deckView.classList.add('hidden');
  reviewView.classList.remove('hidden');
  reviewSummaryEl.classList.add('hidden');
  reviewCardEl.classList.remove('hidden');
  showReviewCard();
});

function showReviewCard() {
  isFlipped = false;
  const card = reviewQueue[reviewIndex];
  reviewProgress.textContent = `Card ${reviewIndex + 1} of ${reviewQueue.length}`;
  reviewPoseEl.textContent = card.pose;
  reviewSanskritEl.textContent = card.sanskritName;
  reviewCueEl.textContent = card.cue;
  reviewCueEl.classList.add('hidden');
  markActions.classList.add('hidden');
  flipBtn.classList.remove('hidden');
}

flipBtn.addEventListener('click', () => {
  isFlipped = true;
  reviewCueEl.classList.remove('hidden');
  markActions.classList.remove('hidden');
  flipBtn.classList.add('hidden');
});

function markCard(status) {
  const card = reviewQueue[reviewIndex];
  const original = cards.find((c) => c.id === card.id);
  original.status = status;
  saveCards();
  sessionStats[status === 'known' ? 'known' : 'learning']++;

  reviewIndex++;
  if (reviewIndex < reviewQueue.length) {
    showReviewCard();
  } else {
    showSummary();
  }
}

markKnownBtn.addEventListener('click', () => markCard('known'));
markLearningBtn.addEventListener('click', () => markCard('learning'));

function showSummary() {
  reviewCardEl.classList.add('hidden');
  reviewSummaryEl.classList.remove('hidden');
  summaryText.textContent = `Review complete: ${sessionStats.known} known, ${sessionStats.learning} still learning.`;
}

function exitToDeck() {
  reviewView.classList.add('hidden');
  deckView.classList.remove('hidden');
  renderDeck();
}

exitReviewBtn.addEventListener('click', exitToDeck);
backToDeckBtn.addEventListener('click', exitToDeck);

renderDeck();
