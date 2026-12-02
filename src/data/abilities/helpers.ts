/** Small builders so card abilities read close to their printed text. */
import type { AbilityDef, CardFilter, Cost, Effect, Target } from '../../engine/effects/types';

/** null = a printed ability that isn't playable yet (static, deferred or later slice). */
export type CardAbilities = (AbilityDef | null)[];

export const influence = (costs: Cost[], effects: Effect[], extra: Partial<AbilityDef> = {}): AbilityDef => ({
  timing: 'influence',
  costs,
  effects,
  ...extra,
});

export const self: Target = { ref: 'self' };
export const carrier: Target = { ref: 'carrier' };
export const choose = (prompt: string, filter: CardFilter, as?: string): Target => ({ choose: filter, prompt, ...(as ? { as } : {}) });
export const all = (filter: CardFilter): Target => ({ all: filter });
export const it = (name: string): Target => ({ var: name });

export const tire = (target: Target): Cost => ({ type: 'tire', target });
export const pay = (amount: number, target: Target): Cost => ({ type: 'removePower', target, amount });
