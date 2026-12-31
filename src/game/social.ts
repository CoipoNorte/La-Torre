import type { EnemyDef, Greed, RunState, SocialActionPayload, SocialState } from '../types/game';
import { GREED_INFO, SOCIAL_LINES } from '../data/historia';
import { getFoodForFloor } from '../data/items';
import { clamp, pct } from './state';
import { getSanityZone } from './status';

const SANGRE_IDS = new Set([
  'vampiro', 'hombre_lobo', 'perro', 'felino', 'leon_negro', 'oso', 'bestia_alada',
  'fieras', 'inhumano', 'licantropo', 'espectro', 'demonio',
]);
const ALIENTO_IDS = new Set([
  'angel_fuego', 'serafin', 'querubin', 'fantasma', 'sombra', 'codice', 'mago_elfo',
  'arcanista_elfo', 'merlin', 'elfo_extrano', 'rueda_ojos', 'tetracosa', 'pudu',
  'falsa_deidad', 'lucifer', 'brujo_oscuro', 'paladin_oscuro',
]);
const ORO_IDS = new Set([
  'clerigo_falso', 'humano_loco', 'rey_pagano', 'jorobado', 'arquero_elfo',
  'espadachin_elfo', 'armadura', 'hojalata', 'cazador', 'mujer_amable',
  'guerrero_oscuro', 'coipo',
]);
const COMIDA_IDS = new Set([
  'zombie', 'canibal', 'mutante', 'locura', 'portador_peste', 'maestro_pestes',
  'creador_virus',
]);

/** Criaturas que ya no conservan la razón: no negocian nunca. */
const ALWAYS_MAD = new Set([
  'zombie', 'hombre_lobo', 'perro', 'felino', 'fieras', 'locura', 'humano_loco',
  'canibal', 'mutante', 'oso', 'leon_negro', 'portador_peste', 'maestro_pestes',
  'creador_virus', 'armadura', 'hojalata',
]);

export function getEnemyGreed(def: EnemyDef): Greed {
  if (SANGRE_IDS.has(def.id)) return 'sangre';
  if (ALIENTO_IDS.has(def.id)) return 'aliento';
  if (ORO_IDS.has(def.id)) return 'oro';
  if (COMIDA_IDS.has(def.id)) return 'comida';
  if (def.mag >= 14 || def.ai === 'nuker' || def.ai === 'controller' || def.ai === 'buffer') return 'aliento';
  if (def.ai === 'aggressive' || def.ai === 'devastator' || def.ai === 'alpha' || def.ai === 'trapper') return 'comida';
  if (def.hp >= 60 && def.atk >= 12) return 'oro';
  return 'comida';
}

export function getEnemyMadness(def: EnemyDef, day: number): number {
  if (ALWAYS_MAD.has(def.id)) return 100;
  const base = Math.floor((Math.max(1, day) - 1) / 4) * 6;
  return clamp(base + (def.isBoss ? 12 : 0), 0, 100);
}

export function canNegotiate(def: EnemyDef, day: number): boolean {
  return getEnemyMadness(def, day) < 70;
}

export function createSocialState(def: EnemyDef, day: number): SocialState {
  const madness = getEnemyMadness(def, day);
  return {
    enemyId: def.id,
    name: def.name,
    greed: getEnemyGreed(def),
    tension: 40,
    reason: clamp(100 - madness, 0, 100),
    mood: 'neutral',
    log: [],
    talked: 0,
    bribed: 0,
  };
}

export function getBribeDemand(greed: Greed, run: RunState, def: EnemyDef): number {
  const bossMult = def.isBoss ? 1.5 : 1;
  switch (greed) {
    case 'oro': return Math.round((8 + run.floor * 2) * bossMult);
    case 'sangre': return Math.max(3, Math.round(run.stats.maxHp * 0.08 * bossMult));
    case 'aliento': return Math.max(4, Math.round(run.stats.maxMp * 0.12 * bossMult));
    case 'comida': return def.isBoss ? 2 : 1;
  }
}

export type SocialOutcome = 'continue' | 'pass' | 'reward' | 'fight';

export interface SocialActionResult {
  outcome: SocialOutcome;
  run: RunState;
  social: SocialState;
  logs: string[];
}

