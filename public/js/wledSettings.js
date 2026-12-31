import { fetchWledConfig, saveWledConfig } from './wledApi.js';

const elements = {
  save: document.querySelector('#save-wled'),
  status: document.querySelector('#wled-status'),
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

elements.save.addEventListener('click', async () => {
  const config = readForm();
  const invalidDevice = config.devices.find((device) => device.enabled && !device.address.trim());
  if (invalidDevice) {
    setStatus('Renseigne l’adresse du WLED actif.', true);
    elements.devices[config.devices.indexOf(invalidDevice)].address.focus();
    return;
  }

  elements.save.disabled = true;
  try {
    const saved = await saveWledConfig(config);
    fillForm(saved);
    setStatus('Configuration WLED enregistrée.');
  } catch (error) {
    setStatus(error.message || 'Enregistrement WLED impossible.', true);
  } finally {
    elements.save.disabled = false;
  }
});

async function loadConfig() {
  try {
    fillForm(await fetchWledConfig());
    setStatus('');
  } catch {
    setStatus('Configuration WLED indisponible : utilise le serveur Node local.', true);
  }
}

loadConfig();
