export const DEFAULT_BLUE_EFFECT = 'Breathe';
export const BLUE_COLOR = [0, 80, 255];
export const CORRECT_COLOR = [0, 180, 80];
export const WRONG_COLOR = [255, 60, 60];
export const BLUE_DURATION_MS = 2000;
export const RESULT_DURATION_MS = 3000;

const defaultSleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

function normalizeText(value, fallback) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ');
  return (text || fallback).slice(0, 60);
}

export function normalizeWledAddress(value, allowEmpty = false) {
  const address = String(value ?? '').trim();
  if (!address && allowEmpty) {
    return '';
  }
  const label = '[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?';
  const pattern = new RegExp(`^${label}(?:\\.${label})*(?::(\\d{1,5}))?$`);
  const match = address.match(pattern);
  const port = match?.[1];
  if (!match || address.length > 253 || (port && (Number(port) < 1 || Number(port) > 65535))) {
    throw new Error('Adresse WLED invalide.');
  }
  return address;
}

export function normalizeWledConfig(data) {
  const rawDevices = Array.isArray(data) ? data : data?.devices;
  if (!Array.isArray(rawDevices) || rawDevices.length !== 2) {
    throw new Error('Deux WLED sont requis.');
  }

  const devices = rawDevices.map((device, index) => {
    const enabled = device?.enabled === true;
    return {
      id: `wled-${index + 1}`,
      name: normalizeText(device?.name, `WLED ${index + 1}`),
      address: normalizeWledAddress(device?.address, !enabled),
      enabled,
      blueEffect: normalizeText(device?.blueEffect, DEFAULT_BLUE_EFFECT),
    };
  });
  const activeAddresses = devices.filter((device) => device.enabled).map((device) => device.address);
  if (new Set(activeAddresses).size !== activeAddresses.length) {
    throw new Error('Les WLED actifs doivent avoir des adresses différentes.');
  }
  return { devices };
}

async function requestWled(device, path, { method = 'GET', body, fetchImpl, requestTimeoutMs }) {
  const headers = { Accept: 'application/json' };
  if (device.username || device.password) {
    if (!device.username || !device.password) {
      throw new Error(`${device.name}: authentification WLED incomplète.`);
    }
    headers.Authorization = `Basic ${Buffer.from(`${device.username}:${device.password}`).toString('base64')}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetchImpl(`http://${device.address}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`${device.name}: HTTP ${response.status}.`);
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${device.name}: réponse JSON invalide.`);
  }
}

async function prepareDevice(device, { fetchImpl, requestTimeoutMs }) {
  const [stateResponse, effectsResponse, palettesResponse] = await Promise.all([
    requestWled(device, '/json/state', { fetchImpl, requestTimeoutMs }),
    requestWled(device, '/json/eff', { fetchImpl, requestTimeoutMs }),
    requestWled(device, '/json/pal', { fetchImpl, requestTimeoutMs }).catch(() => []),
  ]);
  const state = stateResponse?.state ?? stateResponse;
  if (!state || typeof state !== 'object') {
    throw new Error(`${device.name}: état WLED invalide.`);
  }
  const effects = Array.isArray(effectsResponse) ? effectsResponse : effectsResponse?.effects;
  if (!Array.isArray(effects)) {
    throw new Error(`${device.name}: liste des effets invalide.`);
  }
  const effectName = device.blueEffect || DEFAULT_BLUE_EFFECT;
  const effectId = effects.findIndex((effect) =>
    String(effect?.name ?? effect).trim().toLocaleLowerCase('fr') === effectName.toLocaleLowerCase('fr'),
  );
  if (effectId === -1) {
    throw new Error(`${device.name}: effet « ${effectName} » introuvable.`);
  }
  const palettes = Array.isArray(palettesResponse) ? palettesResponse : palettesResponse?.palettes ?? [];
  const setColorsId = palettes.findIndex((palette) =>
    String(palette?.name ?? palette).trim().toLocaleLowerCase('fr') === 'set colors',
  );

  return {
    device,
    state,
    effectId,
    paletteId: setColorsId === -1 ? 4 : setColorsId,
  };
}

function makeSegments(context, color, effectId, animate) {
  const previousSegments = Array.isArray(context.state.seg) && context.state.seg.length > 0
    ? context.state.seg
    : [{ id: 0 }];
  return previousSegments.map((segment, index) => ({
    id: segment.id ?? index,
    on: true,
    col: [color],
    fx: effectId,
    pal: context.paletteId,
    ...(animate ? { sx: 127, ix: 127 } : {}),
  }));
}

function makeFeedbackBody(context, color, effectId, animate) {
  return {
    on: true,
    bri: Number.isFinite(context.state.bri) && context.state.bri > 0 ? context.state.bri : 128,
    transition: 0,
    seg: makeSegments(context, color, effectId, animate),
  };
}

function makeRestoreBody(context) {
  const state = context.state;
  const segments = Array.isArray(state.seg) && state.seg.length > 0
    ? state.seg
    : [{ id: 0, on: false, col: [[0, 0, 0]], fx: 0 }];
  return {
    on: state.on !== false,
    bri: Number.isFinite(state.bri) ? state.bri : 128,
    transition: 0,
    seg: segments.map((segment, index) => ({
      id: segment.id ?? index,
      ...(segment.on !== undefined ? { on: segment.on } : {}),
      col: segment.col,
      fx: segment.fx,
      sx: segment.sx,
      ix: segment.ix,
      pal: segment.pal,
    })),
  };
}

export async function runWledFeedback(devices, {
  correct,
  fetchImpl = fetch,
  sleep = defaultSleep,
  requestTimeoutMs = 2000,
} = {}) {
  if (!Array.isArray(devices) || devices.length === 0) {
    return { ok: true, devices: 0 };
  }

  const contexts = await Promise.all(
    devices.map((device) => prepareDevice(device, { fetchImpl, requestTimeoutMs })),
  );
  const resultColor = correct === true ? CORRECT_COLOR : WRONG_COLOR;
  let sequenceError = null;

  try {
    const blueResults = await Promise.allSettled(contexts.map((context) => requestWled(
      context.device,
      '/json/state',
      {
        method: 'POST',
        body: makeFeedbackBody(context, BLUE_COLOR, context.effectId, true),
        fetchImpl,
        requestTimeoutMs,
      },
    )));
    const blueError = blueResults.find((result) => result.status === 'rejected')?.reason;
    if (blueError) {
      sequenceError = blueError;
    } else {
      await sleep(BLUE_DURATION_MS);
      const resultResults = await Promise.allSettled(contexts.map((context) => requestWled(
        context.device,
        '/json/state',
        {
          method: 'POST',
          body: makeFeedbackBody(context, resultColor, 0, false),
          fetchImpl,
          requestTimeoutMs,
        },
      )));
      const resultError = resultResults.find((result) => result.status === 'rejected')?.reason;
      if (resultError) {
        sequenceError = resultError;
      } else {
        await sleep(RESULT_DURATION_MS);
      }
    }
  } catch (error) {
    sequenceError = error;
  }

  const restorations = await Promise.allSettled(contexts.map((context) => requestWled(
    context.device,
    '/json/state',
    {
      method: 'POST',
      body: makeRestoreBody(context),
      fetchImpl,
      requestTimeoutMs,
    },
  )));
  const restorationError = restorations.find((result) => result.status === 'rejected')?.reason;
  if (sequenceError || restorationError) {
    throw sequenceError ?? restorationError;
  }
  return { ok: true, devices: devices.length };
}
