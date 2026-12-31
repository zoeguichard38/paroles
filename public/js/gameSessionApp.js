import {
  filterSongsByPresenter,
  isSamePresenter,
  loadPresenter,
  normalizePresenter,
  savePresenter,
} from './presenter.js';
import {
  countWordLetters,
  createGame,
  getPracticeProgress,
  revealWord,
} from './practice.js';
import { loadSongs, normalizePoints } from './store.js';
import { sortSongs } from './sort.js';
import { getYouTubeEmbedUrl } from './youtube.js';
import {
  areAllAnswersCorrect,
  getAnswerResults,
  getLiveAnswerResults,
  getLiveAnswerSummary,
  getTypedProgress,
} from './gameAnswers.js';
import { fetchWledConfig, sendWledFeedback } from './wledApi.js';
import {
  applyValidation,
  createParticipant,
  getLeaderboard,
  getNextParticipant,
  isGameFinished,
} from './gameSession.js';

const section = document.querySelector('#game-session');
const elements = {
  addParticipant: document.querySelector('#add-participant'),
  backToSong: document.querySelector('#game-back-to-song'),
  close: document.querySelector('#game-close'),
  finished: document.querySelector('#game-session-finished'),
  gamePresenter: document.querySelector('#game-presenter'),
  inputMode: document.querySelector('#game-input-mode'),
  leaderboard: document.querySelector('#game-leaderboard'),
  leaderboardList: document.querySelector('#game-leaderboard-list'),
  lyrics: document.querySelector('#game-session-lyrics'),
  message: document.querySelector('#game-session-message'),
  nextPlayer: document.querySelector('#game-next-player'),
  participantList: document.querySelector('#participant-list'),
  participantName: document.querySelector('#participant-name'),
  participantStatus: document.querySelector('#participant-status'),
  points: document.querySelector('#game-turn-points'),
  progress: document.querySelector('#game-session-progress'),
  setup: document.querySelector('#game-session-setup'),
  songList: document.querySelector('#game-song-list'),
  subtitle: document.querySelector('#game-session-subtitle'),
  title: document.querySelector('#game-session-title'),
  turnPreview: document.querySelector('#game-turn-preview'),
  undoValidation: document.querySelector('#game-undo-validation'),
  validateCorrect: document.querySelector('#game-validate-correct'),
  validateSong: document.querySelector('#validate-song'),
  validateWrong: document.querySelector('#game-validate-wrong'),
  video: document.querySelector('#game-session-video'),
  footer: document.querySelector('#game-session-footer'),
  actions: document.querySelector('#game-session-actions'),
  toggleFullscreen: document.querySelector('#game-toggle-fullscreen'),
  newGame: document.querySelector('#game-new-game'),
};

const session = {
  active: false,
  stage: 'choose',
  participants: [],
  currentParticipantId: null,
  songId: null,
  points: 10,
  tokens: [],
  inputMode: 'click',
  answers: {},
  validationErrors: new Set(),
  feedback: '',
  validating: false,
  visualValidation: false,
  validationResult: null,
  history: [],
  lastAward: null,
};

let songs = [];
let presenter = '';
let statusMessage = '';
let validationRequest = 0;
let wledEnabled = false;
let wledConfigLoaded = false;
let wledConfigPromise = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character]);
}

function getGameSongs() {
  return sortSongs(filterSongsByPresenter(songs, presenter), 'title');
}

function getCurrentSong() {
  return songs.find((song) => song.id === session.songId) ?? null;
}

function getCurrentParticipant() {
  return session.participants.find((participant) => participant.id === session.currentParticipantId) ?? null;
}

function isTypingMode() {
  return session.inputMode === 'type';
}

function getCurrentProgress() {
  return isTypingMode()
    ? getTypedProgress(session.tokens, session.answers)
    : getPracticeProgress(session.tokens);
}

function resetAnswers() {
  validationRequest += 1;
  session.answers = {};
  session.validationErrors = new Set();
  session.feedback = '';
  session.validating = false;
  session.visualValidation = false;
  session.validationResult = null;
}

function refreshWledConfig() {
  if (!wledConfigPromise) {
    wledConfigPromise = fetchWledConfig()
      .then((config) => {
        wledEnabled = config.devices?.some((device) => device.enabled === true) ?? false;
        wledConfigLoaded = true;
      })
      .catch(() => {
        wledEnabled = false;
        wledConfigLoaded = false;
      })
      .finally(() => {
        wledConfigPromise = null;
      });
  }
  return wledConfigPromise;
}

