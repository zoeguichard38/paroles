import { fetchWledConfig, saveWledConfig, sendWledFeedback } from './wledApi.js';

const BLUE_DURATION_MS = 2000;
const RESULT_DURATION_MS = 3000;

const elements = {
  save: document.querySelector('#save-wled'),
  status: document.querySelector('#wled-status'),
  simulate: document.querySelector('#simulate-wled-screen'),
  test: document.querySelector('#test-wled'),
  result: document.querySelector('#wled-simulation-result'),
  preview: document.querySelector('#wled-simulation-preview'),
  devices: [1, 2].map((index) => ({
    name: document.querySelector(`#wled-name-${index}`),
    address: document.querySelector(`#wled-address-${index}`),
    effect: document.querySelector(`#wled-effect-${index}`),
    enabled: document.querySelector(`#wled-enabled-${index}`),
  })),
};

function setStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle('is-error', isError);
}

function fillForm(config) {
  elements.devices.forEach((device, index) => {
    const saved = config.devices?.[index];
    device.name.value = saved?.name ?? `WLED ${index + 1}`;
    device.address.value = saved?.address ?? '';
    device.effect.value = saved?.blueEffect ?? 'Breathe';
    device.enabled.checked = saved?.enabled === true;
  });
}

function readForm() {
  return {
    devices: elements.devices.map((device, index) => ({
      id: `wled-${index + 1}`,
      name: device.name.value,
      address: device.address.value,
      blueEffect: device.effect.value,
      enabled: device.enabled.checked,
    })),
  };
}

let animationInProgress = false;
let simulationTimers = [];

function setActionsDisabled(disabled) {
  elements.save.disabled = disabled;
  elements.simulate.disabled = disabled;
  elements.test.disabled = disabled;
  elements.result.disabled = disabled;
}

function clearSimulationTimers() {
  simulationTimers.forEach((timer) => clearTimeout(timer));
  simulationTimers = [];
}

function resetPreview() {
  elements.preview.hidden = true;
  elements.preview.classList.remove('is-blue', 'is-correct', 'is-wrong');
  elements.preview.textContent = '';
}

function finishScreenSimulation() {
  clearSimulationTimers();
  resetPreview();
  animationInProgress = false;
  setActionsDisabled(false);
  setStatus('Simulation terminée.');
}

function simulateOnScreen() {
  if (animationInProgress) {
    return;
  }
  animationInProgress = true;
  setActionsDisabled(true);
  const correct = elements.result.value === 'true';
  elements.preview.hidden = false;
  elements.preview.classList.remove('is-correct', 'is-wrong');
  elements.preview.classList.add('is-blue');
  elements.preview.textContent = 'Bleu…';
  setStatus('Simulation à l’écran : bleu pendant 2 secondes…');

  simulationTimers.push(setTimeout(() => {
    elements.preview.classList.remove('is-blue');
    elements.preview.classList.add(correct ? 'is-correct' : 'is-wrong');
    elements.preview.textContent = correct ? 'Juste : vert…' : 'Faux : rouge…';
    setStatus(`Simulation : ${correct ? 'vert (juste)' : 'rouge (faux)'} pendant 3 secondes…`);
  }, BLUE_DURATION_MS));
  simulationTimers.push(setTimeout(finishScreenSimulation, BLUE_DURATION_MS + RESULT_DURATION_MS));
}

async function testWled() {
  if (animationInProgress) {
    return;
  }
  const correct = elements.result.value === 'true';
  if (!confirm('Le test modifiera temporairement les WLED actifs : bleu 2 s, puis vert ou rouge 3 s, avant restauration. Continuer ?')) {
    return;
  }
  animationInProgress = true;
  setActionsDisabled(true);
  setStatus('Envoi de la séquence aux WLED…');
  try {
    const result = await sendWledFeedback(correct);
    setStatus(result.devices === 0
      ? 'Aucun WLED actif : aucune lumière modifiée.'
      : `Séquence envoyée à ${result.devices} WLED. État restauré.`);
  } catch (error) {
    setStatus(error.message || 'Test WLED impossible.', true);
  } finally {
    animationInProgress = false;
    setActionsDisabled(false);
  }
}

elements.save.addEventListener('click', async () => {
  if (animationInProgress) {
    return;
  }
  const config = readForm();
  const invalidDevice = config.devices.find((device) => device.enabled && !device.address.trim());
  if (invalidDevice) {
    setStatus('Renseigne l’adresse du WLED actif.', true);
    elements.devices[config.devices.indexOf(invalidDevice)].address.focus();
    return;
  }

  animationInProgress = true;
  setActionsDisabled(true);
  try {
    const saved = await saveWledConfig(config);
    fillForm(saved);
    setStatus('Configuration WLED enregistrée.');
  } catch (error) {
    setStatus(error.message || 'Enregistrement WLED impossible.', true);
  } finally {
    animationInProgress = false;
    setActionsDisabled(false);
  }
});

elements.simulate.addEventListener('click', simulateOnScreen);
elements.test.addEventListener('click', testWled);

async function loadConfig() {
  try {
    fillForm(await fetchWledConfig());
    if (!animationInProgress) {
      setStatus('');
    }
  } catch {
    if (!animationInProgress) {
      setStatus('Configuration WLED indisponible : utilise le serveur Node local.', true);
    }
  }
}

loadConfig();
