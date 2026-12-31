async function readResponse(response) {
  if (!response.ok) {
    throw new Error('Le serveur WLED a refusé la requête.');
  }
  return response.json();
}

export async function fetchWledConfig() {
  const response = await fetch('/api/wled', {
    headers: { Accept: 'application/json' },
  });
  return readResponse(response);
}

export async function saveWledConfig(config) {
  const response = await fetch('/api/wled', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  return readResponse(response);
}

export async function sendWledFeedback(correct) {
  const response = await fetch('/api/wled/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correct }),
    signal: AbortSignal.timeout(20000),
  });
  return readResponse(response);
}
