import { LIBRARY_FORMAT_VERSION, parseLibraryImport } from './library.js';

const endpoint = '/api/library';

async function readResponse(response) {
  if (!response.ok) {
    throw new Error('La base locale est indisponible.');
  }
  return parseLibraryImport(await response.json());
}

export async function fetchRemoteLibrary() {
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
  });
  return readResponse(response);
}

export async function pushRemoteLibrary(songs, presenter) {
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      version: LIBRARY_FORMAT_VERSION,
      songs,
      presenter,
    }),
  });
  return readResponse(response);
}
