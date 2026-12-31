import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyValidation,
  createParticipant,
  getLeaderboard,
  getNextParticipant,
  isGameFinished,
} from '../public/js/gameSession.js';

const alice = createParticipant('Alice', 'alice');
const bob = createParticipant('Bob', 'bob');

test('attribue les points seulement si la validation est correcte', () => {
  const validated = applyValidation(alice, 30, true);
  const incorrect = applyValidation(alice, 30, false);

  assert.equal(validated.score, 30);
  assert.equal(validated.turns, 1);
  assert.equal(incorrect.score, 0);
  assert.equal(incorrect.turns, 1);
});

test('fait tourner les participants et termine après deux chansons chacun', () => {
  let participants = [alice, bob];
  let currentId = alice.id;

  for (let turn = 0; turn < 4; turn += 1) {
    const current = participants.find((participant) => participant.id === currentId);
    participants = participants.map((participant) =>
      participant.id === currentId ? applyValidation(participant, 10, true) : participant,
    );
    currentId = getNextParticipant(participants, currentId)?.id ?? null;
  }

  assert.equal(currentId, null);
  assert.equal(isGameFinished(participants), true);
  assert.deepEqual(participants.map((participant) => participant.turns), [2, 2]);
});

test('classe les participants par score puis par nom', () => {
  const participants = [
    { ...alice, score: 10 },
    { ...bob, score: 30 },
    createParticipant('Aaron', 'aaron'),
  ];

  assert.deepEqual(getLeaderboard(participants).map((participant) => participant.name), ['Bob', 'Alice', 'Aaron']);
});
