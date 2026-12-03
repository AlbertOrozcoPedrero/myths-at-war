import type { CardAbilities } from './helpers';
import { GREEK } from './greek';
import { JAPANESE } from './japanese';
import { NORSE } from './norse';

/** Structured abilities by card id. Cards not listed have no activated abilities. */
export const ABILITIES: Record<string, CardAbilities> = { ...NORSE, ...JAPANESE, ...GREEK };
