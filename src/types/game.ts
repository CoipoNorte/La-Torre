import type { ClassDef } from '../data/classes';
import type { EnemyDef } from '../data/enemies';
import type { WeaponDef, FoodDef, PotionDef, BeverageDef, RelicDef } from '../data/items';
import type { Ability } from '../data/abilities';

export type { ClassDef, EnemyDef, WeaponDef, FoodDef, PotionDef, BeverageDef, RelicDef, Ability };

export interface GameStats {
  hp: number; maxHp: number; mp: number; maxMp: number;
  atk: number; def: number; mag: number; int: number; spd: number; lck: number; mas: number;
}

export type StatKey = 'atk' | 'def' | 'mag' | 'int' | 'spd' | 'lck';

export interface StatusEffect {
  id: string; name: string; turns: number; stat?: string; value?: number;
  /** turn = dura turnos de combate, day = dura días en la torre */
  unit?: 'turn' | 'day';
}

export interface CombatEnemy {
  def: EnemyDef; hp: number; maxHp: number; mp: number; buffs: StatusEffect[];
  name?: string;
}

export type Greed = 'sangre' | 'aliento' | 'oro' | 'comida';
export type GameElement = 'physical' | 'fire' | 'water' | 'holy' | 'dark' | 'poison' | 'arcane' | 'electric' | 'ice' | 'temporal';

export interface SocialState {
  enemyId: string; name: string; greed: Greed;
  tension: number;      // 0..100: más tensión = más probabilidad de atacar
  reason: number;       // 0..100: cuánta razón conserva el habitante
  mood: 'neutral' | 'calm' | 'angry' | 'afraid' | 'pleased';
  log: string[];
  talked: number;       // veces que se intentó hablar
  bribed: number;       // veces que se intentó sobornar
}

export interface PostgameState {
  day: number;
  visitorsServed: number;
  visitorsRejected: number;
  built: string[];
  food: number;
  gold: number;
  blood: number;
  breath: number;
  descended: boolean;
  floor: number;
  pendingVisitor: string | null;
}

export interface RunState {
  className: string; floor: number; day: number;
  stats: GameStats; permStats: GameStats;
  hunger: number; energy: number; sanity: number; gold: number; sanctity: number;
  weapons: WeaponDef[]; equippedWeapon: number;
  foods: FoodDef[]; potions: PotionDef[]; beverages: BeverageDef[];
  score: number; kills: number; bossKills: number;
  consecutiveRests: number; lastFloorRested: boolean;
  buffs: StatusEffect[];
  skills: string[]; magics: string[];
  level: number; exp: number; expToNext: number;
  relics: RelicDef[];
  mode: 'combat' | 'dialogue';
  postgame?: PostgameState;
  ending?: 'sink' | 'leave' | 'remain';
}

export interface HighScore { cls: string; floor: number; day: number; score: number; date: string; }

export interface GameSettings {
  musicEnabled: boolean; sfxEnabled: boolean; musicVol: number; sfxVol: number;
  textSpeed: number; narratorEnabled: boolean; narratorVol: number; narratorRate: number;
  narratorVoice: 'male' | 'female';
}

export interface GlobalProfile {
  unlockedClasses: string[];
  ascendedClasses: string[];
  bestiary: Record<string, { seen: boolean; killed: number }>;
  highScores: HighScore[];
  foundNotes: number[];
  discoveredItems: string[];
  settings: GameSettings;
}

export type Screen = 'start' | 'charSelect' | 'tower' | 'death' | 'victory' | 'bestiary' | 'scores' | 'postgame';

export type Phase = 'arrival' | 'decision' | 'observation' | 'meditation' | 'combat' | 'social' | 'postCombat' | 'rest' | 'itemFound' | 'empty';

export type FloorEventKind = 'altar' | 'espejo' | 'fuente' | 'cadaver' | 'susurro' | 'trampa' | 'niebla' | 'grieta';

export interface PostCombatData {
  enemyName: string;
  damageTaken: number;
  statsGained: Record<string, number>;
  weaponFound?: WeaponDef;
  itemFound?: string;
  learnedAbility?: string;
  goldGained?: number;
}

export interface SocialActionPayload {
  resource?: Greed;
  amount?: number;
}
