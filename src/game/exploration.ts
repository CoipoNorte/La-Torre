import { getHungerDecrease } from '../lib/formulas';
import { getFloorText, pick, OBSERVATION_TEXTS } from '../data/narrative';
import { WALL_INSCRIPTIONS } from '../data/notes';
import { BONFIRE_TEXTS, DAY_ADVANCE_TEXTS } from '../data/historia';
import type { FloorEventKind, RunState } from '../types/game';
import { clamp, pct } from './state';

export interface FloorAdvanceResult {
  run: RunState;
  dayPassed: boolean;
  log: string[];
}

/** Avanza un piso: hambre, energía, cordura y días. */
export function advanceFloorState(run: RunState): FloorAdvanceResult {
  const newFloor = run.floor + 1;
  const rested = run.lastFloorRested;
  const hungerDec = getHungerDecrease(run.energy, rested);
  const energyDec = rested ? 2 : 5;
  const dayPassed = newFloor % 3 === 0;
  const sanityDrain = 1 + Math.floor(newFloor / 20) + (dayPassed ? 2 : 0);

  let next: RunState = {
    ...run,
    floor: newFloor,
    lastFloorRested: false,
    consecutiveRests: 0,
    hunger: clamp(run.hunger - hungerDec, 0, 100),
    energy: clamp(run.energy - energyDec, 0, 100),
    sanity: clamp(run.sanity - sanityDrain, 0, 100),
    day: dayPassed ? run.day + 1 : run.day,
  };
  if (dayPassed) next = tickDayBuffs(next);

  if (next.hunger < 25) {
    const hpLoss = Math.round(next.stats.maxHp * 0.03);
    next = { ...next, stats: { ...next.stats, hp: clamp(next.stats.hp - hpLoss, 1, next.stats.maxHp) } };
  }

  const log: string[] = [];
  if (dayPassed) log.push(pick(DAY_ADVANCE_TEXTS));
  const floorText = getFloorText(newFloor);
  const withInscription = pct(10)
    ? `${floorText}\n\nInscripción en la pared:\n"${pick(WALL_INSCRIPTIONS)}"`
    : floorText;
  setLastFloorText(withInscription);
  return { run: next, dayPassed, log };
}

let lastFloorText = '';
export function getLastFloorText(): string { return lastFloorText; }
export function setLastFloorText(text: string): void { lastFloorText = text; }

/** Descansar en una hoguera: recupera cuerpo y cordura, pero pasa un día. */
export function restAtBonfire(run: RunState): { run: RunState; hpGain: number; mpGain: number; sanityGain: number; dayPassed: boolean; text: string } {
  const dimReturn = run.consecutiveRests === 0 ? 1 : run.consecutiveRests === 1 ? 0.5 : 0.25;
  const hpGain = run.hunger >= 40 ? Math.round(run.stats.maxHp * 0.15 * dimReturn) : 0;
  const mpGain = run.energy >= 45 ? Math.round(run.stats.maxMp * 0.15 * dimReturn) : 0;
  const sanityGain = Math.round(18 * dimReturn);

  const newStats = { ...run.stats };
  if (hpGain > 0) newStats.hp = Math.min(newStats.maxHp, newStats.hp + hpGain);
  if (mpGain > 0) newStats.mp = Math.min(newStats.maxMp, newStats.mp + mpGain);

  let next: RunState = {
    ...run,
    stats: newStats,
    sanity: clamp(run.sanity + sanityGain, 0, 100),
    lastFloorRested: true,
    consecutiveRests: run.consecutiveRests + 1,
    day: run.day + 1,
  };
  next = tickDayBuffs(next);

  return {
    run: next,
    hpGain,
    mpGain,
    sanityGain,
    dayPassed: true,
    text: pick(BONFIRE_TEXTS),
  };
}