function updateProgress() {
  const progress = getCurrentProgress();
  const label = isTypingMode() ? 'réponses remplies' : 'mots révélés';
  elements.progress.textContent = progress.total === 0
    ? ''
    : `${progress.revealed} / ${progress.total} ${label} · ${session.points} points`;
  return progress;
}

function getLivePreviewMessage(progress) {
  const summary = getLiveAnswerSummary(session.tokens, session.answers);
  if (summary.filled === 0) {
    return '';
  }
  if (summary.incorrect === 0 && progress.remaining === 0) {
    return 'Aperçu présentateur : toutes les réponses sont correctes.';
  }
  const parts = [];
  if (summary.correct > 0) {
    parts.push(`${summary.correct} réponse${summary.correct > 1 ? 's' : ''} correcte${summary.correct > 1 ? 's' : ''}`);
  }
  if (summary.incorrect > 0) {
    parts.push(`${summary.incorrect} réponse${summary.incorrect > 1 ? 's' : ''} incorrecte${summary.incorrect > 1 ? 's' : ''}`);
  }
  const message = `Aperçu présentateur : ${parts.join(' · ')}.`;
  return summary.incorrect > 0 ? `${message} Corrige les champs rouges.` : message;
}

function getLyricsMessage(progress) {
  if (session.validating) {
    return wledEnabled ? 'Validation des lumières en cours…' : 'Validation en cours…';
  }
  if (session.feedback) {
    return session.feedback;
  }
  if (session.stage === 'result') {
    const message = session.lastAward > 0
      ? `${getCurrentParticipant()?.name ?? 'Le joueur'} gagne ${session.lastAward} points.`
      : 'Validation enregistrée sans point.';
    return `${message} Réponses affichées.`;
  }
  if (isTypingMode()) {
    const livePreview = getLivePreviewMessage(progress);
    if (livePreview) {
      return livePreview;
    }
    return progress.remaining === 0
      ? 'Vérifie les réponses puis valide-les.'
      : 'Écris les mots manquants.';
  }
  return progress.remaining === 0
    ? 'Le présentateur peut valider les paroles.'
    : 'Les joueurs révèlent les mots masqués.';
}

function setStatus(message, isError = false) {
  statusMessage = message;
  elements.participantStatus.textContent = message;
  elements.participantStatus.classList.toggle('is-error', isError);
}

function clearVideo() {
  elements.video.hidden = true;
  elements.video.innerHTML = '';
  delete elements.video.dataset.embedUrl;
}

function reloadSongs() {
  songs = loadSongs(localStorage);
  const gameSongs = getGameSongs();
  if (!gameSongs.some((song) => song.id === session.songId)) {
    const firstSong = gameSongs[0];
    session.songId = firstSong?.id ?? null;
    session.points = normalizePoints(firstSong?.points ?? 10);
    session.tokens = [];
  }
}

function renderLeaderboard() {
  const leaderboard = getLeaderboard(session.participants);
  elements.leaderboard.hidden = leaderboard.length === 0;
  elements.leaderboardList.innerHTML = leaderboard.map((participant, index) => `
    <li>
      <span>${index + 1}. ${escapeHtml(participant.name)}</span>
      <strong>${participant.score} pts</strong>
      <small>${participant.turns}/2 chansons</small>
    </li>
  `).join('');
}

function renderParticipants() {
  const isInitialSetup = session.participants.every((participant) => participant.turns === 0);
  elements.participantList.innerHTML = session.participants.map((participant) => {
    const isCurrent = participant.id === session.currentParticipantId;
    const canChoose = session.stage === 'choose' && isInitialSetup && participant.turns < 2;
    return `
      <li class="${isCurrent ? 'is-current' : ''}">
        <span>${escapeHtml(participant.name)}</span>
        <small>${participant.score} pts · ${participant.turns}/2</small>
        ${canChoose ? `<button class="text-button" type="button" data-participant-id="${escapeHtml(participant.id)}">${isCurrent ? 'En cours' : 'Choisir'}</button>` : ''}
      </li>
    `;
  }).join('');
}

