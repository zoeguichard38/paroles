const youtubeHosts = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
]);

export function normalizeYouTubeUrl(value) {
  const trimmedValue = String(value ?? '').trim();
  if (!trimmedValue) {
    return '';
  }

  try {
    const url = new URL(trimmedValue);
    if (!['http:', 'https:'].includes(url.protocol) || !youtubeHosts.has(url.hostname.toLowerCase())) {
      return '';
    }
    url.protocol = 'https:';
    return url.toString();
  } catch {
    return '';
  }
}

export function getYouTubeVideoId(value) {
  const normalizedUrl = normalizeYouTubeUrl(value);
  if (!normalizedUrl) {
    return '';
  }

  const url = new URL(normalizedUrl);
  const hostname = url.hostname.toLowerCase();
  const pathParts = url.pathname.split('/').filter(Boolean);
  let videoId = '';

  if (hostname === 'youtu.be' || hostname === 'www.youtu.be') {
    videoId = pathParts[0] ?? '';
  } else if (pathParts[0] === 'watch') {
    videoId = url.searchParams.get('v') ?? '';
  } else if (['embed', 'shorts', 'live'].includes(pathParts[0])) {
    videoId = pathParts[1] ?? '';
  }

  return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : '';
}

export function getYouTubeEmbedUrl(value) {
  const videoId = getYouTubeVideoId(value);
  return videoId ? `https://www.youtube.com/embed/${videoId}` : '';
}
