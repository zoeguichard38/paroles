import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { LIBRARY_FORMAT_VERSION, parseLibraryImport } from './public/js/library.js';

function normalizeLibrary(data) {
  const imported = parseLibraryImport(data);
  return {
    version: LIBRARY_FORMAT_VERSION,
    songs: imported.songs,
    presenter: imported.presenter,
  };
}

export async function readLibrary(filePath) {
  try {
    const content = await readFile(filePath, 'utf8');
    return normalizeLibrary(JSON.parse(content));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {
        version: LIBRARY_FORMAT_VERSION,
        songs: [],
        presenter: '',
      };
    }
    throw error;
  }
}

export async function writeLibrary(filePath, data) {
  const library = normalizeLibrary(data);
  const directory = dirname(filePath);
  const temporaryPath = join(directory, `${randomUUID()}.tmp`);
  await mkdir(directory, { recursive: true });

  try {
    await writeFile(temporaryPath, `${JSON.stringify(library, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }

  return library;
}
