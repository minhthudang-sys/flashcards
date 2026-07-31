const STORAGE_KEY = 'yoga-flashcards:cards';

let cards = loadCards();
let editingId = null;
let currentView = 'deck'; // 'deck' | 'create'
let createTriggerInfo = null;

let reviewQueue = [];
let reviewIndex = 0;
let isFlipped = false;
let sessionStats = { known: 0, learning: 0 };

// Elements
const deckView = document.getElementById('deck-view');
const deckContent = document.getElementById('deck-content');
const emptyState = document.getElementById('empty-state');
const emptyAddBtn = document.getElementById('empty-add-btn');
const addCardFab = document.getElementById('add-card-fab');
const deckFeedback = document.getElementById('deck-feedback');
const reviewView = document.getElementById('review-view');

const createView = document.getElementById('create-view');
const cancelCreateBtn = document.getElementById('cancel-create-btn');

const cardForm = document.getElementById('card-form');
const cardIdInput = document.getElementById('card-id');
const poseInput = document.getElementById('pose-input');
const sanskritInput = document.getElementById('sanskrit-input');
const cueInput = document.getElementById('cue-input');
const poseError = document.getElementById('pose-error');
const sanskritError = document.getElementById('sanskrit-error');
const cueError = document.getElementById('cue-error');
const saveCardBtn = document.getElementById('save-card-btn');

const startReviewBtn = document.getElementById('start-review-btn');
const reviewUnavailable = document.getElementById('review-unavailable');
const filterEmptyState = document.getElementById('filter-empty-state');
const cardList = document.getElementById('card-list');

const filterControl = document.querySelector('.filter-control');
const filterButtons = document.querySelectorAll('.filter-btn');
const countAll = document.getElementById('count-all');
const countKnown = document.getElementById('count-known');
const countLearning = document.getElementById('count-learning');

const FILTER_LABELS = { all: 'All', known: 'Known', learning: 'Still learning' };

