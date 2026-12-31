import {
  DEFAULT_POINTS,
  createSong,
  deleteSong,
  loadSongs,
  normalizeLyrics,
  normalizePoints,
  saveSongs,
  searchSongs,
  updateSong,
} from './store.js';
import {
  countWordLetters,
  createGame,
  createPractice,
  getPracticeProgress,
  revealAllWords,
  revealWord,
  tokenizeLyrics,
} from './practice.js';
import { createLibraryExport, parseLibraryImport } from './library.js';
import { paginateItems } from './pagination.js';
import { getAdjacentSongIndex } from './navigation.js';
import { sortSongs } from './sort.js';
import {
  filterSongsByPresenter,
  isSamePresenter,
  loadPresenter,
  normalizePresenter,
  savePresenter,
} from './presenter.js';
import { getYouTubeEmbedUrl, getYouTubeVideoId, normalizeYouTubeUrl } from './youtube.js';
import { fetchRemoteLibrary, pushRemoteLibrary } from './remoteLibrary.js';

const SERVER_SYNC_KEY = 'paroles.server-synced.v1';

const state = {
  songs: loadSongs(localStorage),
  presenter: loadPresenter(localStorage),
  presenterFilter: 'all',
  sortBy: 'title',
  page: 1,
  totalPages: 1,
  query: '',
  editingId: null,
  dialogMissingWordIndexes: null,
  practice: null,
  gameFilter: false,
};

let serverReady = false;
let serverSyncTimer = null;
let serverSyncQueue = Promise.resolve();

const elements = {
  addSong: document.querySelector('#add-song'),
  cancelDialog: document.querySelector('#cancel-dialog'),
  closeDialog: document.querySelector('#close-dialog'),
  clearMissingWords: document.querySelector('#clear-missing-words'),
  currentPresenter: document.querySelector('#current-presenter'),
  dataStatus: document.querySelector('#data-status'),
  dialog: document.querySelector('#song-dialog'),
  dialogTitle: document.querySelector('#dialog-title'),
  difficulty: document.querySelector('#difficulty'),
  difficultyField: document.querySelector('#difficulty-field'),
  exportLibrary: document.querySelector('#export-library'),
  form: document.querySelector('#song-form'),
  importFile: document.querySelector('#import-file'),
  importLibrary: document.querySelector('#import-library'),
  gameMode: document.querySelector('#game-mode'),
  gamePointsPreview: document.querySelector('#game-points-preview'),
  libraryTitle: document.querySelector('#library-title'),
  nextSong: document.querySelector('#next-song'),
  nextPage: document.querySelector('#next-page'),
  previousPage: document.querySelector('#previous-page'),
  previousSong: document.querySelector('#previous-song'),
  pagination: document.querySelector('#pagination'),
  pagePosition: document.querySelector('#page-position'),
  practiceNavigation: document.querySelector('#practice-navigation'),
  practicePosition: document.querySelector('#practice-position'),
  presenterFilter: document.querySelector('#presenter-filter'),
  presenterFilterField: document.querySelector('#presenter-filter-field'),
  sortSongs: document.querySelector('#sort-songs'),
  lyricsPickerCount: document.querySelector('#lyrics-picker-count'),
  lyricsWordList: document.querySelector('#lyrics-word-list'),
  practice: document.querySelector('#practice'),
  practiceEyebrow: document.querySelector('#practice-eyebrow'),
  practiceArtist: document.querySelector('#practice-artist'),
  practiceLyrics: document.querySelector('#practice-lyrics'),
  practiceMessage: document.querySelector('#practice-message'),
  practiceProgress: document.querySelector('#practice-progress'),
  practiceTitle: document.querySelector('#practice-title'),
  practiceVideo: document.querySelector('#practice-video'),
  toggleFullscreen: document.querySelector('#toggle-fullscreen'),
  practiceMode: document.querySelector('#practice-mode'),
  remask: document.querySelector('#remask'),
  revealAll: document.querySelector('#reveal-all'),
  closePractice: document.querySelector('#close-practice'),
  search: document.querySelector('#search'),
  startGame: document.querySelector('#start-game'),
  startPractice: document.querySelector('#start-practice'),
  songArtist: document.querySelector('#song-artist'),
  songList: document.querySelector('#song-list'),
  songLyrics: document.querySelector('#song-lyrics'),
  songPoints: document.querySelector('#song-points'),
  songPresenter: document.querySelector('#song-presenter'),
  songTitle: document.querySelector('#song-title'),
  songYoutube: document.querySelector('#song-youtube'),
};