function renderSongList() {
  const gameSongs = getGameSongs();
  if (gameSongs.length === 0) {
    elements.songList.innerHTML = '<p class="game-session-help">Aucune chanson pour ce présentateur.</p>';
    elements.validateSong.disabled = true;
    return;
  }

  if (!gameSongs.some((song) => song.id === session.songId)) {
    session.songId = gameSongs[0].id;
    session.points = normalizePoints(gameSongs[0].points);
  }

  elements.songList.innerHTML = gameSongs.map((song) => `
    <button class="game-song-option${song.id === session.songId ? ' is-selected' : ''}" type="button" data-song-id="${escapeHtml(song.id)}" aria-pressed="${song.id === session.songId}">
      <span>
        <strong>${escapeHtml(song.title)}</strong>
        <small>${escapeHtml(song.artist || 'Artiste inconnu')}</small>
      </span>
      <span>${normalizePoints(song.points)} pts</span>
    </button>
  `).join('');
  elements.validateSong.disabled = !getCurrentParticipant();
}

function renderSetup() {
  const isChoose = session.stage === 'choose';
  elements.setup.hidden = !isChoose;
  elements.finished.hidden = session.stage !== 'finished';
  elements.actions.hidden = session.stage !== 'playing' && session.stage !== 'result';
  elements.footer.hidden = isChoose || session.stage === 'finished';
  elements.lyrics.hidden = isChoose || session.stage === 'finished';
  elements.video.hidden = isChoose || session.stage === 'finished' || !elements.video.dataset.embedUrl;
  elements.points.value = String(session.points);
  elements.inputMode.value = session.inputMode;
  const song = getCurrentSong();
  if (isChoose && song) {
    const previewTokens = createGame(song.lyrics, session.points, () => 0, song.missingWordIndexes);
    const missingCount = getPracticeProgress(previewTokens).total;
    const label = missingCount === 1 ? 'mot masqué' : 'mots masqués';
    elements.turnPreview.textContent = Array.isArray(song.missingWordIndexes)
      ? `${missingCount} ${label} défini${missingCount > 1 ? 's' : ''} dans l’édition`
      : `${missingCount} ${label} pour ${session.points} points`;
  } else {
    elements.turnPreview.textContent = '';
  }

  if (document.activeElement !== elements.gamePresenter) {
    elements.gamePresenter.value = presenter;
  }

  const currentParticipant = getCurrentParticipant();
  if (!statusMessage) {
    if (!presenter) {
      setStatus('Indique le présentateur pour afficher ses chansons.');
    } else if (getGameSongs().length === 0) {
      setStatus('Aucune chanson disponible pour ce présentateur.');
    } else if (session.participants.length === 0) {
      setStatus('Ajoute au moins un participant.');
    } else if (!currentParticipant) {
      setStatus('Choisis le participant qui commence.');
    } else {
      const remaining = 2 - currentParticipant.turns;
      setStatus(`${currentParticipant.name} · ${remaining} chanson${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''}.`);
    }
  }
  elements.participantStatus.textContent = statusMessage;
}

