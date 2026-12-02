import type { CardAbilities } from './helpers';
import { JAPANESE } from './japanese';
import { NORSE } from './norse';

/** Structured abilities by card id. Cards not listed have no playable abilities yet. */
export const ABILITIES: Record<string, CardAbilities> = { ...NORSE, ...JAPANESE };