function withSanctity(run: RunState, delta: number): RunState {
  return { ...run, sanctity: clamp(run.sanctity + delta, 0, 100) };
}

function tensionCheck(social: SocialState): SocialOutcome {
  return social.tension >= 95 ? 'fight' : 'continue';
}

export function doSocialAction(
  social: SocialState,
  action: 'talk' | 'bribe' | 'intimidate' | 'persuade',
  def: EnemyDef,
  run: RunState,
  payload: SocialActionPayload = {},
): SocialActionResult {
  let s: SocialState = { ...social, log: [...social.log] };
  let nextRun = run;
  const logs: string[] = [];
  const push = (msg: string) => { logs.push(msg); s.log = [...s.log, msg]; };

  if (!canNegotiate(def, run.day)) {
    push(SOCIAL_LINES.mad[0]);
    s = { ...s, tension: clamp(s.tension + 20, 0, 100), mood: 'angry' };
    return { outcome: s.tension >= 70 ? 'fight' : 'continue', run: nextRun, social: s, logs };
  }

  switch (action) {
    case 'talk': {
      s.talked++;
      s.tension = clamp(s.tension - 22 + Math.floor(Math.random() * 8), 0, 100);
      s.reason = clamp(s.reason + 4, 0, 100);
      s.mood = 'calm';
      push(SOCIAL_LINES.talk[Math.floor(Math.random() * SOCIAL_LINES.talk.length)]);
      if (pct(20)) {
        nextRun = { ...nextRun, score: nextRun.score + 5 };
        push('Aprendes algo de su historia: +5 puntos.');
      }
      if (s.tension <= 8 || (s.talked >= 3 && pct(40 + s.reason * 0.2))) {
        push(SOCIAL_LINES.calm[0]);
        nextRun = withSanctity(nextRun, 2);
        return { outcome: 'pass', run: nextRun, social: { ...s, tension: 0, mood: 'calm' }, logs };
      }
      return { outcome: 'continue', run: nextRun, social: s, logs };
    }

    case 'bribe': {
      const resource = payload.resource;
      const amount = Math.max(0, Math.floor(payload.amount || 0));
      if (!resource) return { outcome: 'continue', run: nextRun, social: s, logs };
      s.bribed++;
      if (resource !== s.greed) {
        push(`El habitante codicia ${GREED_INFO[s.greed].label}. Rechaza ${GREED_INFO[resource].label}.`);
        s.tension = clamp(s.tension + 12, 0, 100);
        s.mood = 'angry';
        return { outcome: tensionCheck(s), run: nextRun, social: s, logs };
      }
      const demand = getBribeDemand(s.greed, run, def);
      let available = false;
      let next: RunState = nextRun;
      if (s.greed === 'oro') available = amount > 0 && nextRun.gold >= amount;
      if (s.greed === 'sangre') available = amount > 0 && nextRun.stats.hp - amount >= 1;
      if (s.greed === 'aliento') available = amount > 0 && nextRun.stats.mp >= amount;
      if (s.greed === 'comida') available = amount > 0 && nextRun.foods.length >= amount;

      if (!available) {
        push('No tienes suficientes recursos para ofrecer eso.');
        s.tension = clamp(s.tension + 8, 0, 100);
        return { outcome: tensionCheck(s), run: nextRun, social: s, logs };
      }
      if (amount < demand) {
        push(SOCIAL_LINES.bribeReject[0] + ` (Pide al menos ${demand} ${GREED_INFO[s.greed].label}.)`);
        s.tension = clamp(s.tension + 15, 0, 100);
        s.mood = 'angry';
        return { outcome: tensionCheck(s), run: nextRun, social: s, logs };
      }

      // Cobro
      if (s.greed === 'oro') next = { ...next, gold: next.gold - amount };
      if (s.greed === 'sangre') next = { ...next, stats: { ...next.stats, hp: Math.max(1, next.stats.hp - amount) } };
      if (s.greed === 'aliento') next = { ...next, stats: { ...next.stats, mp: next.stats.mp - amount } };
      if (s.greed === 'comida') next = { ...next, foods: next.foods.slice(amount) };
      next = withSanctity(next, 4);

      const generous = amount >= demand * 2 || pct(20);
      if (generous) {
        const giftGold = 3 + Math.round(demand * 0.5) + Math.floor(run.floor / 2);
        next = { ...next, gold: next.gold + giftGold, score: next.score + 10 };
        push(SOCIAL_LINES.bribeGenerous[0] + ` Te devuelve ${giftGold} de oro.`);
        return { outcome: 'reward', run: next, social: { ...s, tension: 0, mood: 'pleased' }, logs };
      }
      push(SOCIAL_LINES.bribeAccept[0]);
      return { outcome: 'pass', run: next, social: { ...s, tension: 0, mood: 'pleased' }, logs };
    }

    case 'intimidate': {
      const chance = clamp(
        30 + (run.stats.atk + run.level * 2 - def.atk) * 1.1 + run.stats.mas * 0.3 - (def.isBoss ? 20 : 0),
        10, 90,
      );
      if (pct(chance)) {
        s.tension = 0;
        s.mood = 'afraid';
        if (pct(45)) {
          const bribeGold = 3 + Math.floor(run.floor / 2);
          nextRun = { ...nextRun, gold: nextRun.gold + bribeGold, score: nextRun.score + 5 };
          push(SOCIAL_LINES.intimidateBribe[0] + ` Te ofrece ${bribeGold} de oro.`);
          return { outcome: 'reward', run: nextRun, social: s, logs };
        }
        push(SOCIAL_LINES.intimidateOk[0]);
        return { outcome: 'pass', run: nextRun, social: s, logs };
      }
      push(SOCIAL_LINES.intimidateFail[0]);
      s.tension = clamp(s.tension + 30, 0, 100);
      s.mood = 'angry';
      return { outcome: s.tension >= 65 ? 'fight' : 'continue', run: nextRun, social: s, logs };
    }

    case 'persuade': {
      const sanityBonus = getSanityZone(run.sanity).negotiationBonus;
      const chance = clamp(
        25 + run.stats.lck * 1.2 + run.stats.int * 1.2 + (s.reason - 50) * 0.35
        - s.tension * 0.3 + sanityBonus + run.sanctity * 0.15 - (def.isBoss ? 15 : 0),
        5, 90,
      );
      if (pct(chance)) {
        let giftText = '';
        if (s.greed === 'sangre') {
          const heal = Math.max(1, Math.round(run.stats.maxHp * 0.08));
          nextRun = { ...nextRun, stats: { ...nextRun.stats, hp: Math.min(nextRun.stats.maxHp, nextRun.stats.hp + heal) } };
          giftText = `Te ofrece su sangre: +${heal} HP.`;
        } else if (s.greed === 'aliento') {
          const mp = Math.max(1, Math.round(run.stats.maxMp * 0.1));
          nextRun = { ...nextRun, stats: { ...nextRun.stats, mp: Math.min(nextRun.stats.maxMp, nextRun.stats.mp + mp) } };
          giftText = `Te comparte su aliento: +${mp} MP.`;
        } else if (s.greed === 'oro') {
          const gold = 4 + run.floor * 2;
          nextRun = { ...nextRun, gold: nextRun.gold + gold };
          giftText = `Te entrega ${gold} de oro.`;
        } else {
          const food = getFoodForFloor(run.floor, run.stats.lck);
          if (nextRun.foods.length < 19) {
            nextRun = { ...nextRun, foods: [...nextRun.foods, food] };
          }
          giftText = `Comparte su comida: ${food.name}.`;
        }
        nextRun = withSanctity(nextRun, 5);
        nextRun = { ...nextRun, score: nextRun.score + 15 };
        push('Con tu ingenio lo convences de que no hace falta pelear. ' + giftText);
        return { outcome: 'reward', run: nextRun, social: { ...s, tension: 0, mood: 'pleased' }, logs };
      }
      push(SOCIAL_LINES.persuadeFail[0]);
      s.tension = clamp(s.tension + 22, 0, 100);
      s.mood = 'angry';
      return { outcome: s.tension >= 75 ? 'fight' : 'continue', run: nextRun, social: s, logs };
    }
  }
}
