import type { CardAbilities } from './helpers';
import { AZTEC } from './aztec';
import { CTHULHU } from './cthulhu';
import { EGYPTIAN } from './egyptian';
import { GREEK } from './greek';
import { JAPANESE } from './japanese';
import { NORSE } from './norse';
import { OTHERS } from './others';

/** Structured abilities by card id. Cards not listed have no activated abilities. */
export const ABILITIES: Record<string, CardAbilities> = { ...NORSE, ...JAPANESE, ...GREEK, ...AZTEC, ...EGYPTIAN, ...CTHULHU, ...OTHERS };
