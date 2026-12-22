// 'gate' is the Processional Gate, 'shrine' the lower floor: the Sundering Depths on screen. (The Drowned Shrine is
// a different arena, js/saga/sanctuary.js.)
// The arena follows settled lobby placements, including fights between rivals.
// The ordinary planning save already carries both setup and the finish order.
export function depth(game) {
  if (!game?.setup?.sundering) return null;
  if (game.setup.shallows?.arena === 'sundering-depths') return 'shrine'; // the Shallows can start on the lower floor
  return game.players.some(p => p.out > 1) ? 'shrine' : 'gate';
}

export function cuts(game, previousDepth) {
  if (depth(game) !== 'shrine') return [];
  const sequence = previousDepth === 'gate' ? ['fall'] : [];
  if (game.over) sequence.push('grasp');
  return sequence;
}
