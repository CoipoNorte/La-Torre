import { ABILITIES } from '../data/abilities';
import { COMBAT_OUTROS, pick } from '../data/narrative';
import { getWeaponForFloor, getRelicForFloor } from '../data/items';
import { scaleEnemy } from '../data/enemies';
import { calcStatGain } from '../lib/formulas';
import { ABILITY_ELEMENTS, ENEMY_ELEMENTS, BODY_PARTS, type BodyPart } from '../data/historia';
import type {
  Ability, CombatEnemy, EnemyDef, GameElement, GlobalProfile, PostCombatData, RunState, StatKey,
} from '../types/game';
import { applyRelic, getClass, getWeapon, pct } from './state';

export function enemyStat(ce: CombatEnemy, key: StatKey): number {
  let v = ce.def[key];
  for (const b of ce.buffs) {
    if (b.stat === key && b.value) v += b.value;
  }
  return Math.max(0, v);
}

export function getBodyPart(id: string): BodyPart {
  return BODY_PARTS.find(p => p.id === id) || BODY_PARTS[0];
}

export function abilityElement(ab: Ability): GameElement {
  if (ABILITY_ELEMENTS[ab.id]) return ABILITY_ELEMENTS[ab.id];
  return ab.scaling === 'mag' ? 'arcane' : 'physical';
}

export function weaponElement(run: RunState): GameElement {
  const w = getWeapon(run);
  if (w?.effect === 'holy') return 'holy';
  return 'physical';
}

export function elementMultiplier(def: EnemyDef, element: GameElement): { value: number; label: 'weak' | 'resist' | 'normal' } {
  const data = ENEMY_ELEMENTS[def.id];
  if (!data) return { value: 1, label: 'normal' };
  if (element !== 'physical' && data.weak?.includes(element)) return { value: 1.5, label: 'weak' };
  if (data.resist?.includes(element)) return { value: 0.75, label: 'resist' };
  if (element === 'physical' && data.weak?.includes('physical')) return { value: 1.5, label: 'weak' };
  return { value: 1, label: 'normal' };
}

export function createCombatEnemy(
  eDef: EnemyDef, floor: number, playerLevel: number,
  opts: { isBossFloor?: boolean; meditationBuff?: boolean; stronger?: boolean } = {},
): CombatEnemy {
  const isBossFloor = opts.isBossFloor ?? eDef.isBoss ?? false;
  const bossLevelBoost = isBossFloor ? Math.min(5, 1 + Math.floor(floor / 20)) : 0;
  let scaled = scaleEnemy(eDef, floor, playerLevel + bossLevelBoost);
  if (opts.meditationBuff && !isBossFloor && pct(25)) {
    scaled = { ...scaled, hp: Math.round(scaled.hp * 0.7), atk: Math.round(scaled.atk * 0.8) };
  }
  if (opts.stronger) {
    scaled = { ...scaled, hp: Math.round(scaled.hp * 1.3), atk: Math.round(scaled.atk * 1.2) };
  }
  return { def: scaled, hp: scaled.hp, maxHp: scaled.hp, mp: scaled.mp, buffs: [] };
}

/** Palabras clave de la IA enemiga mapeadas a efectos de habilidad. */
export const ENEMY_KEYWORD_EFFECT: Record<string, string> = {
  howl: 'spdBuff', howlPack: 'atkBuff', drain: 'drain', fade: 'evasionBuff',
  darkHeal: 'heal', blessCorrupt: 'curse', revive: 'heal', wail: 'slow',
  intangible: 'evasionBuff', feverBite: 'poisonBurn', contagion: 'toxicAll',
  aberrantHeal: 'heal', deformClaw: 'selfHarm', primordialMagic: 'floorScale',
  timePardox: 'curseAll', rabidBite: 'infection', savageCharge: 'stun',
  killerInstinct: 'critBuff', juicioFinal: 'floorScale', coronaEspinas: 'reflect',
  palabraDivina: 'burn', protectAura: 'tankBuff', fury: 'fury',
  eternalCurse: 'curseAll', darkSummon: 'drainAll',
};

export function enemySignatureAbility(def: EnemyDef): { kw: string | undefined; ability: Ability | undefined; effect: string | undefined } {
  const kw = def.abilities.find(a => ENEMY_KEYWORD_EFFECT[a]) || def.abilities[0];
  const abId = def.learnableSkill || def.learnableMagic || def.abilities[0];
  const ability = abId ? ABILITIES.find(a => a.id === abId) : undefined;
  const effect = ability?.effect || (kw ? ENEMY_KEYWORD_EFFECT[kw] : undefined);
  return { kw, ability, effect };
}

export interface KillRewardsResult {
  run: RunState;
  profile: GlobalProfile;
  postData: PostCombatData;
  logs: string[];
  outro: string;
}

