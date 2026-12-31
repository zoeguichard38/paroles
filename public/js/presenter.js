export const PRESENTER_STORAGE_KEY = 'paroles.presenter.v1';

export function normalizePresenter(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function isSamePresenter(firstPresenter, secondPresenter) {
  const first = normalizePresenter(firstPresenter).toLocaleLowerCase();
  const second = normalizePresenter(secondPresenter).toLocaleLowerCase();
  return first !== '' && first === second;
}

export function filterSongsByPresenter(songs, presenter) {
  if (!normalizePresenter(presenter)) {
    return [];
  }
  return songs.filter((song) => isSamePresenter(song.presenter, presenter));
}

export function loadPresenter(storage) {
  try {
    return normalizePresenter(storage.getItem(PRESENTER_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function savePresenter(storage, presenter) {
  storage.setItem(PRESENTER_STORAGE_KEY, normalizePresenter(presenter));
}
