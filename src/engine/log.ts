import type { GameState, LogCard, Phase } from './types';

/**
 * Writes a line to the game log, with the cards it names (instance ids), so the log can show their pictures and open
 * them. Each card is kept with its definition as it is now: the picture still works after the card is hidden, changes
 * or is gone.
 */
export function note(s: GameState, text: string, ...cards: (string | null | undefined)[]) {
  // States built without the card list (older saves, hand-made test states) get one lined up with the text.
  if (!s.logCards) s.logCards = s.log.map(() => []);
  s.log.push(text);
  const named: LogCard[] = [];
  for (const id of cards) if (id && s.cards[id] && !named.some((c) => c.id === id)) named.push({ id, def: s.cards[id].defId });
  s.logCards.push(named);
}

/** How far back the line that played a card is looked for (abilities resolve right after it, choices included). */
const LOOK_BACK = 12;

/**
 * Adds the cards an effect acts on to the line that played its card ("P0 uses Thor" becomes "P0 uses Thor → Loki,
 * Odin"), so the log shows the targets too. Cards the line already names, and the card itself, are skipped.
 */
export function noteTargets(s: GameState, source: string, targets: string[]) {
  if (!s.logCards) return;
  const from = Math.max(0, s.log.length - LOOK_BACK);
  let i = s.log.length - 1;
  while (i >= from && s.logCards[i]?.[0]?.id !== source) i--;
  if (i < from) return;
  const named = s.logCards[i];
  const added = targets.filter((id, k) => id !== source && faceUp(s, id) && !named.some((c) => c.id === id) && targets.indexOf(id) === k);
  if (added.length === 0) return;
  const names = added.map((id) => s.defs[s.cards[id].defId].name);
  s.log[i] += `${s.log[i].includes(' → ') ? ',' : ' →'} ${names.join(', ')}`;
  for (const id of added) named.push({ id, def: s.cards[id].defId });
}

/** Whether both players can see a card's face (so naming it in the log gives nothing away). */
function faceUp(s: GameState, id: string): boolean {
  if (!s.cards[id]) return false;
  const attachedTo = (list: string[]) => list.some((c) => c === id || s.cards[c]?.attachments.includes(id));
  return s.players.some(
    (pl) =>
      pl.pantheonId === id ||
      attachedTo(pl.pantheon) ||
      attachedTo(pl.battlefield) ||
      pl.godsDiscard.includes(id) ||
      pl.designDiscard.includes(id) ||
      pl.oracles.some((o) => o.revealed && o.cards[0] === id),
  );
}

const PHASE_NAMES: Partial<Record<Phase, string>> = { oracle: 'DISTRIBUTION', influence: 'INFLUENCE', assignment: 'ASSIGNMENT', confrontation: 'CONFRONTATION' };

/** A log divider as a phase starts: "—— INFLUENCE ——" (the play log draws it as a divider, see `phaseOfLine`). */
export function notePhase(s: GameState, phase: Phase) {
  const name = PHASE_NAMES[phase];
  if (name && s.phase !== phase) note(s, `—— ${name} ——`);
}

/** The phase name of a divider line, or null for any other line. */
export function phaseOfLine(line: string): string | null {
  const m = /^—— (.+) ——$/.exec(line);
  return m ? m[1] : null;
}
