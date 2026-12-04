import type { GameState, PlayerId } from '../engine';
import type { ShowStep } from '../store/gameStore';

/** The phase on screen: the end-of-turn show's step while it plays, otherwise the game's phase. */
export function shownPhaseName(state: GameState, show: ShowStep | undefined): string {
  if (show?.kind === 'resolution') return 'Resolution';
  if (show?.kind === 'reorganization') return 'Reorganization';
  if (show?.kind === 'offers') return 'Power offer';
  return phaseName(state);
}

/** Show steps with a banner of their own (the others play under their phase's banner). */
export const ownBanner = (show: ShowStep | undefined) => show?.kind === 'resolution' || show?.kind === 'reorganization';

/** Which banner belongs on screen now; the middle line shows its name once that banner has played. */
export function bannerKey(gameNo: number, state: GameState, show: ShowStep | undefined): string {
  if (show && ownBanner(show)) return `${gameNo}-show-${show.id}`;
  if (show?.kind === 'offers') return `${gameNo}-${show.turn}-offer`;
  return `${gameNo}-${state.turn}-${state.phase}`;
}

/** Short phase name for the bottom bar. */
export function phaseLabel(state: GameState, me: PlayerId): string {
  if (state.pending) return state.pending.player === me ? state.pending.prompt : 'Opponent is choosing…';
  switch (state.phase) {
    case 'offer':
      return state.offers[me] === null ? 'Pick your POWER offer' : 'Waiting for the opponent…';
    case 'chooseFirst':
      return state.chooser === me ? 'Tap who plays first' : 'Opponent chooses who starts';
    case 'oracle': {
      const step = state.oracleStep;
      const who = step?.player === me ? 'Distribution' : 'Opponent distribution';
      return step ? `${who} · ${step.movesLeft} move${step.movesLeft === 1 ? '' : 's'}` : 'Distribution';
    }
    case 'influence':
      return 'Influence';
    case 'assignment':
      return 'Assignment';
    case 'confrontation':
      return 'Confrontation';
    case 'gameOver':
      return state.winner === 'draw' ? 'Draw' : state.winner === me ? 'You win' : 'You lose';
  }
}

/** The phase's name, for the banner and the scene's middle line. */
export function phaseName(state: GameState): string {
  switch (state.phase) {
    case 'offer':
      return 'Power offer';
    case 'chooseFirst':
      return 'Who starts';
    case 'oracle':
      return 'Distribution';
    case 'influence':
      return 'Influence';
    case 'assignment':
      return 'Assignment';
    case 'confrontation':
      return 'Confrontation';
    case 'gameOver':
      return 'Game over';
  }
}
