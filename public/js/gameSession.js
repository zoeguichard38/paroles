export function createParticipant(name, id) {
  return { id, name, score: 0, turns: 0 };
}

export function applyValidation(participant, points, correct) {
  return {
    ...participant,
    score: participant.score + (correct ? points : 0),
    turns: participant.turns + 1,
  };
}

export function getNextParticipant(participants, currentParticipantId) {
  const currentIndex = participants.findIndex((participant) => participant.id === currentParticipantId);
  const orderedParticipants = currentIndex === -1
    ? participants
    : [...participants.slice(currentIndex + 1), ...participants.slice(0, currentIndex + 1)];
  return orderedParticipants.find((participant) => participant.turns < 2) ?? null;
}

export function isGameFinished(participants) {
  return participants.length > 0 && participants.every((participant) => participant.turns >= 2);
}

export function getLeaderboard(participants) {
  return [...participants].sort((first, second) =>
    second.score - first.score || first.name.localeCompare(second.name, 'fr', { sensitivity: 'base' }),
  );
}
