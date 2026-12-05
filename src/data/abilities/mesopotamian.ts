import type { StaticAbility } from '../../engine/effects/types';
import type { CardAbilities } from './helpers';

/** ERA II abilities, aligned with each card's printed abilities. null = not playable yet. */
export const MESOPOTAMIAN: Record<string, CardAbilities> = {};

/** Always-on abilities of these cards. */
export const MESOPOTAMIAN_STATICS: Record<string, StaticAbility[]> = {};
