import {
  createSong,
  deleteSong,
  loadSongs,
  saveSongs,
  searchSongs,
  updateSong,
} from './store.js';
import {
  createPractice,
  getPracticeProgress,
  revealAllWords,
  revealWord,
} from './practice.js';
import { getYouTubeEmbedUrl, getYouTubeVideoId, normalizeYouTubeUrl } from './youtube.js';

const state = {
  songs: loadSongs(localStorage),
  query: '',
  editingId: null,
  practice: null,
};

const elements = {
  addSong: document.querySelector('#add-song'),
  cancelDialog: document.querySelector('#cancel-dialog'),
  closeDialog: document.querySelector('#close-dialog'),
  dialog: document.querySelector('#song-dialog'),
  dialogTitle: document.querySelector('#dialog-title'),
  difficulty: document.querySelector('#difficulty'),
  form: document.querySelector('#song-form'),
  practice: document.querySelector('#practice'),
  practiceArtist: document.querySelector('#practice-artist'),
  practiceLyrics: document.querySelector('#practice-lyrics'),
  practiceMessage: document.querySelector('#practice-message'),
  practiceProgress: document.querySelector('#practice-progress'),
  practiceTitle: document.querySelector('#practice-title'),
  practiceVideo: document.querySelector('#practice-video'),
  remask: document.querySelector('#remask'),
  revealAll: document.querySelector('#reveal-all'),
  closePractice: document.querySelector('#close-practice'),
  search: document.querySelector('#search'),
  startPractice: document.querySelector('#start-practice'),
  songArtist: document.querySelector('#song-artist'),
  songList: document.querySelector('#song-list'),
  songLyrics: document.querySelector('#song-lyrics'),
  songTitle: document.querySelector('#song-title'),
  songYoutube: document.querySelector('#song-youtube'),
};

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character]);
}

function songCard(song) {
  const artist = song.artist ? `<p class="song-artist">${escapeHtml(song.artist)}</p>` : '';
  const songId = escapeHtml(song.id);
  const songTitle = escapeHtml(song.title);
  const youtubeUrl = normalizeYouTubeUrl(song.youtubeUrl);
  const youtubeLink = youtubeUrl
    ? `<a class="song-youtube" href="${escapeHtml(youtubeUrl)}" target="_blank" rel="noopener noreferrer">Écouter sur YouTube</a>`
    : '';
  return `
    <article class="song-card">
      <div>
        <h3>${songTitle}</h3>
        ${artist}
        ${youtubeLink}
        <p class="song-preview">${escapeHtml(song.lyrics)}</p>
      </div>
      <div class="song-actions">
        <button class="button button-secondary" type="button" data-action="practice" data-id="${songId}">S’entraîner</button>
        <button class="icon-button" type="button" data-action="edit" data-id="${songId}" aria-label="Modifier ${songTitle}">✎</button>
        <button class="icon-button" type="button" data-action="delete" data-id="${songId}" aria-label="Supprimer ${songTitle}">×</button>
      </div>
    </article>
  `;
}

function clearPracticeVideo() {
  elements.practiceVideo.hidden = true;
  elements.practiceVideo.innerHTML = '';
  delete elements.practiceVideo.dataset.embedUrl;
}

function renderPractice() {
  if (!state.practice) {
    elements.practice.hidden = true;
    clearPracticeVideo();
    return;
  }

  const song = state.songs.find((item) => item.id === state.practice.songId);
  if (!song) {
    state.practice = null;
    elements.practice.hidden = true;
    clearPracticeVideo();
    return;
  }

  const progress = getPracticeProgress(state.practice.tokens);
  const embedUrl = getYouTubeEmbedUrl(song.youtubeUrl);
  elements.practice.hidden = false;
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
  elements.practiceLyrics.innerHTML = state.practice.tokens.map((token, index) => {
    if (token.type === 'text') {
      return escapeHtml(token.value);
    }
    if (token.hidden && !token.revealed) {
      const blanks = '_'.repeat(Math.max(3, token.value.length));
      return `<button class="lyric-blank" type="button" data-token-index="${index}" aria-label="Révéler le mot masqué">${blanks}</button>`;
    }
    return `<span class="${token.hidden ? 'revealed-word' : ''}">${escapeHtml(token.value)}</span>`;
  }).join('');
  elements.practiceProgress.textContent = progress.total === 0
    ? ''
    : `${progress.revealed} / ${progress.total} mots révélés`;
  elements.practiceMessage.textContent = progress.total === 0
    ? 'Cette chanson ne contient pas de mots à masquer.'
    : progress.remaining === 0
      ? 'Bravo, toutes les paroles sont révélées !'
      : 'Clique sur un mot masqué pour le révéler.';
  elements.revealAll.disabled = progress.remaining === 0;
}

function render() {
  renderPractice();
  const songs = searchSongs(state.songs, state.query);
  if (songs.length === 0) {
    const message = state.query
      ? 'Aucune chanson ne correspond à ta recherche.'
      : 'Ta bibliothèque est vide pour le moment.';
    elements.songList.innerHTML = `
      <div class="empty-state">
        <h3>${state.query ? 'Aucun résultat' : 'Commence ta collection'}</h3>
        <p>${message}</p>
        ${state.query ? '' : '<button class="button button-primary" type="button" data-action="add">Ajouter ma première chanson</button>'}
      </div>
    `;
    return;
  }

  elements.songList.innerHTML = songs.map(songCard).join('');
}

function persist() {
  state.practice = null;
  saveSongs(localStorage, state.songs);
  render();
}

function openDialog(song = null) {
  state.editingId = song?.id ?? null;
  elements.dialogTitle.textContent = song ? 'Modifier la chanson' : 'Ajouter une chanson';
  elements.form.reset();
  elements.songTitle.value = song?.title ?? '';
  elements.songArtist.value = song?.artist ?? '';
  elements.songLyrics.value = song?.lyrics ?? '';
  elements.songYoutube.value = song?.youtubeUrl ?? '';
  elements.songYoutube.setCustomValidity('');
  elements.dialog.showModal();
  elements.songTitle.focus();
}

function closeDialog() {
  elements.dialog.close();
  state.editingId = null;
}

function startPractice(songId) {
  const song = state.songs.find((item) => item.id === songId);
  if (!song) {
    return;
  }

  state.practice = {
    songId,
    tokens: createPractice(song.lyrics, Number(elements.difficulty.value)),
  };
  renderPractice();
  elements.practice.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

elements.addSong.addEventListener('click', () => openDialog());
elements.closeDialog.addEventListener('click', closeDialog);
elements.cancelDialog.addEventListener('click', closeDialog);
elements.search.addEventListener('input', (event) => {
  state.query = event.target.value;
  render();
});
elements.songYoutube.addEventListener('input', () => elements.songYoutube.setCustomValidity(''));
elements.startPractice.addEventListener('click', () => {
  if (state.songs.length === 0) {
    openDialog();
    return;
  }
  startPractice(state.songs[0].id);
});
elements.closePractice.addEventListener('click', () => {
  state.practice = null;
  renderPractice();
});
elements.remask.addEventListener('click', () => {
  if (state.practice) {
    startPractice(state.practice.songId);
  }
});
elements.difficulty.addEventListener('change', () => {
  if (state.practice) {
    startPractice(state.practice.songId);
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

  if (button.dataset.action === 'practice') {
    startPractice(song.id);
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
    lyrics: elements.songLyrics.value,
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

render();