function renderLyrics() {
  const song = getCurrentSong();
  if (!song || (session.stage !== 'playing' && session.stage !== 'result')) {
    clearVideo();
    elements.lyrics.innerHTML = '';
    return;
  }

  const embedUrl = getYouTubeEmbedUrl(song.youtubeUrl);
  if (embedUrl) {
    if (elements.video.dataset.embedUrl !== embedUrl) {
      elements.video.dataset.embedUrl = embedUrl;
      elements.video.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" title="YouTube — ${escapeHtml(song.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    }
    elements.video.hidden = false;
  } else {
    clearVideo();
  }

  const scrollTop = elements.lyrics.scrollTop;
  const liveResults = new Map(
    isTypingMode() && session.stage === 'playing' && !session.validating
      ? getLiveAnswerResults(session.tokens, session.answers).map((result) => [result.index, result])
      : [],
  );
  elements.lyrics.innerHTML = session.tokens.map((token, index) => {
    if (token.type === 'text') {
      return escapeHtml(token.value);
    }
    if (token.hidden && !token.revealed && token.maskable !== false && session.stage !== 'result') {
      if (isTypingMode()) {
        const answer = session.answers[index] ?? '';
        const hasError = session.validationErrors.has(index);
        const liveResult = liveResults.get(index);
        const liveState = liveResult ? (liveResult.correct ? 'correct' : 'incorrect') : '';
        const disabled = session.stage === 'result' || session.validating ? ' disabled' : '';
        return `<input class="lyric-answer${hasError ? ' is-incorrect' : ''}" type="text" data-answer-index="${index}" data-live-state="${liveState}" value="${escapeHtml(answer)}" aria-label="Mot manquant" aria-invalid="${hasError || liveResult?.correct === false}" autocomplete="off" size="${Math.max(4, countWordLetters(token.value))}"${disabled} />`;
      }
      const blanks = '-'.repeat(countWordLetters(token.value));
      return `<button class="lyric-blank" type="button" data-token-index="${index}" aria-label="Révéler le mot masqué">${blanks}</button>`;
    }
    return `<span class="${token.hidden && token.maskable !== false ? 'revealed-word' : ''}">${escapeHtml(token.value)}</span>`;
  }).join('');
  elements.lyrics.scrollTop = scrollTop;

  const progress = updateProgress();
  elements.message.textContent = getLyricsMessage(progress);
}

function renderActions() {
  const isPlaying = session.stage === 'playing';
  const isResult = session.stage === 'result';
  const progress = getCurrentProgress();
  elements.backToSong.hidden = !isPlaying;
  elements.validateCorrect.hidden = !isPlaying;
  elements.validateWrong.hidden = !isPlaying;
  elements.nextPlayer.hidden = !isResult;
  elements.undoValidation.hidden = !isResult || session.history.length === 0;
  elements.backToSong.disabled = session.validating;
  elements.nextPlayer.disabled = session.validating;
  elements.undoValidation.disabled = session.validating;
  elements.validateCorrect.textContent = `Valider +${session.points} points`;
  elements.validateCorrect.disabled = session.validating || progress.remaining !== 0;
  elements.validateWrong.textContent = isTypingMode() ? 'Valider 0 point' : 'Mots incorrects';
  elements.validateWrong.disabled = session.validating || (isTypingMode() ? false : progress.remaining !== 0);
}

function render() {
  section.hidden = !session.active;
  document.body.classList.toggle('mode-active', session.active);
  const showValidation = session.active && session.validating && session.visualValidation;
  section.classList.toggle('is-validating', showValidation);
  section.classList.toggle('validation-correct', showValidation && session.validationResult === true);
  section.classList.toggle('validation-wrong', showValidation && session.validationResult === false);
  if (!session.active) {
    clearVideo();
    return;
  }

  const song = getCurrentSong();
  const currentParticipant = getCurrentParticipant();
  if (session.stage === 'finished') {
    elements.title.textContent = 'Partie terminée';
    elements.subtitle.textContent = 'Classement final';
  } else if (song) {
    elements.title.textContent = song.title;
    elements.subtitle.textContent = [
      currentParticipant?.name ? `Tour de ${currentParticipant.name}` : 'Choisis un participant',
      song.artist ? `— ${song.artist}` : '',
    ].filter(Boolean).join(' ');
  } else {
    elements.title.textContent = 'Nouvelle partie';
    elements.subtitle.textContent = '';
  }

  renderLeaderboard();
  renderParticipants();
  renderSongList();
  renderSetup();
  renderLyrics();
  renderActions();
}

function openGameSession(event) {
  songs = loadSongs(localStorage);
  presenter = loadPresenter(localStorage);
  window.dispatchEvent(new CustomEvent('paroles:presenter-changed', { detail: { presenter } }));
  const gameSongs = getGameSongs();
  const requestedSong = gameSongs.find((song) => song.id === event.detail?.songId);
  const firstSong = requestedSong ?? gameSongs[0];
  session.active = true;
  session.stage = 'choose';
  session.participants = [];
  session.currentParticipantId = null;
  session.songId = firstSong?.id ?? null;
  session.points = normalizePoints(firstSong?.points ?? 10);
  session.tokens = [];
  session.inputMode = 'click';
  resetAnswers();
  session.history = [];
  session.lastAward = null;
  statusMessage = '';
  elements.gamePresenter.value = presenter;
  refreshWledConfig();
  render();
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeGameSession() {
  session.active = false;
  session.tokens = [];
  resetAnswers();
  if (document.fullscreenElement === section) {
    document.exitFullscreen().catch(() => {});
  }
  render();
}

function addParticipant() {
  const name = normalizePresenter(elements.participantName.value);
  if (!name) {
    setStatus('Entre le nom d’un participant.', true);
    elements.participantName.focus();
    return;
  }
  if (session.participants.some((participant) => isSamePresenter(participant.name, name))) {
    setStatus('Ce participant existe déjà.', true);
    return;
  }

  const participant = createParticipant(name, crypto.randomUUID());
  session.participants.push(participant);
  if (!session.currentParticipantId) {
    session.currentParticipantId = participant.id;
  }
  elements.participantName.value = '';
  statusMessage = '';
  render();
  elements.participantName.focus();
}

function selectSong(songId) {
  if (session.stage !== 'choose') {
    return;
  }
  const song = getGameSongs().find((item) => item.id === songId);
  if (!song) {
    return;
  }
  session.songId = song.id;
  session.points = normalizePoints(song.points);
  session.tokens = [];
  resetAnswers();
  statusMessage = '';
  render();
}

function validateSong() {
  const participant = getCurrentParticipant();
  const song = getCurrentSong();
  if (!participant) {
    setStatus('Choisis un participant avant de valider la chanson.', true);
    return;
  }
  if (!song) {
    setStatus('Choisis une chanson avant de valider.', true);
    return;
  }

  session.stage = 'playing';
  session.tokens = createGame(song.lyrics, session.points, Math.random, song.missingWordIndexes);
  resetAnswers();
  statusMessage = '';
  render();
  elements.lyrics.scrollTop = 0;
}

function backToSong() {
  if (session.stage !== 'playing') {
    return;
  }
  session.stage = 'choose';
  session.tokens = [];
  resetAnswers();
  statusMessage = '';
  render();
}

async function validateWords(correct) {
  if (session.stage !== 'playing' || session.validating) {
    return;
  }
  const participant = getCurrentParticipant();
  const progress = getCurrentProgress();
  if (
    !participant
    || (correct && progress.remaining !== 0)
    || (!correct && !isTypingMode() && progress.remaining !== 0)
  ) {
    return;
  }

  if (correct && isTypingMode() && !areAllAnswersCorrect(session.tokens, session.answers)) {
    const incorrectResults = getAnswerResults(session.tokens, session.answers)
      .filter((result) => !result.correct);
    session.validationErrors = new Set(incorrectResults.map((result) => result.index));
    const label = incorrectResults.length === 1 ? 'réponse incorrecte' : 'réponses incorrectes';
    session.feedback = `${incorrectResults.length} ${label}. Corrige puis valide.`;
    render();
    return;
  }

  const snapshot = {
    participantId: participant.id,
    score: participant.score,
    turns: participant.turns,
    songId: session.songId,
    points: session.points,
    tokens: session.tokens.map((token) => ({ ...token })),
    inputMode: session.inputMode,
    answers: { ...session.answers },
    validationErrors: new Set(session.validationErrors),
    feedback: session.feedback,
  };
  const requestId = ++validationRequest;
  session.validating = true;
  session.visualValidation = false;
  session.validationResult = null;
  session.feedback = '';
  render();

  if (!wledConfigLoaded) {
    await refreshWledConfig();
  }
  if (requestId !== validationRequest || !session.active) {
    return;
  }
  if (wledEnabled) {
    session.visualValidation = true;
    session.validationResult = correct === true;
    render();
  }

  let wledError = null;
  if (wledEnabled) {
    try {
      await sendWledFeedback(correct);
    } catch (error) {
      wledError = error;
    }
  }
  if (requestId !== validationRequest || !session.active) {
    return;
  }

  session.validating = false;
  session.visualValidation = false;
  session.validationResult = null;
  session.history.push(snapshot);
  if (correct && isTypingMode()) {
    session.validationErrors = new Set();
  }
  session.participants = session.participants.map((item) =>
    item.id === snapshot.participantId ? applyValidation(item, snapshot.points, correct) : item,
  );
  session.lastAward = correct ? snapshot.points : 0;
  session.stage = 'result';
  session.feedback = wledError
    ? 'WLED indisponible : la validation locale est enregistrée.'
    : '';
  statusMessage = '';
  render();
}

function undoValidation() {
  if (session.stage !== 'result') {
    return;
  }
  const snapshot = session.history.pop();
  if (!snapshot) {
    return;
  }
  session.participants = session.participants.map((participant) =>
    participant.id === snapshot.participantId
      ? { ...participant, score: snapshot.score, turns: snapshot.turns }
      : participant,
  );
  session.currentParticipantId = snapshot.participantId;
  session.songId = snapshot.songId;
  session.points = snapshot.points;
  session.tokens = snapshot.tokens;
  session.inputMode = snapshot.inputMode ?? 'click';
  session.answers = snapshot.answers ?? {};
  session.validationErrors = new Set(snapshot.validationErrors ?? []);
  session.feedback = snapshot.feedback ?? '';
  session.stage = 'playing';
  session.lastAward = null;
  statusMessage = '';
  render();
}

function nextPlayer() {
  if (session.stage !== 'result') {
    return;
  }
  const nextParticipant = getNextParticipant(session.participants, session.currentParticipantId);
  session.lastAward = null;
  session.history = [];
  resetAnswers();
  if (!nextParticipant || isGameFinished(session.participants)) {
    session.stage = 'finished';
    session.currentParticipantId = null;
    statusMessage = '';
    render();
    return;
  }

  const gameSongs = getGameSongs();
  const firstSong = gameSongs[0];
  session.currentParticipantId = nextParticipant.id;
  session.stage = 'choose';
  session.songId = firstSong?.id ?? null;
  session.points = normalizePoints(firstSong?.points ?? 10);
  session.tokens = [];
  statusMessage = '';
  render();
}

function newGame() {
  session.participants = session.participants.map((participant) => ({
    ...participant,
    score: 0,
    turns: 0,
  }));
  session.currentParticipantId = session.participants[0]?.id ?? null;
  session.stage = 'choose';
  session.history = [];
  session.lastAward = null;
  session.tokens = [];
  session.inputMode = 'click';
  resetAnswers();
  const firstSong = getGameSongs()[0];
  session.songId = firstSong?.id ?? null;
  session.points = normalizePoints(firstSong?.points ?? 10);
  statusMessage = '';
  render();
}

elements.addParticipant.addEventListener('click', addParticipant);
elements.participantName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    addParticipant();
  }
});
elements.participantList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-participant-id]');
  const isInitialSetup = session.participants.every((participant) => participant.turns === 0);
  if (!button || session.stage !== 'choose' || !isInitialSetup) {
    return;
  }
  session.currentParticipantId = button.dataset.participantId;
  statusMessage = '';
  render();
});
elements.songList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-song-id]');
  if (button) {
    selectSong(button.dataset.songId);
  }
});
elements.points.addEventListener('change', (event) => {
  session.points = normalizePoints(event.target.value);
  render();
});
elements.inputMode.addEventListener('change', (event) => {
  session.inputMode = event.target.value === 'type' ? 'type' : 'click';
  resetAnswers();
  render();
});
elements.validateSong.addEventListener('click', validateSong);
elements.backToSong.addEventListener('click', backToSong);
elements.validateCorrect.addEventListener('click', () => validateWords(true));
elements.validateWrong.addEventListener('click', () => validateWords(false));
elements.undoValidation.addEventListener('click', undoValidation);
elements.nextPlayer.addEventListener('click', nextPlayer);
elements.newGame.addEventListener('click', newGame);
elements.close.addEventListener('click', closeGameSession);
elements.gamePresenter.addEventListener('input', (event) => {
  presenter = normalizePresenter(event.target.value);
  savePresenter(localStorage, presenter);
  window.dispatchEvent(new CustomEvent('paroles:presenter-changed', { detail: { presenter } }));
  reloadSongs();
  statusMessage = '';
  render();
});
elements.lyrics.addEventListener('input', (event) => {
  const input = event.target.closest('[data-answer-index]');
  if (!input || session.stage !== 'playing' || !isTypingMode()) {
    return;
  }
  const index = Number(input.dataset.answerIndex);
  session.answers[index] = input.value;
  session.validationErrors.delete(index);
  session.feedback = '';
  const liveResult = getLiveAnswerResults(session.tokens, session.answers)
    .find((result) => result.index === index);
  input.classList.remove('is-incorrect');
  input.dataset.liveState = liveResult ? (liveResult.correct ? 'correct' : 'incorrect') : '';
  input.setAttribute('aria-invalid', String(liveResult?.correct === false));
  const progress = updateProgress();
  renderActions();
  elements.message.textContent = getLyricsMessage(progress);
});
elements.lyrics.addEventListener('click', (event) => {
  const button = event.target.closest('[data-token-index]');
  if (!button || session.stage !== 'playing') {
    return;
  }
  const scrollTop = elements.lyrics.scrollTop;
  session.tokens = revealWord(session.tokens, Number(button.dataset.tokenIndex));
  renderLyrics();
  renderActions();
  elements.lyrics.scrollTop = scrollTop;
});
elements.toggleFullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (typeof section.requestFullscreen === 'function') {
      await section.requestFullscreen();
    }
  } catch {
    elements.toggleFullscreen.textContent = 'Plein écran indisponible';
  }
});
document.addEventListener('fullscreenchange', () => {
  const isFullscreen = document.fullscreenElement === section;
  elements.toggleFullscreen.textContent = isFullscreen ? 'Quitter le plein écran' : 'Plein écran';
});
window.addEventListener('paroles:open-game-session', openGameSession);

if (typeof section.requestFullscreen !== 'function') {
  elements.toggleFullscreen.hidden = true;
}
