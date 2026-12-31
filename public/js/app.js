import {
  createSong,
  deleteSong,
  loadSongs,
  saveSongs,
  searchSongs,
  updateSong,
} from './store.js';

const state = {
  songs: loadSongs(localStorage),
  query: '',
  editingId: null,
};

const elements = {
  addSong: document.querySelector('#add-song'),
  cancelDialog: document.querySelector('#cancel-dialog'),
  closeDialog: document.querySelector('#close-dialog'),
  dialog: document.querySelector('#song-dialog'),
  dialogTitle: document.querySelector('#dialog-title'),
  form: document.querySelector('#song-form'),
  search: document.querySelector('#search'),
  songArtist: document.querySelector('#song-artist'),
  songList: document.querySelector('#song-list'),
  songLyrics: document.querySelector('#song-lyrics'),
  songTitle: document.querySelector('#song-title'),
};

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character]);
}

function songCard(song) {
  const artist = song.artist ? `<p class="song-artist">${escapeHtml(song.artist)}</p>` : '';
  return `
    <article class="song-card">
      <div>
        <h3>${escapeHtml(song.title)}</h3>
        ${artist}
        <p class="song-preview">${escapeHtml(song.lyrics)}</p>
      </div>
      <div class="song-actions">
        <button class="icon-button" type="button" data-action="edit" data-id="${song.id}" aria-label="Modifier ${escapeHtml(song.title)}">✎</button>
        <button class="icon-button" type="button" data-action="delete" data-id="${song.id}" aria-label="Supprimer ${escapeHtml(song.title)}">×</button>
      </div>
    </article>
  `;
}

function render() {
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
  elements.dialog.showModal();
  elements.songTitle.focus();
}

function closeDialog() {
  elements.dialog.close();
  state.editingId = null;
}

elements.addSong.addEventListener('click', () => openDialog());
elements.closeDialog.addEventListener('click', closeDialog);
elements.cancelDialog.addEventListener('click', closeDialog);
elements.search.addEventListener('input', (event) => {
  state.query = event.target.value;
  render();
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
  const values = {
    title: elements.songTitle.value,
    artist: elements.songArtist.value,
    lyrics: elements.songLyrics.value,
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