elements.currentPresenter.value = state.presenter;

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character]);
}

function renderLyricsPicker() {
  const tokens = tokenizeLyrics(normalizeLyrics(elements.songLyrics.value));
  const selectedIndexes = new Set(state.dialogMissingWordIndexes ?? []);
  const hasManualSelection = Array.isArray(state.dialogMissingWordIndexes);
  let selectedCount = 0;

  elements.lyricsWordList.innerHTML = tokens.map((token, index) => {
    if (token.type === 'text') {
      return escapeHtml(token.value);
    }
    if (token.maskable === false) {
      return `<span class="lyric-protected" title="Passage toujours visible">${escapeHtml(token.value)}</span>`;
    }
    const isSelected = selectedIndexes.has(index);
    if (isSelected) {
      selectedCount += 1;
    }
    return `<button class="lyric-word${isSelected ? ' is-missing' : ''}" type="button" data-word-index="${index}" aria-pressed="${isSelected}">${escapeHtml(token.value)}</button>`;
  }).join('');

  if (!hasManualSelection) {
    elements.lyricsPickerCount.textContent = 'Aucun mot sélectionné : les points sont utilisés.';
  } else if (selectedCount === 0) {
    elements.lyricsPickerCount.textContent = 'Aucun mot masqué en mode jeu.';
  } else {
    const label = selectedCount === 1 ? 'mot sélectionné' : 'mots sélectionnés';
    elements.lyricsPickerCount.textContent = `${selectedCount} ${label}.`;
  }
}

function songCard(song) {
  const details = [
    song.artist ? escapeHtml(song.artist) : '',
    song.presenter ? `Présenté par ${escapeHtml(song.presenter)}` : '',
  ].filter(Boolean).join(' · ');
  const detailsHtml = details ? `<p class="song-artist">${details}</p>` : '';
  const songId = escapeHtml(song.id);
  const songTitle = escapeHtml(song.title);
  const youtubeUrl = normalizeYouTubeUrl(song.youtubeUrl);
  const youtubeLink = youtubeUrl
    ? `<a class="song-youtube" href="${escapeHtml(youtubeUrl)}" target="_blank" rel="noopener noreferrer">Écouter sur YouTube</a>`
    : '';
  const gameButton = isSamePresenter(song.presenter, state.presenter)
    ? `<button class="button button-secondary" type="button" data-action="game" data-id="${songId}">Jouer</button>`
    : '';
  return `
    <article class="song-card">
      <div>
        <h3>${songTitle}</h3>
        ${detailsHtml}
        ${youtubeLink}
      </div>
      <div class="song-actions">
        <button class="button button-secondary" type="button" data-action="practice" data-id="${songId}">S’entraîner</button>
        ${gameButton}
        <button class="icon-button" type="button" data-action="edit" data-id="${songId}" aria-label="Modifier ${songTitle}">✎</button>
        <button class="icon-button" type="button" data-action="delete" data-id="${songId}" aria-label="Supprimer ${songTitle}">×</button>
      </div>
    </article>
  `;
}

function getOrderedSongs() {
  return sortSongs(state.songs, state.sortBy);
}

function getGameSongs() {
  return sortSongs(filterSongsByPresenter(state.songs, state.presenter), state.sortBy);
}

function renderPresenterFilter() {
  const presenters = [...new Set(state.songs.map((song) => song.presenter).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second, 'fr', { sensitivity: 'base' }));
  const selectedPresenter = state.presenterFilter === 'all'
    ? null
    : presenters.find((presenter) => isSamePresenter(presenter, state.presenterFilter));

  if (state.presenterFilter !== 'all' && !selectedPresenter) {
    state.presenterFilter = 'all';
  } else if (selectedPresenter) {
    state.presenterFilter = selectedPresenter;
  }

  elements.presenterFilter.innerHTML = [
    '<option value="all">Tous les présentateurs</option>',
    ...presenters.map((presenter) => `<option value="${escapeHtml(presenter)}">${escapeHtml(presenter)}</option>`),
  ].join('');
  elements.presenterFilter.value = state.presenterFilter;
  elements.presenterFilterField.hidden = state.gameFilter;
  elements.sortSongs.value = state.sortBy;
}

