import type { CardAbilities } from './helpers';
import { AZTEC } from './aztec';
import { CTHULHU } from './cthulhu';
import { EGYPTIAN } from './egyptian';
import { GREEK } from './greek';
import { JAPANESE } from './japanese';
import { NORSE } from './norse';
import { OTHERS } from './others';
import { CELTIC } from './celtic';
import { ERA2_CLASSIC } from './era2Classic';
import { HINDU } from './hindu';
import { MESOPOTAMIAN } from './mesopotamian';
import { NATIVE_AMERICAN } from './nativeAmerican';
import { VODOU } from './vodou';

/** Structured abilities by card id. Cards not listed have no activated abilities. */
export const ABILITIES: Record<string, CardAbilities> = {
  ...NORSE,
  ...JAPANESE,
  ...GREEK,
  ...AZTEC,
  ...EGYPTIAN,
  ...CTHULHU,
  ...OTHERS,
  ...ERA2_CLASSIC,
  ...CELTIC,
  ...HINDU,
  ...MESOPOTAMIAN,
  ...NATIVE_AMERICAN,
  ...VODOU,
};
