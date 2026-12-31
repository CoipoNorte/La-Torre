import { getHungerZone } from '../lib/formulas';
import type { Greed, RunState } from '../types/game';
import { GREED_INFO } from '../data/historia';

export interface SanityZone {
  zone: string;
  color: string;
  negotiationBonus: number;
  penalties: Record<string, number>;
}

export function getSanityZone(sanity: number): SanityZone {
  if (sanity >= 70) return { zone: 'Lúcido', color: 'text-green-400', negotiationBonus: 15, penalties: {} };
  if (sanity >= 40) return { zone: 'Inquieto', color: 'text-amber-300', negotiationBonus: 0, penalties: {} };
  if (sanity >= 20) return { zone: 'Desvariado', color: 'text-orange-400', negotiationBonus: -15, penalties: { atk: -5, mag: -5 } };
  return { zone: 'Enloquecido', color: 'text-red-400', negotiationBonus: -30, penalties: { atk: -10, def: -10, mag: -10, spd: -5 } };
}

export function getSanctityZone(sanctity: number): { zone: string; color: string } {
  if (sanctity >= 70) return { zone: 'Santo', color: 'text-amber-200' };
  if (sanctity >= 40) return { zone: 'Justo', color: 'text-amber-300' };
  if (sanctity >= 15) return { zone: 'Tibio', color: 'text-bone/50' };
  return { zone: 'Manchado', color: 'text-red-400' };
}

/** Codicia del jugador según su clase: los humanoides codician oro. */
export function getGreedForClass(className: string): Greed {
  if (className === 'mago' || className === 'brujo') return 'aliento';
  if (className === 'humano') return 'comida';
  return 'oro';
}

export interface ConditionStatus {
  id: string;
  name: string;
  desc: string;
  tone: 'good' | 'bad' | 'neutral';
}

/** Estados por condición según el porcentaje de cada recurso (Historia). */
export function getConditionStatuses(run: RunState): ConditionStatus[] {
  const out: ConditionStatus[] = [];
  const hunger = getHungerZone(run.hunger);
  out.push({
    id: 'hambre',
    name: hunger.zone,
    desc: `Hambre ${run.hunger}/100.`,
    tone: hunger.zone === 'Cómodo' || hunger.zone === 'Bien alimentado' ? 'good' : hunger.zone === 'Sobrealimentado' ? 'neutral' : 'bad',
  });
  const sanity = getSanityZone(run.sanity);
  out.push({
    id: 'cordura',
    name: sanity.zone,
    desc: `Cordura ${run.sanity}/100. Negociación ${sanity.negotiationBonus >= 0 ? '+' : ''}${sanity.negotiationBonus}.`,
    tone: run.sanity >= 70 ? 'good' : run.sanity >= 40 ? 'neutral' : 'bad',
  });
  const sanctity = getSanctityZone(run.sanctity);
  out.push({
    id: 'santidad',
    name: `Santidad: ${sanctity.zone}`,
    desc: `Santidad ${run.sanctity}/100. Sube al perdonar y dar; baja al matar.`,
    tone: run.sanctity >= 40 ? 'good' : run.sanctity < 15 ? 'bad' : 'neutral',
  });
  const greed = getGreedForClass(run.className);
  const gi = GREED_INFO[greed];
  out.push({
    id: 'codicia',
    name: `${gi.icon} Codicia ${gi.label}`,
    desc: gi.desc,
    tone: 'neutral',
  });
  if (run.energy < 35) {
    out.push({ id: 'cansancio', name: run.energy < 15 ? 'Agotado' : 'Cansado', desc: `Energía ${run.energy}/100.`, tone: 'bad' });
  }
  return out;
}
