import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DEFAULT_BLUE_EFFECT, normalizeWledConfig } from './wledClient.js';

export function defaultWledConfig() {
  return {
    devices: [1, 2].map((index) => ({
      id: `wled-${index}`,
      name: `WLED ${index}`,
      address: '',
      enabled: false,
      blueEffect: DEFAULT_BLUE_EFFECT,
    })),
  };
}

export async function readWledConfig(filePath) {
  try {
    const content = await readFile(filePath, 'utf8');
    return normalizeWledConfig(JSON.parse(content));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return defaultWledConfig();
    }
    throw error;
  }
}

export async function writeWledConfig(filePath, data) {
  const config = normalizeWledConfig(data);
  const directory = dirname(filePath);
  const temporaryPath = join(directory, `${randomUUID()}.tmp`);
  await mkdir(directory, { recursive: true });

  try {
    await writeFile(temporaryPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
  return config;
}
