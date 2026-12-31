import { CLASSES } from '../data/classes';
import { WEAPONS, CLASS_WEAPONS, FOODS, POTIONS, type FoodDef, type PotionDef, type BeverageDef } from '../data/items';
import { ABILITIES, getAbilitiesForClass } from '../data/abilities';
import type { ClassDef, GameStats, RunState, StatusEffect, WeaponDef, RelicDef, StatKey } from '../types/game';
import { getHungerZone } from '../lib/formulas';
import { getSanityZone } from './status';

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const pct = (chance: number) => Math.random() * 100 < chance;

export function getClass(className?: string): ClassDef | undefined {
  return CLASSES.find(c => c.id === className);
}

export function getWeapon(run: RunState | null): WeaponDef | null {
  if (!run) return null;
  return run.weapons[run.equippedWeapon] || null;
}

export function makeStats(cls: ClassDef): GameStats {
  const s = cls.stats;
  return {
    hp: s.hp, maxHp: s.hp, mp: s.mp, maxMp: s.mp,
    atk: s.atk, def: s.def, mag: s.mag,
    int: s.int, spd: s.spd, lck: s.lck, mas: s.mas || 0,
  };
}

/** Nueva partida roguelike: no se hereda progreso de partidas anteriores. */
export function newRun(className: string): RunState {
  const cls = getClass(className) || CLASSES[0];
  const stats = makeStats(cls);
  const startWeapon = CLASS_WEAPONS[className] || WEAPONS[0];
  const startSkills = getAbilitiesForClass(className, 'skill').map(a => a.id);
  const startMagics = getAbilitiesForClass(className, 'magic').map(a => a.id);

  return {
    className,
    floor: 1,
    day: 1,
    stats,
    permStats: { ...stats },
    hunger: 55,
    energy: 70,
    sanity: 65,
    gold: 15,
    sanctity: 30,
    weapons: [startWeapon],
    equippedWeapon: 0,
    foods: [FOODS[1]],
    potions: [POTIONS[0]],
    beverages: [],
    score: 0,
    kills: 0,
    bossKills: 0,
    consecutiveRests: 0,
    lastFloorRested: false,
    buffs: [],
    skills: startSkills,
    magics: startMagics,
    level: 1,
    exp: 0,
    expToNext: 20,
    relics: [],
    mode: 'combat',
  };
}

/** Estadísticas efectivas: hambre, cordura, energía, estados activos y arma. */
export function getEffectiveStats(run: RunState): GameStats {
  const s: GameStats = { ...run.stats };
  const hz = getHungerZone(run.hunger);
  for (const [k, v] of Object.entries(hz.penalties)) {
    const key = k as keyof GameStats;
    if (typeof s[key] === 'number') {
      (s as unknown as Record<string, number>)[key] = Math.round(s[key] * (1 + v / 100));
    }
  }
  const sz = getSanityZone(run.sanity);
  for (const [k, v] of Object.entries(sz.penalties)) {
    const key = k as keyof GameStats;
    if (typeof s[key] === 'number') {
      (s as unknown as Record<string, number>)[key] = Math.round(s[key] * (1 + v / 100));
    }
  }
  if (run.energy < 15) {
    for (const k of ['atk', 'def', 'mag', 'spd', 'lck'] as const) s[k] = Math.round(s[k] * 0.85);
  } else if (run.energy < 35) {
    for (const k of ['atk', 'def', 'mag', 'spd', 'lck'] as const) s[k] = Math.round(s[k] * 0.92);
  }
  for (const b of run.buffs) {
    if (b.stat && b.value) {
      (s as unknown as Record<string, number>)[b.stat] = (s[b.stat as keyof GameStats] || 0) + b.value;
    }
  }
  const w = getWeapon(run);
  if (w) { s.atk += w.atk; s.mag += w.mag; s.spd += w.spd; }
  return s;
}

export function applyRelic(run: RunState, relic: RelicDef): RunState {
  const s = { ...run.stats };
  if (relic.effect === 'hpBoost') {
    const inc = Math.max(1, Math.round(s.maxHp * 0.1));
    s.maxHp += inc;
    s.hp = Math.min(s.maxHp, s.hp + inc);
  }
  if (relic.effect === 'lckBoost') s.lck += Math.max(1, Math.round(s.lck * 0.1));
  if (relic.effect === 'intBoost') s.int += Math.max(1, Math.round(s.int * 0.1));
  return {
    ...run,
    stats: s,
    permStats: { ...s, hp: s.maxHp, mp: s.maxMp },
    relics: [...run.relics, relic],
  };
}

