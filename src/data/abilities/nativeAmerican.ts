import type { StaticAbility } from '../../engine/effects/types';
import type { CardAbilities } from './helpers';

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const NATIVE_AMERICAN: Record<string, CardAbilities> = {};

/** Always-on abilities of these cards. */
export const NATIVE_AMERICAN_STATICS: Record<string, StaticAbility[]> = {};
