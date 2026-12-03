/** Small builders so card abilities read close to their printed text. */
import type { AbilityDef, Amount, CardFilter, Cost, Effect, Target } from '../../engine/effects/types';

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

export const confrontation = (costs: Cost[], effects: Effect[], extra: Partial<AbilityDef> = {}): AbilityDef => ({
  timing: 'confrontation',
  costs,
  effects,
  ...extra,
});

/** Events: resolve when revealed in an oracle. */
export const reveal = (effects: Effect[], extra: Partial<AbilityDef> = {}): AbilityDef => ({ timing: 'reveal', costs: [], effects, ...extra });

/** The fighter that played a CONFRONTATION action ("your character"). */
export const payer: Target = { ref: 'payer' };

export const destroyCost = (target: Target): Cost => ({ type: 'destroy', target });

/** Gain X: POWER to your central reserve. */
export const gain = (amount: Amount): Effect => ({ type: 'gainReserve', player: 'you', amount });
/** Remove POWER from a card (an effect: removes what is there). */
export const removePower = (amount: number, target: Target): Effect => ({ type: 'removePower', amount, target });
export const addPower = (amount: number, target: Target): Effect => ({ type: 'addPower', amount, target });
export const discardCost = (prompt = 'Discard a card'): Cost => ({ type: 'discard', target: choose(prompt, {}) });
export const drainCost = (target: Target): Cost => ({ type: 'drain', target });
export const reserve = (amount: number): Cost => ({ type: 'reserve', amount });
/** In play: pantheon and battlefield. */
export const IN_PLAY: CardFilter['zones'] = ['pantheon', 'battlefield'];
/** An oracle's top card, face-up or face-down. */
export const ORACLE_TOP: CardFilter['zones'] = ['oracle', 'oracleHidden'];
/** Every kind of card (for oracle tops, hands and discards). */
export const ANY_KIND: CardFilter['kinds'] = ['character', 'resource', 'equipment', 'action', 'event'];