/** Aplica el paso de un día: estados diarios y desgaste de santidad. */
export function tickDayBuffs(run: RunState): RunState {
  const buffs = run.buffs
    .filter(b => b.unit !== 'day' || b.turns > 1)
    .map(b => (b.unit === 'day' ? { ...b, turns: b.turns - 1 } : b));
  return { ...run, buffs };
}

/** Probabilidad de evento de piso (no ocurre en pisos de jefe). */
export function rollFloorEvent(run: RunState): FloorEventKind | null {
  if (run.floor % 10 === 0) return null;
  if (!pct(12)) return null;
  const events: FloorEventKind[] = ['altar', 'espejo', 'fuente', 'cadaver', 'susurro', 'trampa', 'niebla', 'grieta'];
  return events[Math.floor(Math.random() * events.length)];
}

export function computeAmbushChances(run: RunState, choice: 'advance' | 'observe' | 'meditate'): { playerAmbush: number; enemyAmbush: number } {
  const danger = Math.min(28, Math.floor(run.floor / 4));
  const lckDef = run.stats.lck * 0.35;
  if (choice === 'advance') {
    if (!run.lastFloorRested) {
      return { playerAmbush: 32 + run.stats.spd * 0.2, enemyAmbush: 20 + danger - lckDef };
    }
    return { playerAmbush: 12 + run.stats.spd * 0.2, enemyAmbush: 14 + danger * 0.6 - lckDef };
  }
  if (choice === 'observe') return { playerAmbush: 50, enemyAmbush: 4 - lckDef * 0.2 };
  return { playerAmbush: 6, enemyAmbush: 16 + danger - lckDef };
}

export function rollAmbush(playerAmbush: number, enemyAmbush: number, run: RunState): { state: 'none' | 'player' | 'enemy'; turns: number } {
  const roll = Math.random() * 100;
  if (roll < playerAmbush) {
    return { state: 'player', turns: run.stats.spd > 20 ? 2 : 1 };
  }
  if (roll < playerAmbush + Math.max(0, enemyAmbush)) {
    return { state: 'enemy', turns: 1 };
  }
  return { state: 'none', turns: 0 };
}

export type ObservationKind = 'found_enemy' | 'found_item' | 'found_food' | 'potion_enemy' | 'empty' | 'hidden_enemy' | 'ambushed';

export interface ObservationResult {
  kind: ObservationKind;
  text: string;
  lurking: boolean;
  stronger: boolean;
  phase: 'observation' | 'empty';
}

export function rollObservation(run: RunState): ObservationResult {
  const danger = Math.min(28, Math.floor(run.floor / 4));
  const roll = Math.random() * 100;
  const lckBonus = run.stats.lck * 0.4;
  if (roll < 26 + lckBonus) {
    return { kind: 'found_enemy', text: pick(OBSERVATION_TEXTS.found_enemy), lurking: false, stronger: false, phase: 'observation' };
  }
  if (roll < 44 + lckBonus) {
    return { kind: 'found_item', text: pick(OBSERVATION_TEXTS.found_item), lurking: pct(30 + danger), stronger: false, phase: 'observation' };
  }
  if (roll < 58 + lckBonus) {
    return { kind: 'found_food', text: pick(OBSERVATION_TEXTS.found_food), lurking: pct(25 + danger), stronger: false, phase: 'observation' };
  }
  if (roll < 68 + lckBonus) {
    return { kind: 'potion_enemy', text: pick(OBSERVATION_TEXTS.found_item), lurking: true, stronger: false, phase: 'observation' };
  }
  if (roll < 74) {
    return { kind: 'empty', text: pick(OBSERVATION_TEXTS.empty), lurking: false, stronger: false, phase: 'empty' };
  }
  if (roll < 90) {
    return { kind: 'hidden_enemy', text: pick(OBSERVATION_TEXTS.hidden_enemy), lurking: false, stronger: true, phase: 'observation' };
  }
  return { kind: 'ambushed', text: '💀 Creíste estar seguro. Algo te observaba a ti.', lurking: false, stronger: false, phase: 'observation' };
}