/** Calcula todas las recompensas de derrotar a un enemigo. */
export function computeKillRewards(currentRun: RunState, ce: CombatEnemy, profile: GlobalProfile): KillRewardsResult {
  const eDef = ce.def;
  const logs: string[] = [];
  const cls = getClass(currentRun.className);
  const isHumano = currentRun.className === 'humano';
  const outro = pick(eDef.outros?.length ? eDef.outros : COMBAT_OUTROS);

  logs.push(`✦ ${eDef.name} derrotado!`);
  logs.push(`— ${outro} —`);

  // Ganancias de estadísticas
  const statsGained: Record<string, number> = {};
  const baseSG = eDef.statGain || { atk: 1, def: 1 };
  const xpMult = eDef.xpMult || 1;
  for (const [k, v] of Object.entries(baseSG)) {
    statsGained[k] = calcStatGain(v, isHumano, cls?.affinity.includes(k) || false);
  }
  const statPool: StatKey[] = ['atk', 'def', 'mag', 'int', 'spd', 'lck'];
  const randomStat = statPool[Math.floor(Math.random() * statPool.length)];
  statsGained[randomStat] = (statsGained[randomStat] || 0) + (isHumano ? 2 : 1);
  statsGained.mas = Math.round(xpMult * (isHumano ? 2 : 1));

  const newStats = { ...currentRun.stats };
  const caps = cls?.caps || {};
  for (const [k, v] of Object.entries(statsGained)) {
    const key = k as keyof typeof newStats;
    if (key === 'hp') {
      newStats.maxHp = Math.min(caps.hp || 999, newStats.maxHp + v);
      newStats.hp = Math.min(newStats.maxHp, newStats.hp + Math.round(v * 0.5));
    } else if (key === 'mp') {
      newStats.maxMp = Math.min(caps.mp || 999, newStats.maxMp + v);
      newStats.mp = Math.min(newStats.maxMp, newStats.mp + Math.round(v * 0.5));
    } else {
      const cap = (caps as Record<string, number>)[key] || 999;
      (newStats as unknown as Record<string, number>)[key] = Math.min(cap, (newStats[key] || 0) + v);
    }
  }

  // Botín: arma
  let weaponFound = undefined as RunState['weapons'][number] | undefined;
  if (pct(20 + currentRun.stats.lck * 0.5) || eDef.isBoss) {
    weaponFound = getWeaponForFloor(currentRun.floor, currentRun.stats.lck);
  }

  // Oro (codicia de los humanoides)
  const goldGained = Math.max(1, Math.round((2 + currentRun.floor * 0.6) * xpMult + (eDef.isBoss ? 15 : 0)));

  // Puntuación
  const scoreGain = Math.round(10 * xpMult + (eDef.isBoss ? 100 : 0));

  // Recuperación tras combate
  newStats.hp = Math.min(newStats.maxHp, newStats.hp + Math.round(newStats.maxHp * 0.02));
  newStats.mp = Math.min(newStats.maxMp, newStats.mp + Math.round(newStats.maxMp * 0.05));

  // Bestiario y desbloqueo de clases
  const newBestiary = { ...profile.bestiary };
  if (newBestiary[eDef.id]) newBestiary[eDef.id] = { ...newBestiary[eDef.id], killed: newBestiary[eDef.id].killed + 1 };
  else newBestiary[eDef.id] = { seen: true, killed: 1 };
  const newUnlocked = [...profile.unlockedClasses];
  const unlockByBoss: Record<string, string> = {
    paladin_oscuro: 'paladin',
    guerrero_oscuro: 'guerrero',
    brujo_oscuro: 'brujo',
  };
  const unlockClass = unlockByBoss[eDef.id];
  if (unlockClass && !newUnlocked.includes(unlockClass)) {
    newUnlocked.push(unlockClass);
    logs.push(`👑 Nueva clase disponible: ${unlockClass.toUpperCase()}.`);
  }

  // Absorción de esencia
  let newSkills = [...currentRun.skills];
  let newMagics = [...currentRun.magics];
  let learnedAbilityName = '';
  const learnChance = 25 + currentRun.stats.lck * 0.5 + (eDef.isBoss ? 40 : 0);
  if (pct(learnChance)) {
    const candidates: string[] = [];
    if (eDef.learnableSkill && !newSkills.includes(eDef.learnableSkill)) candidates.push(eDef.learnableSkill);
    if (eDef.learnableMagic && !newMagics.includes(eDef.learnableMagic)) candidates.push(eDef.learnableMagic);
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      const ab = ABILITIES.find(a => a.id === chosen);
      if (ab) {
        if (ab.type === 'skill' && newSkills.length < 8) {
          newSkills.push(chosen);
          learnedAbilityName = `⚔ ${ab.name}`;
          logs.push(`✦ ¡Absorbiste la esencia! Aprendiste: ${ab.icon} ${ab.name}`);
        } else if (ab.type === 'magic' && newMagics.length < 8) {
          newMagics.push(chosen);
          learnedAbilityName = `★ ${ab.name}`;
          logs.push(`✦ ¡La magia fluye hacia ti! Aprendiste: ${ab.icon} ${ab.name}`);
        }
      }
    }
  }

  // Experiencia y niveles (máximo 60)
  const expGain = Math.round((10 + currentRun.floor * 0.5) * xpMult * (eDef.isBoss ? 3 : 1));
  let newLevel = currentRun.level;
  let newExp = currentRun.exp + expGain;
  let newExpToNext = currentRun.expToNext;
  const lvlCaps = cls?.caps || {};
  while (newExp >= newExpToNext && newLevel < 60) {
    newExp -= newExpToNext;
    newLevel++;
    newExpToNext = Math.round(20 + newLevel * 8 + newLevel * newLevel * 0.3);
    const bonusStats = ['hp', 'mp', 'atk', 'def', 'mag', 'int', 'spd', 'lck'];
    for (const bs of bonusStats) {
      const cap = (lvlCaps as Record<string, number>)[bs] || 999;
      const gain = bs === 'hp' ? 5 : bs === 'mp' ? 3 : 1;
      if (bs === 'hp') {
        newStats.maxHp = Math.min(cap, newStats.maxHp + gain);
        newStats.hp = Math.min(newStats.maxHp, newStats.hp + gain);
      } else if (bs === 'mp') {
        newStats.maxMp = Math.min(cap, newStats.maxMp + gain);
        newStats.mp = Math.min(newStats.maxMp, newStats.mp + gain);
      } else {
        (newStats as unknown as Record<string, number>)[bs] = Math.min(cap, (newStats[bs as keyof typeof newStats] || 0) + gain);
      }
    }
    logs.push(`⬆ ¡Nivel ${newLevel}! Tus estadísticas mejoran.`);
  }
  if (newLevel >= 60) { newExp = 0; newExpToNext = 1; }

  let updatedRun: RunState = {
    ...currentRun,
    stats: newStats,
    permStats: { ...newStats, hp: newStats.maxHp, mp: newStats.maxMp },
    score: currentRun.score + scoreGain,
    kills: currentRun.kills + 1,
    bossKills: currentRun.bossKills + (eDef.isBoss ? 1 : 0),
    skills: newSkills,
    magics: newMagics,
    level: newLevel,
    exp: newExp,
    expToNext: newExpToNext,
    weapons: weaponFound && currentRun.weapons.length < 5
      ? [...currentRun.weapons, weaponFound]
      : currentRun.weapons,
    gold: currentRun.gold + goldGained,
    sanctity: Math.max(0, currentRun.sanctity - 2),
  };

  // Efectos del arma al matar
  const killWeapon = getWeapon(currentRun);
  if (killWeapon?.effect === 'soulHarvest') {
    updatedRun = { ...updatedRun, stats: { ...updatedRun.stats, mp: Math.min(updatedRun.stats.maxMp, updatedRun.stats.mp + 5) } };
    logs.push('🔮 Báculo Nigromante: +5 MP.');
  }
  if (killWeapon?.effect === 'divine') {
    const heal = Math.round(updatedRun.stats.maxHp * 0.05);
    updatedRun = { ...updatedRun, stats: { ...updatedRun.stats, hp: Math.min(updatedRun.stats.maxHp, updatedRun.stats.hp + heal) } };
    logs.push(`✨ Fragmento de Deidad: +${heal} HP.`);
  }

  // Reliquia por jefe
  let newRelics = updatedRun.relics;
  let discoveredRelicId = '';
  if (eDef.isBoss) {
    const relic = getRelicForFloor(currentRun.floor);
    const withRelic = applyRelic(updatedRun, relic);
    updatedRun = withRelic;
    newRelics = withRelic.relics;
    discoveredRelicId = relic.id;
    logs.push(`🏺 Reliquia obtenida: ${relic.icon} ${relic.name} — ${relic.effectDesc}`);
  }
  void newRelics;

  const discoveredItems = discoveredRelicId && !profile.discoveredItems.includes(discoveredRelicId)
    ? [...profile.discoveredItems, discoveredRelicId]
    : profile.discoveredItems;

  const newProfile: GlobalProfile = {
    ...profile,
    bestiary: newBestiary,
    unlockedClasses: newUnlocked,
    discoveredItems,
  };

  const postData: PostCombatData = {
    enemyName: eDef.name,
    damageTaken: Math.max(0, currentRun.stats.hp - updatedRun.stats.hp),
    statsGained,
    weaponFound,
    learnedAbility: learnedAbilityName || undefined,
    goldGained,
  };

  return { run: updatedRun, profile: newProfile, postData, logs, outro };
}
