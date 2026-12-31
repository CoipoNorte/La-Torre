import { ENEMIES } from '../data/enemies';
import { POSTGAME_BUILDINGS, POSTGAME_ENDINGS, POSTGAME_VISITORS } from '../data/historia';
import type { PostgameState, RunState } from '../types/game';
import { clamp, pct } from './state';

export function initPostgame(run: RunState): PostgameState {
  return {
    day: run.day,
    visitorsServed: 0,
    visitorsRejected: 0,
    built: [],
    food: Math.min(5, run.foods.length) + 2,
    gold: run.gold,
    blood: Math.max(2, Math.floor(run.stats.maxHp * 0.15)),
    breath: Math.max(2, Math.floor(run.stats.maxMp * 0.15)),
    descended: false,
    floor: 100,
    pendingVisitor: null,
  };
}

export function canAfford(pg: PostgameState, cost: Partial<Pick<PostgameState, 'food' | 'gold' | 'blood' | 'breath'>>): boolean {
  return (cost.food || 0) <= pg.food
    && (cost.gold || 0) <= pg.gold
    && (cost.blood || 0) <= pg.blood
    && (cost.breath || 0) <= pg.breath;
}

function pay(pg: PostgameState, cost: Partial<Pick<PostgameState, 'food' | 'gold' | 'blood' | 'breath'>>): PostgameState {
  return {
    ...pg,
    food: pg.food - (cost.food || 0),
    gold: pg.gold - (cost.gold || 0),
    blood: pg.blood - (cost.blood || 0),
    breath: pg.breath - (cost.breath || 0),
  };
}

export interface PostgameResult {
  pg: PostgameState;
  logs: string[];
  ending?: 'sink' | 'leave' | 'remain';
}

export function doPostgameAction(
  pg: PostgameState,
  action: 'await' | 'receive' | 'reject' | 'build' | 'descend' | 'sink' | 'leave',
  payload: { buildingId?: string } = {},
): PostgameResult {
  const logs: string[] = [];
  let next: PostgameState = { ...pg };

  // La sima recibe un goteo de recursos si hay almacén
  if (next.built.includes('almacen') && action !== 'sink' && action !== 'leave') {
    next = { ...next, food: next.food + 1, gold: next.gold + 1 };
  }

  switch (action) {
    case 'await': {
      if (next.pendingVisitor) {
        logs.push('Ya hay un visitante esperando en la sima.');
        return { pg: next, logs };
      }
      const visitor = ENEMIES[Math.floor(Math.random() * ENEMIES.length)];
      const intro = POSTGAME_VISITORS[Math.floor(Math.random() * POSTGAME_VISITORS.length)];
      next = { ...next, pendingVisitor: visitor.id };
      logs.push(intro);
      logs.push(`Llega ${visitor.name} (Piso ${next.floor}).`);
      return { pg: next, logs };
    }
    case 'receive': {
      if (!next.pendingVisitor) return { pg: next, logs: ['No hay nadie a quien recibir.'] };
      const visitor = ENEMIES.find(e => e.id === next.pendingVisitor);
      const vname = visitor?.name || 'el visitante';
      next = { ...next, pendingVisitor: null, visitorsServed: next.visitorsServed + 1, day: next.day + 1 };
      const calm = next.built.includes('fogata') || next.built.includes('altar');
      if (!calm && pct(35)) {
        // El visitante, medio loco, ataca. La trampa o los recursos lo detienen.
        if (next.built.includes('trampa')) {
          logs.push(`${vname} se vuelve violento, pero la trampa de la sima lo detiene. Recuperas 1 de sangre.`);
          next = { ...next, blood: next.blood + 1 };
        } else {
          const lost = 1 + Math.floor(next.floor / 40);
          next = { ...next, blood: next.blood - lost, food: Math.max(0, next.food - 1) };
          logs.push(`${vname} enloquece y ataca. Pierdes ${lost} de sangre y 1 de comida.`);
        }
      } else {
        const gift = 1 + (visitor?.xpMult ? Math.round(visitor.xpMult) : 0);
        next = {
          ...next,
          food: next.food + gift,
          gold: next.gold + 1,
          blood: next.blood + 1,
          breath: next.breath + 1,
        };
        logs.push(`Recibes a ${vname}. Te ofrece recursos: +${gift} comida, +1 oro, +1 sangre, +1 aliento.`);
        if (next.built.includes('fogata')) logs.push('La fogata le devuelve algo de cordura y descansa.');
        if (next.built.includes('altar')) logs.push('El altar le recuerda que aún puede elegir.');
      }
      return { pg: next, logs };
    }
    case 'reject': {
      if (!next.pendingVisitor) return { pg: next, logs: ['No hay nadie a quien rechazar.'] };
      const visitor = ENEMIES.find(e => e.id === next.pendingVisitor);
      logs.push(`Rechazas a ${visitor?.name || 'el visitante'}. Se marcha, o cae. La torre se alimenta igual.`);
      next = { ...next, pendingVisitor: null, visitorsRejected: next.visitorsRejected + 1, day: next.day + 1 };
      return { pg: next, logs };
    }
    case 'build': {
      const b = POSTGAME_BUILDINGS.find(x => x.id === payload.buildingId);
      if (!b) return { pg: next, logs: ['Construcción desconocida.'] };
      if (next.built.includes(b.id)) return { pg: next, logs: ['Ya construiste eso.'] };
      if (!canAfford(next, b.cost)) {
        logs.push(`No tienes recursos para ${b.name}.`);
        return { pg: next, logs };
      }
      next = pay(next, b.cost);
      next = { ...next, built: [...next.built, b.id] };
      logs.push(`Construyes ${b.icon} ${b.name}: ${b.desc}`);
      return { pg: next, logs };
    }
    case 'descend': {
      if (next.floor <= 1) {
        logs.push('Ya estás en el piso 1. Debes decidir: hundirte o salir.');
        return { pg: next, logs };
      }
      if (next.breath < 1 || next.blood < 1) {
        logs.push('No tienes fuerzas para bajar. Recibe visitantes o construye un almacén.');
        return { pg: next, logs };
      }
      next = {
        ...next,
        descended: true,
        floor: Math.max(1, next.floor - 10),
        breath: next.breath - 1,
        blood: next.blood - 1,
        day: next.day + 1,
      };
      logs.push(`Bajas por la torre con lo que traes. Llegas al piso ${next.floor}.`);
      return { pg: next, logs };
    }
    case 'sink': {
      if (next.floor > 1) return { pg: next, logs: ['Solo puedes hundirte en la oscuridad en el piso 1.'] };
      logs.push(POSTGAME_ENDINGS.sink);
      return { pg: next, logs, ending: 'sink' };
    }
    case 'leave': {
      if (next.floor > 1) return { pg: next, logs: ['Primero debes bajar hasta el piso 1.'] };
      logs.push(POSTGAME_ENDINGS.leave);
      return { pg: next, logs, ending: 'leave' };
    }
  }
}

export function postgameSupplySummary(pg: PostgameState): string {
  return `Comida ${clamp(pg.food, 0, 999)} · Oro ${pg.gold} · Sangre ${pg.blood} · Aliento ${pg.breath}`;
}