let activeFilter = 'all';
let deckFeedbackTimeout = null;
let deckFeedbackExitTimeout = null;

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

  const hasCards = cards.length > 0;
  deckContent.classList.toggle('hidden', !hasCards);
  emptyState.classList.toggle('hidden', hasCards);
  addCardFab.classList.toggle('hidden', !hasCards);

  if (!hasCards) return;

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

  startReviewBtn.disabled = filteredCards.length === 0;

  const showFilterEmpty = filteredCards.length === 0;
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
    const sanskrit = card.sanskritName
      ? ` <em>(${escapeHtml(card.sanskritName)})</em>`
      : '';
    li.innerHTML = `
      <p class="card-question">${escapeHtml(card.pose)}${sanskrit}</p>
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

function clearFieldErrors() {
  poseError.classList.add('hidden');
  poseError.textContent = '';
  poseInput.removeAttribute('aria-invalid');
  sanskritError.classList.add('hidden');
  sanskritError.textContent = '';
  sanskritInput.removeAttribute('aria-invalid');
  cueError.classList.add('hidden');
  cueError.textContent = '';
  cueInput.removeAttribute('aria-invalid');
}

function enterCreateView(triggerInfo) {
  createTriggerInfo = triggerInfo;
  currentView = 'create';
  deckView.classList.add('hidden');
  addCardFab.classList.add('hidden');
  createView.classList.remove('hidden');
  poseInput.focus();
}

function openCreateView(triggerInfo) {
  editingId = null;
  cardIdInput.value = '';
  cardForm.reset();
  saveCardBtn.textContent = 'Save card';
  clearFieldErrors();
  enterCreateView(triggerInfo);
}

function openEditView(card, triggerInfo) {
  editingId = card.id;
  cardIdInput.value = card.id;
  poseInput.value = card.pose;
  sanskritInput.value = card.sanskritName;
  cueInput.value = card.cue;
  saveCardBtn.textContent = 'Save changes';
  clearFieldErrors();
  enterCreateView(triggerInfo);
}

function focusTrigger(info) {
  if (!info) return;
  if (info.kind === 'fab' && !addCardFab.classList.contains('hidden')) {
    addCardFab.focus();
  } else if (info.kind === 'empty' && !emptyAddBtn.classList.contains('hidden')) {
    emptyAddBtn.focus();
  } else if (info.kind === 'edit') {
    const btn = cardList.querySelector(`[data-id="${CSS.escape(info.cardId)}"] .edit-btn`);
    if (btn) btn.focus();
  }
}

function closeCreateView() {
  currentView = 'deck';
  createView.classList.add('hidden');
  deckView.classList.remove('hidden');
  renderDeck();
  focusTrigger(createTriggerInfo);
  createTriggerInfo = null;
}

function showDeckFeedback(text) {
  clearTimeout(deckFeedbackTimeout);
  clearTimeout(deckFeedbackExitTimeout);
  deckFeedback.textContent = text;
  deckFeedback.classList.remove('toast-exit');
  deckFeedback.classList.remove('hidden');
  deckFeedbackTimeout = setTimeout(() => {
    deckFeedback.classList.add('toast-exit');
    deckFeedbackExitTimeout = setTimeout(() => {
      deckFeedback.classList.add('hidden');
      deckFeedback.classList.remove('toast-exit');
    }, 200);
  }, 1500);
}

emptyAddBtn.addEventListener('click', () => openCreateView({ kind: 'empty' }));
addCardFab.addEventListener('click', () => openCreateView({ kind: 'fab' }));
cancelCreateBtn.addEventListener('click', () => closeCreateView());

createView.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeCreateView();
  }
});

cardForm.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    cardForm.requestSubmit();
  }
});

cardForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const pose = poseInput.value.trim();
  const sanskritName = sanskritInput.value.trim();
  const cue = cueInput.value.trim();

  clearFieldErrors();
  let firstInvalid = null;
  if (!pose) {
    poseError.textContent = 'Enter the pose name.';
    poseError.classList.remove('hidden');
    poseInput.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || poseInput;
  }
  if (!sanskritName) {
    sanskritError.textContent = 'Enter the Sanskrit name.';
    sanskritError.classList.remove('hidden');
    sanskritInput.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || sanskritInput;
  }
  if (!cue) {
    cueError.textContent = 'Enter the teaching cue.';
    cueError.classList.remove('hidden');
    cueInput.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || cueInput;
  } else if (cue.length > 100) {
    cueError.textContent = 'Teaching cue must be 100 characters or fewer.';
    cueError.classList.remove('hidden');
    cueInput.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || cueInput;
  }
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const wasEditing = Boolean(editingId);
  let newCard = null;

  if (editingId) {
    const card = cards.find((c) => c.id === editingId);
    card.pose = pose;
    card.sanskritName = sanskritName;
    card.cue = cue;
  } else {
    newCard = {
      id: crypto.randomUUID(),
      pose,
      sanskritName,
      cue,
      status: 'learning',
    };
    cards.push(newCard);
  }

  saveCards();

  let message = wasEditing ? 'Changes saved.' : 'Card added.';
  if (newCard && activeFilter !== 'all' && newCard.status !== activeFilter) {
    message = `Card added — hidden by the "${FILTER_LABELS[activeFilter]}" filter.`;
  }

  currentView = 'deck';
  createView.classList.add('hidden');
  deckView.classList.remove('hidden');
  createTriggerInfo = null;
  renderDeck();
  showDeckFeedback(message);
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
    openEditView(card, { kind: 'edit', cardId: id });
  }

  if (e.target.classList.contains('delete-btn')) {
    if (confirm('Delete this card? This cannot be undone.')) {
      cards = cards.filter((c) => c.id !== id);
      saveCards();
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
  addCardFab.classList.add('hidden');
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
  reviewSanskritEl.classList.toggle('hidden', !card.sanskritName);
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