/** Mochila: máximo 10 tipos y 19 unidades por tipo. */
export function canAddItem<T extends { id: string }>(arr: T[], item: T): boolean {
  const sameCount = arr.filter(x => x.id === item.id).length;
  if (sameCount >= 19) return false;
  const uniqueTypes = new Set(arr.map(x => x.id)).size;
  const isNewType = sameCount === 0;
  return !isNewType || uniqueTypes < 10;
}

function applyPotionToRun(run: RunState, pot: PotionDef): RunState {
  const ns = { ...run.stats };
  let energy = run.energy;
  let hunger = run.hunger;
  let buffs = run.buffs;
  let gainKo = 0;
  if (pot.effect === 'healHP') { const h = Math.round(ns.maxHp * 0.25); ns.hp = Math.min(ns.maxHp, ns.hp + h); gainKo = 1; }
  if (pot.effect === 'healMP') { const m = Math.round(ns.maxMp * 0.25); ns.mp = Math.min(ns.maxMp, ns.mp + m); gainKo = 1; }
  if (pot.effect === 'healBoth') {
    ns.hp = Math.min(ns.maxHp, ns.hp + Math.round(ns.maxHp * 0.1));
    ns.mp = Math.min(ns.maxMp, ns.mp + Math.round(ns.maxMp * 0.1));
    gainKo = 1;
  }
  if (pot.effect === 'darkElixir') {
    ns.hp = Math.min(ns.maxHp, ns.hp + Math.round(ns.maxHp * 0.4));
    ns.mp = Math.min(ns.maxMp, ns.mp + Math.round(ns.maxMp * 0.4));
    buffs = [...buffs, { id: 'curse', name: 'CRS', turns: 2, stat: 'def', value: -Math.round(ns.def * 0.05) }];
    gainKo = 1;
  }
  if (pot.effect === 'vigor') energy = clamp(energy + 10, 0, 100);
  if (pot.effect === 'curePoison') buffs = buffs.filter(b => !['poison', 'burn', 'infection'].includes(b.id));
  if (pot.effect === 'reduceHunger') hunger = clamp(hunger - 40, 0, 100);
  if (pot.effect === 'increaseHunger') hunger = clamp(hunger + 35, 0, 100);
  void gainKo;
  return { ...run, stats: ns, energy, hunger, buffs, potions: run.potions.filter(p => p !== pot) };
}

/** Usar un objeto fuera de combate (en la hoguera o en el modo diálogo). */
export function useItemOutsideCombat(run: RunState, kind: 'potion' | 'food' | 'beverage', idx: number): { run: RunState; log: string; sound: 'heal' | 'eat' | 'none' } {
  if (kind === 'food') {
    const food: FoodDef | undefined = run.foods[idx];
    if (!food) return { run, log: '', sound: 'none' };
    const ns = { ...run.stats };
    if (food.hpHeal) ns.hp = Math.min(ns.maxHp, ns.hp + food.hpHeal);
    if (food.mpHeal) ns.mp = Math.min(ns.maxMp, ns.mp + food.mpHeal);
    return {
      run: {
        ...run,
        foods: run.foods.filter((_, i) => i !== idx),
        hunger: clamp(run.hunger + food.hunger, 0, 100),
        energy: clamp(run.energy + food.energy, 0, 100),
        stats: ns,
      },
      log: `🍖 Comes ${food.name}.`,
      sound: 'eat',
    };
  }
  if (kind === 'potion') {
    const pot = run.potions[idx];
    if (!pot) return { run, log: '', sound: 'none' };
    return { run: applyPotionToRun(run, pot), log: `🧪 Usas ${pot.name}.`, sound: 'heal' };
  }
  const bev: BeverageDef | undefined = run.beverages[idx];
  if (!bev) return { run, log: '', sound: 'none' };
  const ns = { ...run.stats };
  if (bev.mpHeal) ns.mp = Math.min(ns.maxMp, ns.mp + bev.mpHeal);
  return {
    run: {
      ...run,
      stats: ns,
      energy: clamp(run.energy + bev.energy, 0, 100),
      hunger: clamp(run.hunger + (bev.hunger || 0), 0, 100),
      beverages: run.beverages.filter((_, i) => i !== idx),
    },
    log: `🥤 Bebes ${bev.name}.`,
    sound: 'eat',
  };
}

export function addStatus(buffs: StatusEffect[], effect: StatusEffect): StatusEffect[] {
  return [...buffs.filter(b => b.id !== effect.id), effect];
}

export function abilityById(id: string) {
  return ABILITIES.find(a => a.id === id);
}

export function statBonus(stats: GameStats, key: StatKey, multiplier: number): StatusEffect {
  return {
    id: `buff_${key}`,
    name: `${key.toUpperCase()}↑`,
    turns: 3,
    stat: key,
    value: Math.round(stats[key] * multiplier),
  };
}
