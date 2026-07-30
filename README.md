# Yoga Flashcards

A single-purpose flashcard app for yoga teachers. Create question-and-answer
cards in your own words, review them with a flip interaction, and mark each
one Known or Still learning as you go. Your deck and study progress are
saved in the browser and survive a page reload.

This app does not generate or suggest any yoga, anatomical, safety, or
medical content — all card content is written by you.

## Running it

No install and no build step. Either:

- Open `index.html` directly in a browser, or
- Serve the folder with any static file server, e.g. `python3 -m http.server`
  from this directory, then visit `http://localhost:8000`.

## Deploying to GitHub Pages

Push this folder to a GitHub repository and enable GitHub Pages for the
branch/root (Settings → Pages). No build step is required since it's plain
HTML/CSS/JS.

## Data storage

All cards and their study status are stored in your browser's
`localStorage`. Clearing your browser's site data for this page will erase
your deck.