function updateGamePointsPreview() {
  const isGame = state.practice?.mode === 'game';
  elements.gamePointsPreview.hidden = !isGame;
  if (!isGame) {
    return;
  }

  const song = state.songs.find((item) => item.id === state.practice.songId);
  if (!song) {
    return;
  }

  const points = normalizePoints(song.points);
  const gameTokens = createGame(song.lyrics, points, () => 0, song.missingWordIndexes);
  const missingCount = getPracticeProgress(gameTokens).total;
  const label = missingCount === 1 ? 'mot masqué' : 'mots masqués';
  elements.gamePointsPreview.textContent = Array.isArray(song.missingWordIndexes)
    ? `${missingCount} ${label} défini${missingCount > 1 ? 's' : ''} dans l’édition`
    : `${missingCount} ${label} pour ${points} points`;
}

function clearPracticeVideo() {
  elements.practiceVideo.hidden = true;
  elements.practiceVideo.innerHTML = '';
  delete elements.practiceVideo.dataset.embedUrl;
}

function renderPractice() {
  const isGame = state.practice?.mode === 'game';
  document.body.classList.toggle('mode-active', Boolean(state.practice));
  elements.practice.classList.toggle('is-game', isGame);
  if (!state.practice) {
    exitFullscreen();
    elements.practice.hidden = true;
    clearPracticeVideo();
    return;
  }

  const song = state.songs.find((item) => item.id === state.practice.songId);
  if (!song || (isGame && !isSamePresenter(song.presenter, state.presenter))) {
    state.practice = null;
    document.body.classList.remove('mode-active');
    exitFullscreen();
    elements.practice.hidden = true;
    clearPracticeVideo();
    return;
  }

  const orderedSongs = getOrderedSongs();
  const currentSongIndex = orderedSongs.findIndex((item) => item.id === song.id);
  elements.practiceNavigation.hidden = isGame;
  if (!isGame && currentSongIndex !== -1) {
    elements.previousSong.disabled = currentSongIndex === 0;
    elements.nextSong.disabled = currentSongIndex === orderedSongs.length - 1;
    elements.practicePosition.textContent = `${currentSongIndex + 1} / ${orderedSongs.length}`;
  }

  const progress = getPracticeProgress(state.practice.tokens);
  const embedUrl = getYouTubeEmbedUrl(song.youtubeUrl);
  elements.practice.hidden = false;
  elements.practiceEyebrow.textContent = isGame ? 'Mode jeu' : 'Mode entraînement';
  elements.practiceMode.setAttribute('aria-pressed', String(!isGame));
  elements.gameMode.setAttribute('aria-pressed', String(isGame));
  elements.difficultyField.hidden = isGame;
  elements.remask.textContent = isGame ? 'Rejouer' : 'Masquer à nouveau';
  updateGamePointsPreview();
  elements.practiceTitle.textContent = song.title;
  elements.practiceArtist.textContent = song.artist ? `— ${song.artist}` : '';
  if (embedUrl) {
    if (elements.practiceVideo.dataset.embedUrl !== embedUrl) {
      elements.practiceVideo.dataset.embedUrl = embedUrl;
      elements.practiceVideo.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" title="YouTube — ${escapeHtml(song.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    }
    elements.practiceVideo.hidden = false;
  } else {
    clearPracticeVideo();
  }
  const lyricsScrollTop = elements.practiceLyrics.scrollTop;
  elements.practiceLyrics.innerHTML = state.practice.tokens.map((token, index) => {
    if (token.type === 'text') {
      return escapeHtml(token.value);
    }
    if (token.hidden && !token.revealed && token.maskable !== false) {
      const blanks = '-'.repeat(countWordLetters(token.value));
      return `<button class="lyric-blank" type="button" data-token-index="${index}" aria-label="Révéler le mot masqué">${blanks}</button>`;
    }
    return `<span class="${token.hidden && token.maskable !== false ? 'revealed-word' : ''}">${escapeHtml(token.value)}</span>`;
  }).join('');
  elements.practiceLyrics.scrollTop = lyricsScrollTop;
  elements.practiceProgress.textContent = progress.total === 0
    ? ''
    : `${progress.revealed} / ${progress.total} mots révélés${isGame ? ` · ${state.practice.points} points` : ''}`;
  elements.practiceMessage.textContent = progress.total === 0
    ? 'Cette chanson ne contient pas de mots à masquer.'
    : progress.remaining === 0
      ? 'Bravo, toutes les paroles sont révélées !'
      : isGame
        ? 'Clique sur les mots masqués. Change les points puis Rejoue.'
        : 'Clique sur un mot masqué pour le révéler.';
  elements.revealAll.disabled = progress.remaining === 0;
}

function renderPagination(totalPages) {
  elements.pagination.hidden = totalPages <= 1;
  if (totalPages <= 1) {
    return;
  }

  elements.previousPage.disabled = state.page === 1;
  elements.nextPage.disabled = state.page === totalPages;
  elements.pagePosition.textContent = `Page ${state.page} / ${totalPages}`;
}

function render() {
  renderPractice();
  renderPresenterFilter();
  elements.libraryTitle.textContent = state.gameFilter ? 'Chansons à jouer' : 'Mes chansons';
  const hasPresenterFilter = !state.gameFilter && state.presenterFilter !== 'all';
  let availableSongs = state.gameFilter ? getGameSongs() : getOrderedSongs();
  if (hasPresenterFilter) {
    availableSongs = filterSongsByPresenter(availableSongs, state.presenterFilter);
  }
  const songs = searchSongs(availableSongs, state.query);
  const pagination = paginateItems(songs, state.page);
  state.page = pagination.page;
  state.totalPages = pagination.totalPages;
  renderPagination(pagination.totalPages);
  if (songs.length === 0) {
    let message = 'Ta bibliothèque est vide pour le moment.';
    let title = 'Commence ta collection';
    if (state.query) {
      message = 'Aucune chanson ne correspond à ta recherche.';
      title = 'Aucun résultat';
    } else if (state.gameFilter) {
      message = state.presenter
        ? `Aucune chanson pour ${escapeHtml(state.presenter)}.`
        : 'Indique ton nom de présentateur pour jouer.';
      title = 'Aucun jeu disponible';
    } else if (hasPresenterFilter) {
      message = `Aucune chanson pour ${escapeHtml(state.presenterFilter)}.`;
      title = 'Aucun résultat';
    }
    const showAdd = !state.query && (state.songs.length === 0 || (!state.gameFilter && !hasPresenterFilter));
    elements.songList.innerHTML = `
      <div class="empty-state">
        <h3>${title}</h3>
        <p>${message}</p>
        ${showAdd ? '<button class="button button-primary" type="button" data-action="add">Ajouter ma première chanson</button>' : ''}
      </div>
    `;
    return;
  }

  elements.songList.innerHTML = pagination.items.map(songCard).join('');
}

function persist() {
  state.practice = null;
  state.gameFilter = false;
  state.page = 1;
  exitFullscreen();
  saveSongs(localStorage, state.songs);
  scheduleServerSync();
  render();
}

function openDialog(song = null) {
  state.editingId = song?.id ?? null;
  state.dialogMissingWordIndexes = song?.missingWordIndexes ?? null;
  elements.dialogTitle.textContent = song ? 'Modifier la chanson' : 'Ajouter une chanson';
  elements.form.reset();
  elements.songTitle.value = song?.title ?? '';
  elements.songArtist.value = song?.artist ?? '';
  elements.songPresenter.value = song ? song.presenter ?? '' : state.presenter;
  elements.songPoints.value = song ? normalizePoints(song.points) : DEFAULT_POINTS;
  elements.songLyrics.value = song?.lyrics ?? '';
  elements.songYoutube.value = song?.youtubeUrl ?? '';
  elements.songYoutube.setCustomValidity('');
  renderLyricsPicker();
  elements.dialog.showModal();
  elements.songTitle.focus();
}

function closeDialog() {
  elements.dialog.close();
  state.editingId = null;
  state.dialogMissingWordIndexes = null;
}

function openGameSession(songId = null) {
  state.practice = null;
  state.gameFilter = false;
  state.page = 1;
  exitFullscreen();
  render();
  window.dispatchEvent(new CustomEvent('paroles:open-game-session', { detail: { songId } }));
}

function startPractice(songId, mode = 'practice') {
  const song = state.songs.find((item) => item.id === songId);
  if (!song) {
    return;
  }

  if (mode === 'game' && !isSamePresenter(song.presenter, state.presenter)) {
    state.gameFilter = true;
    state.practice = null;
    render();
    elements.currentPresenter.setCustomValidity('Cette chanson ne correspond pas à ton présentateur.');
    elements.currentPresenter.reportValidity();
    return;
  }

  if (mode === 'game') {
    openGameSession(songId);
    return;
  }

  const nextGameFilter = mode === 'game';
  if (state.gameFilter !== nextGameFilter) {
    state.page = 1;
  }
  state.gameFilter = nextGameFilter;
  elements.currentPresenter.setCustomValidity('');
  const points = normalizePoints(song.points);
  state.practice = {
    songId,
    mode,
    points,
    tokens: mode === 'game'
      ? createGame(song.lyrics, points, Math.random, song.missingWordIndexes)
      : createPractice(song.lyrics, Number(elements.difficulty.value)),
  };
  render();
  elements.practiceLyrics.scrollTop = 0;
  elements.practice.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function navigatePractice(offset) {
  if (state.practice?.mode !== 'practice') {
    return;
  }

  const orderedSongs = getOrderedSongs();
  const nextIndex = getAdjacentSongIndex(orderedSongs, state.practice.songId, offset);
  if (nextIndex === -1) {
    return;
  }
  startPractice(orderedSongs[nextIndex].id, 'practice');
}

function exitFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function closePracticeMode() {
  state.practice = null;
  state.gameFilter = false;
  state.page = 1;
  exitFullscreen();
  render();
}

function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  elements.toggleFullscreen.textContent = isFullscreen ? 'Quitter le plein écran' : 'Plein écran';
  elements.toggleFullscreen.setAttribute(
    'aria-label',
    isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran',
  );
}

function showDataStatus(message, isError = false) {
  elements.dataStatus.textContent = message;
  elements.dataStatus.hidden = false;
  elements.dataStatus.classList.toggle('is-error', isError);
}

function scheduleServerSync() {
  if (!serverReady) {
    return;
  }
  clearTimeout(serverSyncTimer);
  serverSyncTimer = setTimeout(() => {
    const songs = state.songs;
    const presenter = state.presenter;
    serverSyncQueue = serverSyncQueue
      .catch(() => {})
      .then(() => pushRemoteLibrary(songs, presenter))
      .catch(() => showDataStatus('Serveur indisponible : modification conservée localement.', true));
  }, 150);
}

async function initializeLibrary() {
  const initialSongs = state.songs;
  const initialPresenter = state.presenter;
  try {
    let remoteLibrary = await fetchRemoteLibrary();
    const hasLocalChanges = state.songs !== initialSongs || state.presenter !== initialPresenter;
    const shouldMigrate = !hasLocalChanges
      && remoteLibrary.songs.length === 0
      && state.songs.length > 0
      && localStorage.getItem(SERVER_SYNC_KEY) !== 'true';
    if (hasLocalChanges || shouldMigrate) {
      remoteLibrary = await pushRemoteLibrary(state.songs, state.presenter);
    }
    state.songs = remoteLibrary.songs;
    state.presenter = remoteLibrary.presenter;
    saveSongs(localStorage, state.songs);
    savePresenter(localStorage, state.presenter);
    localStorage.setItem(SERVER_SYNC_KEY, 'true');
    serverReady = true;
    elements.currentPresenter.value = state.presenter;
    render();
  } catch {
    serverReady = false;
  }
}

function exportLibraryData() {
  const data = createLibraryExport(state.songs, state.presenter);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `paroles-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  showDataStatus('Export de la bibliothèque terminé.');
}

async function importLibraryData(file) {
  const data = JSON.parse(await file.text());
  const imported = parseLibraryImport(data);
  if (!confirm('Importer ce fichier remplacera ta bibliothèque et ton présentateur courant. Continuer ?')) {
    return;
  }

  state.songs = imported.songs;
  state.presenter = imported.presenter;
  state.presenterFilter = 'all';
  state.query = '';
  state.page = 1;
  state.practice = null;
  state.gameFilter = false;
  state.dialogMissingWordIndexes = null;
  saveSongs(localStorage, state.songs);
  savePresenter(localStorage, state.presenter);
  scheduleServerSync();
  elements.currentPresenter.value = state.presenter;
  elements.currentPresenter.setCustomValidity('');
  elements.search.value = '';
  exitFullscreen();
  render();
  const label = state.songs.length === 1 ? 'chanson importée' : 'chansons importées';
  showDataStatus(`${state.songs.length} ${label}.`);
}

window.addEventListener('paroles:presenter-changed', (event) => {
  const nextPresenter = normalizePresenter(event.detail?.presenter);
  const presenterChanged = state.presenter !== nextPresenter;
  state.presenter = nextPresenter;
  elements.currentPresenter.value = state.presenter;
  elements.currentPresenter.setCustomValidity('');
  if (presenterChanged) {
    scheduleServerSync();
  }
});
elements.exportLibrary.addEventListener('click', exportLibraryData);
elements.importLibrary.addEventListener('click', () => elements.importFile.click());
elements.importFile.addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  try {
    await importLibraryData(file);
  } catch (error) {
    const message = error instanceof SyntaxError
      ? 'Fichier JSON invalide.'
      : error.message || 'Import impossible.';
    showDataStatus(message, true);
  } finally {
    event.target.value = '';
  }
});
elements.addSong.addEventListener('click', () => openDialog());
elements.closeDialog.addEventListener('click', closeDialog);
elements.cancelDialog.addEventListener('click', closeDialog);
elements.search.addEventListener('input', (event) => {
  state.query = event.target.value;
  state.page = 1;
  render();
});
elements.presenterFilter.addEventListener('change', (event) => {
  state.presenterFilter = event.target.value;
  state.page = 1;
  render();
});
elements.sortSongs.addEventListener('change', (event) => {
  state.sortBy = event.target.value;
  state.page = 1;
  render();
});
elements.currentPresenter.addEventListener('input', (event) => {
  elements.currentPresenter.setCustomValidity('');
  state.presenter = normalizePresenter(event.target.value);
  state.page = 1;
  savePresenter(localStorage, state.presenter);
  scheduleServerSync();
  if (state.practice?.mode === 'game') {
    const song = state.songs.find((item) => item.id === state.practice.songId);
    if (!song || !isSamePresenter(song.presenter, state.presenter)) {
      state.practice = null;
    }
  }
  render();
});
elements.songLyrics.addEventListener('input', () => {
  if (Array.isArray(state.dialogMissingWordIndexes)) {
    const validIndexes = new Set(
      tokenizeLyrics(normalizeLyrics(elements.songLyrics.value))
        .map((token, index) => token.type === 'word' && token.maskable !== false ? index : -1)
        .filter((index) => index !== -1),
    );
    state.dialogMissingWordIndexes = state.dialogMissingWordIndexes.filter((index) => validIndexes.has(index));
  }
  renderLyricsPicker();
});
elements.lyricsWordList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-word-index]');
  if (!button) {
    return;
  }

  const index = Number(button.dataset.wordIndex);
  const selectedIndexes = new Set(state.dialogMissingWordIndexes ?? []);
  if (selectedIndexes.has(index)) {
    selectedIndexes.delete(index);
  } else {
    selectedIndexes.add(index);
  }
  state.dialogMissingWordIndexes = [...selectedIndexes].sort((first, second) => first - second);
  renderLyricsPicker();
});
elements.clearMissingWords.addEventListener('click', () => {
  state.dialogMissingWordIndexes = null;
  renderLyricsPicker();
});
elements.songYoutube.addEventListener('input', () => elements.songYoutube.setCustomValidity(''));
elements.startPractice.addEventListener('click', () => {
  const orderedSongs = getOrderedSongs();
  if (orderedSongs.length === 0) {
    openDialog();
    return;
  }
  startPractice(orderedSongs[0].id);
});
elements.previousPage.addEventListener('click', () => {
  if (state.page > 1) {
    state.page -= 1;
    render();
  }
});
elements.nextPage.addEventListener('click', () => {
  if (state.page < state.totalPages) {
    state.page += 1;
    render();
  }
});
elements.previousSong.addEventListener('click', () => navigatePractice(-1));
elements.nextSong.addEventListener('click', () => navigatePractice(1));
elements.startGame.addEventListener('click', () => {
  if (state.songs.length === 0) {
    openDialog();
    return;
  }

  state.gameFilter = true;
  const gameSongs = getGameSongs();
  if (gameSongs.length === 0) {
    render();
    const message = state.presenter
      ? `Aucune chanson pour ${state.presenter}.`
      : 'Indique ton nom de présentateur pour jouer.';
    elements.currentPresenter.setCustomValidity(message);
    elements.currentPresenter.reportValidity();
    elements.currentPresenter.focus();
    return;
  }
  startPractice(gameSongs[0].id, 'game');
});
elements.practiceMode.addEventListener('click', () => {
  if (state.practice) {
    startPractice(state.practice.songId, 'practice');
  }
});
elements.gameMode.addEventListener('click', () => {
  if (state.practice) {
    startPractice(state.practice.songId, 'game');
  }
});
elements.closePractice.addEventListener('click', closePracticeMode);
elements.toggleFullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (typeof elements.practice.requestFullscreen === 'function') {
      await elements.practice.requestFullscreen();
    }
  } catch {
    elements.toggleFullscreen.textContent = 'Plein écran indisponible';
  }
});
document.addEventListener('fullscreenchange', updateFullscreenButton);
elements.remask.addEventListener('click', () => {
  if (state.practice) {
    startPractice(state.practice.songId, state.practice.mode);
  }
});
elements.difficulty.addEventListener('change', () => {
  if (state.practice?.mode === 'practice') {
    startPractice(state.practice.songId, 'practice');
  }
});
elements.revealAll.addEventListener('click', () => {
  if (state.practice) {
    state.practice.tokens = revealAllWords(state.practice.tokens);
    renderPractice();
  }
});
elements.practiceLyrics.addEventListener('click', (event) => {
  const button = event.target.closest('[data-token-index]');
  if (!button || !state.practice) {
    return;
  }
  state.practice.tokens = revealWord(state.practice.tokens, Number(button.dataset.tokenIndex));
  renderPractice();
});

elements.songList.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) {
    return;
  }

  if (button.dataset.action === 'add') {
    openDialog();
    return;
  }

  const song = state.songs.find((item) => item.id === button.dataset.id);
  if (!song) {
    return;
  }

  if (button.dataset.action === 'practice' || button.dataset.action === 'game') {
    startPractice(song.id, button.dataset.action);
  }

  if (button.dataset.action === 'edit') {
    openDialog(song);
  }

  if (button.dataset.action === 'delete' && confirm(`Supprimer « ${song.title} » ?`)) {
    state.songs = deleteSong(state.songs, song.id);
    persist();
  }
});

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const rawYoutubeUrl = elements.songYoutube.value;
  const youtubeUrl = normalizeYouTubeUrl(rawYoutubeUrl);
  if (rawYoutubeUrl.trim() && (!youtubeUrl || !getYouTubeVideoId(youtubeUrl))) {
    elements.songYoutube.setCustomValidity('Ajoute un lien de vidéo YouTube valide.');
    elements.songYoutube.reportValidity();
    return;
  }
  elements.songYoutube.setCustomValidity('');

  const values = {
    title: elements.songTitle.value,
    artist: elements.songArtist.value,
    presenter: elements.songPresenter.value,
    points: elements.songPoints.value,
    lyrics: elements.songLyrics.value,
    missingWordIndexes: state.dialogMissingWordIndexes,
    youtubeUrl,
  };

  if (state.editingId) {
    state.songs = state.songs.map((song) =>
      song.id === state.editingId ? updateSong(song, values) : song,
    );
  } else {
    state.songs = [createSong(values), ...state.songs];
  }

  persist();
  closeDialog();
});

if (typeof elements.practice.requestFullscreen !== 'function') {
  elements.toggleFullscreen.hidden = true;
}
updateFullscreenButton();
render();
initializeLibrary();
