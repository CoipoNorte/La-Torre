import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ENEMIES, getBossForFloor, getEnemiesForFloor,
} from '../data/enemies';
import {
  WEAPONS, POTIONS, FOODS, getWeaponForFloor, getFoodForFloor, getPotionForFloor, getBeverageForFloor,
} from '../data/items';
import { ABILITIES, CLASS_ATTACKS, getClassAbility } from '../data/abilities';
import {
  getFloorText, pick, COMBAT_INTROS, MEDITATION_TEXTS,
} from '../data/narrative';
import { FOUND_NOTES, WALL_INSCRIPTIONS } from '../data/notes';
import {
  BODY_PARTS, GREED_INFO, POSTGAME_INTRO,
} from '../data/historia';
import type {
  CombatEnemy, EnemyDef, FloorEventKind, GameSettings, GlobalProfile,
  Phase, PostCombatData, RunState, Screen, SocialActionPayload, SocialState, StatusEffect,
} from '../types/game';
import { calcDamage, calcMagicDamage, rollCrit, rollDodge } from '../lib/formulas';
import {
  initAudio, sfxHit, sfxMagic, sfxDamage, sfxHeal, sfxLevelUp, sfxDeath, sfxBossWarning,
  sfxEat, sfxSwap, sfxAmbush, sfxObserve, sfxMeditate, sfxClick, setMusicState,
  setSfxEnabled, setMusicEnabled, setMusicVolume, setSfxVolume, stopMusic,
} from '../lib/audio';
import {
  speak, setNarratorEnabled, setNarratorVolume, setNarratorRate, setNarratorVoice,
} from '../lib/narrator';
import {
  DEFAULT_PROFILE, loadProfile, loadRun, persistProfile, persistRun, clearRun, discoverItem, recordFoundNote,
} from '../game/profile';
import {
  clamp, pct, getClass, getWeapon, getEffectiveStats, newRun, useItemOutsideCombat, canAddItem,
} from '../game/state';
import {
  advanceFloorState, restAtBonfire, rollFloorEvent, computeAmbushChances, rollAmbush, rollObservation,
} from '../game/exploration';
import {
  enemyStat, getBodyPart, abilityElement, weaponElement, elementMultiplier, createCombatEnemy,
  enemySignatureAbility, computeKillRewards,
} from '../game/combat';
import { createSocialState, doSocialAction, canNegotiate, getBribeDemand, getEnemyGreed } from '../game/social';
import { initPostgame, doPostgameAction } from '../game/postgame';

export function useGame() {
  const [screen, setScreen] = useState<Screen>('start');
  const [profile, setProfile] = useState<GlobalProfile>(DEFAULT_PROFILE);
  const [run, setRun] = useState<RunState | null>(null);
  const [phase, setPhase] = useState<Phase>('arrival');
  const [enemy, setEnemy] = useState<CombatEnemy | null>(null);
  const [social, setSocial] = useState<SocialState | null>(null);
  const [floorText, setFloorText] = useState('');
  const [combatLog, setCombatLog] = useState<string[]>([]);
  const [ambushState, setAmbushState] = useState<'none' | 'player' | 'enemy'>('none');
  const [ambushTurns, setAmbushTurns] = useState(0);
  const [playerTurn, setPlayerTurn] = useState(true);
  const [defending, setDefending] = useState(false);
  const [meditationBuff, setMeditationBuff] = useState(false);
  const [postCombatData, setPostCombatData] = useState<PostCombatData | null>(null);
  const [floatDmg, setFloatDmg] = useState<{ id: number; val: string; crit: boolean; side: 'enemy' | 'player' } | null>(null);
  const [shakeEnemy, setShakeEnemy] = useState(false);
  const [shakePlayer, setShakePlayer] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const [enemyLunge, setEnemyLunge] = useState(false);
  const [floorEvent, setFloorEvent] = useState<FloorEventKind | null>(null);
  const [audioStarted, setAudioStarted] = useState(false);

  const runRef = useRef<RunState | null>(null);
  const profileRef = useRef<GlobalProfile>(DEFAULT_PROFILE);
  const usedPassivesRef = useRef<string[]>([]);
  const floatId = useRef(0);

  const commitRun = useCallback((next: RunState | null) => {
    runRef.current = next;
    setRun(next);
    if (next) void persistRun(next);
    else void clearRun();
  }, []);

  const commitProfile = useCallback((next: GlobalProfile) => {
    profileRef.current = next;
    setProfile(next);
    void persistProfile(next);
  }, []);

  const addLog = useCallback((msg: string) => {
    setCombatLog(prev => [...prev.slice(-60), msg]);
  }, []);

  const showFloat = useCallback((val: string, crit: boolean, side: 'enemy' | 'player') => {
    floatId.current++;
    const id = floatId.current;
    setFloatDmg({ id, val, crit, side });
    setTimeout(() => setFloatDmg(cur => (cur && cur.id === id ? null : cur)), 850);
  }, []);

  // Carga inicial
  useEffect(() => {
    loadProfile().then(p => {
      if (p) {
        const merged: GlobalProfile = { ...DEFAULT_PROFILE, ...p, settings: { ...DEFAULT_PROFILE.settings, ...p.settings } };
        profileRef.current = merged;
        setProfile(merged);
      }
    });
    loadRun().then(r => {
      if (r) {
        runRef.current = r;
        setRun(r);
      }
    });
  }, []);

  // Audio
  const startAudio = useCallback(() => {
    if (audioStarted) return;
    initAudio();
    setAudioStarted(true);
    const st = profileRef.current.settings;
    setSfxEnabled(st.sfxEnabled);
    setMusicEnabled(st.musicEnabled);
    setMusicVolume(st.musicVol);
    setSfxVolume(st.sfxVol);
    setNarratorEnabled(st.narratorEnabled);
    setNarratorVolume(st.narratorVol);
    setNarratorRate(st.narratorRate);
    setNarratorVoice(st.narratorVoice);
  }, [audioStarted]);

  useEffect(() => {
    if (!audioStarted) return;
    if (screen === 'start') setMusicState('menu');
    else if (screen === 'death') setMusicState('death');
    else if (screen === 'victory' || screen === 'postgame') setMusicState('victory');
    else if (screen === 'tower') {
      if (phase === 'combat' || phase === 'social') {
        if (enemy?.def.isBoss) setMusicState('boss');
        else setMusicState('combat');
      } else if (phase === 'rest') setMusicState('rest');
      else setMusicState('explore');
    }
  }, [screen, phase, enemy?.def.isBoss, audioStarted]);

  const updateSettings = useCallback((partial: Partial<GameSettings>) => {
    const next: GlobalProfile = { ...profileRef.current, settings: { ...profileRef.current.settings, ...partial } };
    if (partial.musicEnabled !== undefined) setMusicEnabled(partial.musicEnabled);
    if (partial.sfxEnabled !== undefined) setSfxEnabled(partial.sfxEnabled);
    if (partial.musicVol !== undefined) setMusicVolume(partial.musicVol);
    if (partial.sfxVol !== undefined) setSfxVolume(partial.sfxVol);
    if (partial.narratorEnabled !== undefined) setNarratorEnabled(partial.narratorEnabled);
    if (partial.narratorVol !== undefined) setNarratorVolume(partial.narratorVol);
    if (partial.narratorRate !== undefined) setNarratorRate(partial.narratorRate);
    if (partial.narratorVoice !== undefined) setNarratorVoice(partial.narratorVoice);
    commitProfile(next);
  }, [commitProfile]);

  // ==================== INICIO / CONTINUAR ====================
  const buildFloorText = (r: RunState) => {
    let text = getFloorText(r.floor);
    if (pct(10)) text += '\n\nInscripción en la pared:\n"' + pick(WALL_INSCRIPTIONS) + '"';
    return text;
  };

  const enterFloor = useCallback((r: RunState) => {
    runRef.current = r;
    setRun(r);
    const text = buildFloorText(r);
    setFloorText(text);
    speak(text);
    setPhase('arrival');
    setCombatLog([]);
    setMeditationBuff(false);
    setDefending(false);
    setPostCombatData(null);
    setEnemy(null);
    setSocial(null);
    setAmbushState('none');
    setAmbushTurns(0);
    setFloorEvent(null);
  }, []);

  const startNewGame = useCallback((classId: string) => {
    const r = newRun(classId);
    const ids = [r.weapons[0]?.id, ...r.foods.map(f => f.id), ...r.potions.map(p => p.id)].filter(Boolean) as string[];
    let prof = profileRef.current;
    for (const id of ids) prof = discoverItem(prof, id);
    commitProfile(prof);
    commitRun(r);
    setScreen('tower');
    enterFloor(r);
  }, [commitProfile, commitRun, enterFloor]);

  const continueGame = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    if (r.postgame) {
      setScreen('postgame');
      return;
    }
    setScreen('tower');
    enterFloor(r);
  }, [enterFloor]);

  // ==================== NOTAS ====================
  const tryFindNote = useCallback(() => {
    const prof = profileRef.current;
    const available = FOUND_NOTES.map((_, i) => i).filter(i => !prof.foundNotes.includes(i));
    if (available.length === 0) return;
    const idx = available[Math.floor(Math.random() * available.length)];
    addLog(`📜 Encuentras una nota: "${FOUND_NOTES[idx].slice(0, 50)}..."`);
    commitProfile(recordFoundNote(prof, idx));
  }, [addLog, commitProfile]);

  // ==================== EXPLORACIÓN ====================
  const resolveAmbush = useCallback((
    playerChance: number, enemyChance: number,
    then: (ambush: 'none' | 'player' | 'enemy', turns: number) => void,
  ) => {
    const r = runRef.current;
    if (!r) return;
    const res = rollAmbush(playerChance, enemyChance, r);
    setAmbushState(res.state);
    setAmbushTurns(res.turns);
    if (res.state === 'player') { addLog('⚔ ¡EMBOSCADA! El enemigo no te ha visto llegar.'); sfxAmbush(); }
    else if (res.state === 'enemy') { addLog('💀 ¡EMBOSCADO! Algo te ataca desde las sombras.'); sfxAmbush(); }
    then(res.state, res.turns);
  }, [addLog]);

  const startEncounter = useCallback((stronger = false, ambushOverride?: { state: 'none' | 'player' | 'enemy'; turns: number }) => {
    const r = runRef.current;
    if (!r) return;
    const isBossFloor = r.floor % 10 === 0;
    let eDef: EnemyDef;
    if (isBossFloor) {
      const boss = getBossForFloor(r.floor) || getEnemiesForFloor(r.floor)[0] || ENEMIES[0];
      eDef = boss;
    } else {
      const pool = getEnemiesForFloor(r.floor);
      eDef = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : ENEMIES[Math.floor(Math.random() * ENEMIES.length)];
    }
    const ambush = isBossFloor ? { state: 'none' as const, turns: 0 } : (ambushOverride || { state: ambushState, turns: ambushTurns });
    if (isBossFloor) { setAmbushState('none'); setAmbushTurns(0); }

    const ce = createCombatEnemy(eDef, r.floor, r.level, { isBossFloor, meditationBuff, stronger });
    if (meditationBuff) addLog('🧘 Tu mente preparada corta la tensión del encuentro.');

    setEnemy(ce);
    const introText = pick(ce.def.intros?.length ? ce.def.intros : COMBAT_INTROS);
    addLog(`— ${introText} —`);
    addLog(`${ce.def.isBoss ? '👑 JEFE: ' : ''}${ce.def.name} aparece! (HP: ${ce.hp})`);
    addLog(`Codicia: ${GREED_INFO[getEnemyGreed(ce.def)].label}.`);
    speak(introText);

    const prof = profileRef.current;
    const nb = { ...prof.bestiary };
    if (!nb[ce.def.id]) nb[ce.def.id] = { seen: true, killed: 0 };
    else nb[ce.def.id] = { ...nb[ce.def.id], seen: true };
    commitProfile({ ...prof, bestiary: nb });

    setPhase('combat');
    setSocial(null);
    setDefending(false);
    setPlayerTurn(false);
    usedPassivesRef.current = [];

    const currentSpd = getEffectiveStats(r).spd;
    if (ambush.state === 'enemy') {
      setTimeout(() => doEnemyTurn(ce, r), 800);
    } else if (ambush.state === 'player') {
      setPlayerTurn(true);
    } else if (currentSpd >= ce.def.spd) {
      setPlayerTurn(true);
    } else {
      addLog(`⚡ ${ce.def.name} es más veloz (${ce.def.spd} vs ${currentSpd} SPD) y toma la iniciativa!`);
      setTimeout(() => doEnemyTurn(ce, r), 800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, ambushState, ambushTurns, commitProfile, meditationBuff]);

  const findItem = useCallback((lurking = false) => {
    const r = runRef.current;
    if (!r) return;
    const w = getWeaponForFloor(r.floor, r.stats.lck);
    setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {}, weaponFound: w, itemFound: `Encontraste: ${w.name}` });
    if (r.weapons.length < 5) {
      commitRun({ ...r, weapons: [...r.weapons, w], score: r.score + 20 });
      addLog(`🗡 Recogiste: ${w.name}`);
      commitProfile(discoverItem(profileRef.current, w.id));
    } else {
      addLog(`⚠ Mochila llena (${r.weapons.length}/5). Arma ignorada: ${w.name} (ATK+${w.atk}).`);
    }
    if (lurking) {
      addLog('👁 Al tomarlo... no estabas solo.');
      setTimeout(() => resolveAmbush(20, 45, (a, t) => startEncounter(false, { state: a, turns: t })), 1200);
    } else {
      setPhase('itemFound');
    }
  }, [addLog, commitProfile, commitRun, resolveAmbush, startEncounter]);

  const findFood = useCallback((lurking = false) => {
    const r = runRef.current;
    if (!r) return;
    if (Math.random() < 0.35) {
      const bev = getBeverageForFloor(r.floor);
      if (canAddItem(r.beverages, bev)) commitRun({ ...r, beverages: [...r.beverages, bev], score: r.score + 10 });
      addLog(`🥤 Encontraste: ${bev.name}`);
      commitProfile(discoverItem(profileRef.current, bev.id));
      if (lurking) {
        addLog('👁 El olor no solo te atrajo a ti.');
        setTimeout(() => resolveAmbush(20, 45, (a, t) => startEncounter(false, { state: a, turns: t })), 1200);
      } else {
        setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {}, itemFound: `Encontraste: ${bev.name}` });
        setPhase('itemFound');
      }
      return;
    }
    const f = getFoodForFloor(r.floor, r.stats.lck);
    if (canAddItem(r.foods, f)) commitRun({ ...r, foods: [...r.foods, f], score: r.score + 10 });
    else addLog('⚠ Mochila llena.');
    addLog(`🍖 Encontraste: ${f.name}`);
    commitProfile(discoverItem(profileRef.current, f.id));
    if (lurking) {
      addLog('👁 El olor no solo te atrajo a ti.');
      setTimeout(() => resolveAmbush(20, 45, (a, t) => startEncounter(false, { state: a, turns: t })), 1200);
    } else {
      setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {}, itemFound: `Encontraste: ${f.name}` });
      setPhase('itemFound');
    }
  }, [addLog, commitProfile, commitRun, resolveAmbush, startEncounter]);

  const findPotion = useCallback((withEnemy = false) => {
    const r = runRef.current;
    if (!r) return;
    const p = getPotionForFloor(r.floor);
    if (canAddItem(r.potions, p)) commitRun({ ...r, potions: [...r.potions, p], score: r.score + 15 });
    addLog(`🧪 Encontraste: ${p.name}`);
    commitProfile(discoverItem(profileRef.current, p.id));
    if (withEnemy) {
      addLog('⚔ Pero algo lo custodiaba.');
      setTimeout(() => resolveAmbush(35, 20, (a, t) => startEncounter(false, { state: a, turns: t })), 1200);
    } else {
      setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {}, itemFound: `Encontraste: ${p.name}` });
      setPhase('itemFound');
    }
  }, [addLog, commitProfile, commitRun, resolveAmbush, startEncounter]);

  const doFloorDecision = useCallback((choice: 'advance' | 'observe' | 'meditate') => {
    const r = runRef.current;
    if (!r) return;
    sfxClick();

    const event = rollFloorEvent(r);
    if (event) { setFloorEvent(event); return; }

    if (choice === 'advance') {
      if (pct(3)) tryFindNote();
      const ch = computeAmbushChances(r, 'advance');
      resolveAmbush(ch.playerAmbush, ch.enemyAmbush, (a, t) => startEncounter(false, { state: a, turns: t }));
      return;
    }

    if (choice === 'observe') {
      if (r.energy < 6) { addLog('⚠ No tienes suficiente energía para observar (6◈).'); return; }
      sfxObserve();
      commitRun({ ...r, energy: r.energy - 6 });
      setPhase('observation');
      const res = rollObservation(r);
      addLog(res.text);
      if (res.kind === 'found_enemy') {
        const lckDef = r.stats.lck * 0.35;
        setTimeout(() => resolveAmbush(50, 4 - lckDef * 0.2, (a, t) => startEncounter(false, { state: a, turns: t })), 900);
      } else if (res.kind === 'found_item') findItem(res.lurking);
      else if (res.kind === 'found_food') findFood(res.lurking);
      else if (res.kind === 'potion_enemy') findPotion(true);
      else if (res.kind === 'empty') { if (pct(50)) tryFindNote(); setPhase('empty'); }
      else if (res.kind === 'hidden_enemy') {
        setAmbushState('player'); setAmbushTurns(2);
        setTimeout(() => startEncounter(true, { state: 'player', turns: 2 }), 900);
      } else {
        setAmbushState('enemy'); setAmbushTurns(1);
        setTimeout(() => startEncounter(false, { state: 'enemy', turns: 1 }), 900);
      }
      return;
    }

    // meditar
    if (r.hunger < 10) { addLog('⚠ Demasiada hambre para meditar (10▣).'); return; }
    if (r.energy < 5) { addLog('⚠ Demasiado cansado para meditar (5◈).'); return; }
    sfxMeditate();
    setMeditationBuff(true);
    const medText = pick(MEDITATION_TEXTS);
    addLog(medText);
    speak(medText);
    commitRun({ ...r, hunger: clamp(r.hunger - 4, 0, 100), energy: clamp(r.energy - 4, 0, 100), sanity: clamp(r.sanity + 3, 0, 100) });
    setPhase('meditation');
    const ch = computeAmbushChances(r, 'meditate');
    setTimeout(() => resolveAmbush(ch.playerAmbush, ch.enemyAmbush, (a, t) => startEncounter(false, { state: a, turns: t })), 1500);
  }, [addLog, commitRun, findFood, findItem, findPotion, resolveAmbush, startEncounter, tryFindNote]);

  // ==================== EVENTOS DE PISO ====================
  const resolveFloorEvent = useCallback((kind: FloorEventKind, choice: string) => {
    const r = runRef.current;
    if (!r) return;
    let next = r;
    const finish = () => { setFloorEvent(null); startEncounter(false); };

    if (kind === 'altar') {
      if (choice === 'touch') {
        const roll = Math.random();
        if (roll < 0.4) {
          const h = Math.round(r.stats.maxHp * 0.15);
          next = { ...r, stats: { ...r.stats, hp: Math.min(r.stats.maxHp, r.stats.hp + h) } };
          addLog('✨ El altar te bendice: recuperas HP.');
        } else if (roll < 0.7) {
          next = { ...r, stats: { ...r.stats, hp: Math.max(1, r.stats.hp - 10) } };
          addLog('💔 El altar exige sangre: pierdes 10 HP.');
        } else {
          next = { ...r, stats: { ...r.stats, mag: r.stats.mag + 3 } };
          addLog('🔮 El altar otorga poder: +3 MAG.');
        }
        commitRun(next);
      } else addLog('Pasas de largo el altar.');
      finish();
      return;
    }
    if (kind === 'espejo') {
      if (choice === 'look') {
        commitRun({ ...r, stats: { ...r.stats, int: r.stats.int + 3 } });
        addLog('🪞 El espejo te revela secretos: +3 INT.');
      } else addLog('Le das la espalda a tus reflejos.');
      finish();
      return;
    }
    if (kind === 'fuente') {
      if (choice === 'drink') {
        let buffs = r.buffs;
        if (pct(30)) { buffs = [...buffs, { id: 'poison', name: 'PSN', turns: 3, stat: 'hp', value: -4 }]; addLog('🤢 El agua estaba contaminada.'); }
        else addLog('🥤 El agua refresca tu cuerpo.');
        commitRun({ ...r, hunger: clamp(r.hunger + 15, 0, 100), energy: clamp(r.energy + 15, 0, 100), buffs });
      } else addLog('Mantienes el autocontrol.');
      finish();
      return;
    }
    if (kind === 'cadaver') {
      setFloorEvent(null);
      if (pct(50)) findPotion(); else findFood();
      return;
    }
    if (kind === 'susurro') {
      commitRun({ ...r, sanctity: clamp(r.sanctity + 3, 0, 100), sanity: clamp(r.sanity - 3, 0, 100) });
      addLog('👁 La verdad resuena en tu mente.');
      finish();
      return;
    }
    if (kind === 'trampa') {
      if (pct(40 + r.stats.spd * 2)) {
        addLog('⚡ Esquivas la trampa en el último momento.');
        commitRun({ ...r, buffs: [...r.buffs, { id: 'alert', name: 'ALR↑', turns: 3, stat: 'spd', value: 3 }] });
      } else {
        const dmg = Math.round(r.stats.maxHp * 0.15);
        commitRun({ ...r, stats: { ...r.stats, hp: Math.max(1, r.stats.hp - dmg) } });
        addLog(`💥 ¡La trampa te golpea! -${dmg} HP.`);
      }
      finish();
      return;
    }
    if (kind === 'niebla') {
      if (choice === 'walk') {
        addLog('🌫️ Avanzas a ciegas por la niebla.');
        commitRun({ ...r, buffs: [...r.buffs, { id: 'fog', name: 'NIB↓', turns: 3, stat: 'spd', value: -5 }] });
        setAmbushState('enemy'); setAmbushTurns(1);
        setFloorEvent(null);
        startEncounter(false, { state: 'enemy', turns: 1 });
      } else {
        if (r.energy >= 4) { commitRun({ ...r, energy: r.energy - 4 }); addLog('👁 Esperas a que la niebla se disipe. -4 energía.'); }
        else addLog('⚠ Sin energía para esperar.');
        finish();
      }
      return;
    }
    if (kind === 'grieta') {
      if (choice === 'touch') {
        const roll = Math.random();
        if (roll < 0.3) {
          commitRun({ ...r, stats: { ...r.stats, mag: r.stats.mag + 5, maxMp: r.stats.maxMp + 10, mp: Math.min(r.stats.maxMp + 10, r.stats.mp + 10) } });
          addLog('🔮 ¡La grieta te otorga poder! +5 MAG, +10 MP.');
          speak('La energía oscura fluye por tus venas.');
        } else if (roll < 0.6) {
          const dmg = Math.round(r.stats.maxHp * 0.2);
          commitRun({ ...r, stats: { ...r.stats, hp: Math.max(1, r.stats.hp - dmg) }, buffs: [...r.buffs, { id: 'darkmark', name: 'OSC☠', turns: 5, stat: 'def', value: -3 }] });
          addLog(`💀 ¡La grieta te maldice! -${dmg} HP, -3 DEF por 5t.`);
        } else {
          commitRun({ ...r, stats: { ...r.stats, atk: r.stats.atk + 3 }, buffs: [...r.buffs, { id: 'darkpower', name: 'OSC⚔', turns: 5, stat: 'atk', value: 5 }] });
          addLog('⚔ La oscuridad te fortalece. +3 ATK perm, +5 ATK 5t.');
        }
      } else addLog('Ignoras la grieta. La prudencia tiene su valor.');
      finish();
    }
  }, [addLog, commitRun, findFood, findPotion, startEncounter]);

  // ==================== HOGUERA / OBJETOS ====================
  const doRest = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    const res = restAtBonfire(r);
    commitRun(res.run);
    setPhase('rest');
    const info: string[] = [];
    if (res.hpGain > 0) info.push(`+${res.hpGain} HP`);
    if (res.mpGain > 0) info.push(`+${res.mpGain} MP`);
    info.push(`+${res.sanityGain} Cordura`);
    addLog(`🏕️ Descansas en una hoguera. ${info.join(', ')}. Pasa un día: la torre se vuelve más violenta.`);
    speak(res.text);
  }, [addLog, commitRun]);

  const useOutsideItem = useCallback((kind: 'potion' | 'food' | 'beverage', idx: number) => {
    const r = runRef.current;
    if (!r) return;
    const res = useItemOutsideCombat(r, kind, idx);
    if (!res.log) return;
    commitRun(res.run);
    addLog(res.log);
    if (res.sound === 'eat') sfxEat();
    else if (res.sound === 'heal') sfxHeal();
  }, [addLog, commitRun]);

  // ==================== COMBATE ====================
  const doCombatAction = useCallback((
    action: string,
    payload?: { abilityId?: string; itemIdx?: number; itemKind?: 'potion' | 'food' | 'beverage'; weaponIdx?: number; specialEffect?: string; bodyPart?: string },
  ) => {
    const baseRun = runRef.current;
    const baseEnemy = enemy;
    if (!baseRun || !baseEnemy || !playerTurn) return;
    const s = getEffectiveStats(baseRun);
    setPlayerTurn(false);

    let newRun: RunState = { ...baseRun };
    let newEnemy: CombatEnemy = { ...baseEnemy, buffs: [...baseEnemy.buffs] };
    const turnLog: string[] = [];
    const log = (m: string) => turnLog.push(m);

    const isCrit = rollCrit(s.lck, meditationBuff ? 15 : 0);
    const eDef = baseEnemy.def;
    const flushAndReturn = () => {
      for (const l of turnLog) addLog(l);
      setEnemy(newEnemy);
      commitRun(newRun);
      setPlayerTurn(true);
    };

    const applyElement = (element: ReturnType<typeof weaponElement>, dmg: number) => {
      const em = elementMultiplier(newEnemy.def, element);
      const total = Math.max(1, Math.round(dmg * em.value));
      if (em.label === 'weak') log('✨ ¡Debilidad elemental! Daño ×1.5.');
      if (em.label === 'resist') log(`🛡 El enemigo resiste ${element}. Daño ×0.75.`);
      if (element === 'electric' && pct(25)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('⚡ ¡Electro paraliza al enemigo!'); }
      if (element === 'ice' && pct(30)) { newEnemy.buffs.push({ id: 'slow', name: 'SLW', turns: 2, stat: 'spd', value: -Math.round(enemyStat(newEnemy, 'spd') * 0.25) }); log('❄️ ¡Hielo ralentiza al enemigo!'); }
      if (element === 'temporal') {
        if (pct(50)) { newEnemy.buffs.push({ id: 'temporal_fast', name: 'TMP↑', turns: 2, stat: 'spd', value: Math.round(enemyStat(newEnemy, 'spd') * 0.2) }); log('⏳ El tiempo se acelera alrededor del enemigo.'); }
        else { newEnemy.buffs.push({ id: 'temporal_slow', name: 'TMP↓', turns: 2, stat: 'spd', value: -Math.round(enemyStat(newEnemy, 'spd') * 0.2) }); log('⏳ El tiempo se retrasa para el enemigo.'); }
      }
      return total;
    };

    switch (action) {
      case 'attack': {
        const atkName = CLASS_ATTACKS[baseRun.className]?.name || 'Atacar';
        const w = getWeapon(baseRun);
        const part = getBodyPart(payload?.bodyPart || 'torso');
        if (part.hitPenalty > 0 && pct(part.hitPenalty)) {
          log(`🎯 Apuntas a ${part.name}... y fallas el golpe.`);
          break;
        }
        if (rollDodge(enemyStat(newEnemy, 'spd'), s.spd)) {
          log(`El enemigo esquiva tu ${atkName}!`);
          break;
        }
        let mult = (ambushState === 'player' && ambushTurns > 0 ? 1.5 : 1) * part.damageMult;
        let effDef = enemyStat(newEnemy, 'def');
        let extraLog = '';
        if (w) {
          if (w.effect === 'cursedBlade') mult *= 1.4;
          if (w.effect === 'shadowStrike' && ambushState === 'player' && ambushTurns > 0) mult *= 1.2;
          if (w.effect === 'execute' && newEnemy.hp < newEnemy.maxHp * 0.25) mult *= 1.3;
          if (w.effect === 'eternal') mult *= 1 + baseRun.floor * 0.01;
          if (w.effect === 'divine') mult *= 1.3;
          if (w.effect === 'phaseStrike') effDef = Math.round(effDef * 0.7);
          if (w.effect === 'dragonPierce' && newEnemy.def.isBoss) effDef = Math.round(effDef * 0.5);
          if (w.effect === 'holy' && ['vampiro', 'zombie', 'clerigo_falso', 'paladin_oscuro', 'guerrero_oscuro', 'brujo_oscuro', 'serafin', 'falsa_deidad', 'lucifer', 'demonio', 'espectro', 'licantropo'].includes(newEnemy.def.id)) mult *= 1.5;
          if (w.effect === 'sacrifice' && !usedPassivesRef.current.includes('weaponSacrifice')) {
            usedPassivesRef.current.push('weaponSacrifice');
            mult *= 2;
            const lost = Math.max(1, Math.round(newRun.stats.maxHp * 0.2));
            const newMax = Math.max(1, newRun.stats.maxHp - lost);
            newRun.stats = { ...newRun.stats, maxHp: newMax, hp: Math.min(newRun.stats.hp, newMax) };
            extraLog = ` 🩸 La espada devora ${lost} HP máximo.`;
          }
        }
        let dmg = calcDamage(s.atk, effDef, 0, isCrit, mult);
        dmg = applyElement(weaponElement(baseRun), dmg);
        newEnemy.hp -= dmg;
        log(`⚔ ${atkName} → ${part.name}: ${dmg} daño${isCrit ? ' ¡CRÍTICO!' : ''}${extraLog}`);
        if (part.effect === 'stun' && pct(25)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 ¡Golpe en la cabeza: aturdido!'); }
        if (part.effect === 'weakenAtk') { newEnemy.buffs.push({ id: 'weaken_atk', name: 'ATK↓', turns: 2, stat: 'atk', value: -Math.max(1, Math.round(newEnemy.def.atk * 0.15)) }); log('💪 Golpe en los brazos: su fuerza baja.'); }
        if (part.effect === 'slow') { newEnemy.buffs.push({ id: 'slow', name: 'SLW', turns: 2, stat: 'spd', value: -Math.max(1, Math.round(newEnemy.def.spd * 0.25)) }); log('🦵 Golpe en las piernas: su velocidad baja.'); }
        sfxHit();
        showFloat(String(dmg), isCrit, 'enemy');
        setShakeEnemy(true);
        setTimeout(() => setShakeEnemy(false), 300);

        if (w?.effect) {
          if (w.effect === 'cursedBlade') { newRun.stats = { ...newRun.stats, hp: newRun.stats.hp - 3 }; log('🩸 La espada maldita te drena 3 HP.'); }
          if (w.effect === 'bleed' && pct(15)) { newEnemy.buffs.push({ id: 'bleed', name: 'BLD', turns: 3, stat: 'hp', value: -5 }); log('🩸 ¡Sangrado!'); }
          if (w.effect === 'burn' && pct(10)) { newEnemy.buffs.push({ id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -6 }); log('🔥 ¡Quemadura!'); }
          if (w.effect === 'stun' && pct(15)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 ¡Aturdido!'); }
          if (w.effect === 'poison' && pct(25)) { newEnemy.buffs.push({ id: 'poison', name: 'PSN', turns: 3, stat: 'hp', value: -5 }); log('☠ ¡Envenenado!'); }
          if (w.effect === 'mpDrain') { const steal = Math.min(newEnemy.mp, 3); newEnemy.mp -= steal; newRun.stats = { ...newRun.stats, mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + steal) }; if (steal > 0) log(`💎 Robas ${steal} MP.`); }
          if (w.effect === 'doublecast' && pct(25)) { const ex = Math.max(1, Math.round(dmg * 0.5)); newEnemy.hp -= ex; log(`✨ Doble lanzamiento: +${ex} daño.`); }
          if (w.effect === 'void' && !usedPassivesRef.current.includes('weaponVoid')) {
            usedPassivesRef.current.push('weaponVoid');
            if (newEnemy.buffs.length > 0) { const removed = newEnemy.buffs.shift(); log(`🕳 El Vacío borra ${removed?.name || 'un efecto'}.`); }
            else log('🕳 El Vacío no encuentra nada que borrar.');
          }
        }
        if (w?.selfHarm && !['cursedBlade', 'sacrifice', 'doublecast', 'void'].includes(w.effect || '')) {
          newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - 2) };
          log('🩸 El arma te drena 2 HP.');
        }
        const cls = getClass(baseRun.className);
        if (cls && baseRun.stats.mas >= 50 && cls.id === 'guerrero') {
          const heal = Math.round(dmg * 0.15);
          newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + heal) };
          log(`💚 Sed de Sangre cura ${heal} HP.`);
        }
        break;
      }

      case 'defend': {
        setDefending(true);
        log('🛡 Te pones en guardia. DEF +50% este turno.');
        break;
      }

      case 'ability': {
        const ab = ABILITIES.find(a => a.id === payload?.abilityId);
        if (!ab) { setPlayerTurn(true); return; }
        const cType = ab.costType || 'mp';
        const pactIdx = newRun.buffs.findIndex(b => b.id === 'bloodPact');
        if (cType === 'mp' && ab.cost > 0) {
          if (pactIdx >= 0 && ab.type === 'magic') {
            newRun.buffs = newRun.buffs.filter((_, i) => i !== pactIdx);
            log('🩸 Pacto de Sangre: el hechizo no consume MP.');
          } else {
            if (newRun.stats.mp < ab.cost) {
              log(`⚠ MP insuficiente para ${ab.name} (${ab.cost} MP).`);
              for (const l of turnLog) addLog(l);
              setPlayerTurn(true);
              return;
            }
            newRun.stats = { ...newRun.stats, mp: newRun.stats.mp - ab.cost };
          }
        } else if (cType === 'hp' && ab.cost > 0) {
          const hpCost = Math.round(newRun.stats.maxHp * ab.cost / 100);
          newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) };
          log(`💔 ${ab.name} cuesta ${hpCost} HP.`);
        }

        if (ab.effect === 'flee') {
          if (eDef.isBoss) { log('⚠ No puedes huir de un jefe.'); flushAndReturn(); return; }
          const fleeChance = 40 + (s.spd - eDef.spd) * 3 + s.lck;
          if (pct(Math.min(90, Math.max(15, fleeChance)))) {
            log('💨 ¡Huyes exitosamente!');
            speak('Huyes del combate.');
            for (const l of turnLog) addLog(l);
            commitRun(newRun); setEnemy(null); setPhase('postCombat');
            setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {} });
            return;
          }
          log('❌ ¡No puedes escapar! El enemigo te bloquea.');
          break;
        }
        if (ab.effect === 'guard') {
          setDefending(true);
          log('🛡️ Guardia: DEF +50% este turno.');
          if (pct(20)) log('⚔ ¡Contraataque listo!');
          break;
        }
        if (ab.effect === 'steal') {
          if (eDef.isBoss) { log('⚠ No se puede robar a un jefe.'); break; }
          const stealChance = 35 + s.lck * 1.5 + s.spd * 0.5;
          if (pct(Math.min(80, stealChance))) {
            const f = getFoodForFloor(baseRun.floor, s.lck);
            if (canAddItem(newRun.foods, f)) newRun.foods = [...newRun.foods, f];
            log(`🤏 ¡Robaste ${f.name}!`);
          } else log('🤏 Fallas al intentar robar.');
          break;
        }
        if (ab.effect === 'consecrate') {
          newRun.buffs = [...newRun.buffs, { id: 'consecrate_heal', name: 'CSG+', turns: 5, stat: 'hp', value: Math.round(newRun.stats.maxHp * 0.03) }];
          newEnemy.buffs.push({ id: 'consecrate_dmg', name: 'CSG☠', turns: 5, stat: 'hp', value: -Math.round(newEnemy.maxHp * 0.05) });
          log('✝️ Consagración: +3% HP/turno, -5% HP enemigo/turno por 5t.');
          break;
        }
        if (ab.effect === 'fury') {
          const hpCost = Math.round(newRun.stats.maxHp * 0.1);
          newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) };
          newRun.buffs = [...newRun.buffs,
            { id: 'fury_atk', name: 'FUR⚔', turns: 3, stat: 'atk', value: Math.round(s.atk * 1.5) },
            { id: 'fury_spd', name: 'FUR»', turns: 3, stat: 'spd', value: Math.round(s.spd * 0.5) },
          ];
          log(`💢 ¡Furia! ATK +150%, SPD +50% por 3t. Pierdes ${hpCost} HP.`);
          break;
        }
        if (ab.effect === 'vileFire') {
          log('🔥 Preparando Fuego Vil...');
          newRun.buffs = [...newRun.buffs, { id: 'charging_vilefire', name: 'CARGA🔥', turns: 1 }];
          break;
        }
        if (ab.effect === 'humanBeing') {
          const rb = (['atk', 'def', 'mag', 'spd'] as const)[Math.floor(Math.random() * 4)];
          newRun.buffs = [...newRun.buffs, { id: 'human_adapt', name: 'SER↑', turns: 2, stat: rb, value: Math.round((s[rb] || 10) * 0.3) }];
          log(`👤 Adaptación: +30% ${rb.toUpperCase()} por 2t.`);
          break;
        }
        if (ab.effect === 'warCry') {
          const hpCost = Math.round(newRun.stats.maxHp * 0.05);
          newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) };
          newRun.buffs = [...newRun.buffs, { id: 'warcry', name: 'GRT⚔', turns: 3, stat: 'atk', value: 5 }];
          log(`📢 Grito de Batalla: +5 ATK por 3t. -${hpCost} HP.`);
          break;
        }
        if (ab.effect === 'biteFeed') {
          if (!rollDodge(eDef.spd, s.spd)) {
            const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 1.0);
            newEnemy.hp -= dmg;
            newRun.hunger = clamp(newRun.hunger + 8, 0, 100);
            log(`😨 Muerdes: ${dmg} daño. +8 hambre.`);
            sfxHit();
          } else log('El enemigo esquiva tu mordisco.');
          break;
        }
        if (ab.effect === 'multiRandom') {
          const hits = 1 + Math.floor(Math.random() * 5);
          let total = 0;
          for (let h = 0; h < hits; h++) {
            const dmg = calcDamage(s.atk, eDef.def, 0, rollCrit(s.lck), 0.6);
            total += dmg;
            newEnemy.hp -= dmg;
          }
          log(`💥 Desesperación: ${hits} golpes, ${total} daño total!`);
          sfxHit();
          break;
        }
        if (ab.effect === 'alwaysFirst') {
          const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 0.8);
          newEnemy.hp -= dmg;
          log(`🌙 Corte Furtivo: ${dmg} daño (siempre primero).`);
          sfxHit();
          break;
        }
        if (ab.effect === 'precisionHit') {
          if (pct(60 + s.spd * 1.5)) {
            const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 1.4);
            newEnemy.hp -= dmg;
            log(`🗡️ Estocada precisa: ${dmg} daño!`);
            sfxHit();
          } else log('🗡️ Estocada falla — falta precisión.');
          break;
        }
        if (ab.effect === 'holyBurn') {
          if (!rollDodge(eDef.spd, s.spd)) {
            const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 1.3);
            newEnemy.hp -= dmg;
            log(`✨ Corte Sacro: ${dmg} daño.`);
            if (pct(30)) { newEnemy.buffs.push({ id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -Math.round(newEnemy.maxHp * 0.06) }); log('🔥 ¡Quemadura sagrada!'); }
            sfxHit();
          } else log('El enemigo esquiva.');
          break;
        }
        if (ab.effect === 'stunHigh') {
          if (!rollDodge(eDef.spd, s.spd)) {
            const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 1.4);
            newEnemy.hp -= dmg;
            log(`⚖️ Justicia: ${dmg} daño.`);
            if (pct(50)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 ¡Aturdido!'); }
            sfxHit();
          } else log('Esquivado.');
          break;
        }
        if (ab.effect === 'silence') {
          newEnemy.buffs.push({ id: 'silence', name: 'SIL', turns: 3 });
          log('🔇 Sellar: magia enemiga silenciada 3 turnos.');
          break;
        }
        if (ab.effect === 'cleanse') {
          newRun.buffs = newRun.buffs.filter(b => !['poison', 'burn', 'infection', 'bleed'].includes(b.id));
          log('🧹 Limpia: venenos y quemaduras removidos.');
          sfxHeal();
          break;
        }
        if (ab.effect === 'replicate') {
          const lastMagic = baseRun.magics.length > 0 ? ABILITIES.find(a => a.id === baseRun.magics[0]) : null;
          if (lastMagic && lastMagic.power > 0) {
            const dmg = calcMagicDamage(s.mag, eDef.spd, 0, false, lastMagic.power * 0.5);
            newEnemy.hp -= dmg;
            log(`🔮 Orbe Replicante: ${lastMagic.name} al 50% = ${dmg} daño.`);
            sfxMagic();
          } else log('🔮 No hay magia que replicar.');
          break;
        }
        if (ab.effect === 'summonShadow') { log('👤 Invocando Sombra... (carga 1t)'); newRun.buffs = [...newRun.buffs, { id: 'charging_shadow', name: 'INV👤', turns: 1 }]; break; }
        if (ab.effect === 'summonImp') { log('😈 Invocando Diablillo... (carga 1t)'); newRun.buffs = [...newRun.buffs, { id: 'charging_imp', name: 'INV😈', turns: 1 }]; break; }
        if (ab.effect === 'summonGolem') { log('🗿 Invocando Gólem... (carga 3t)'); newRun.buffs = [...newRun.buffs, { id: 'charging_golem', name: 'INV🗿', turns: 3 }]; break; }
        if (ab.effect === 'chargedCrit') { log('🎯 Preparando Golpe Certero...'); newRun.buffs = [...newRun.buffs, { id: 'charging_crit', name: 'CARGA🎯', turns: 1 }]; break; }
        if (ab.effect === 'stunLow') {
          if (!rollDodge(eDef.spd, s.spd)) {
            const dmg = calcDamage(s.atk, eDef.def, 0, isCrit, 1.5);
            newEnemy.hp -= dmg;
            log(`🦵 Patada: ${dmg} daño.`);
            if (pct(20)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 ¡Aturdido!'); }
            sfxHit();
          } else log('Esquivado.');
          break;
        }
        if (ab.effect === 'mercy') {
          if (newEnemy.hp > newEnemy.maxHp * 0.25) { log('⚠ El enemigo es demasiado fuerte para perdonar (HP > 25%).'); flushAndReturn(); return; }
          if (eDef.isBoss) { log('⚠ No puedes perdonar a un jefe.'); flushAndReturn(); return; }
          const hpR = Math.round(newRun.stats.maxHp * 0.2);
          const mpR = Math.round(newRun.stats.maxMp * 0.15);
          newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + hpR), mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + mpR) };
          newRun.sanctity = clamp(newRun.sanctity + 6, 0, 100);
          log(`🕊️ Perdonas a ${eDef.name}. Recuperas ${hpR} HP y ${mpR} MP.`);
          speak(`Perdonas a ${eDef.name}. La misericordia te restaura.`);
          for (const l of turnLog) addLog(l);
          commitRun(newRun); setEnemy(null); setPhase('postCombat');
          setPostCombatData({ enemyName: eDef.name + ' (perdonado)', damageTaken: 0, statsGained: {} });
          return;
        }
        if (ab.effect === 'heal' || ab.effect === 'healBuff') {
          const pctHeal = ab.effect === 'healBuff' ? 0.15 : 0.3;
          const heal = Math.round(newRun.stats.maxHp * pctHeal);
          newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + heal) };
          log(`💚 ${ab.name}: recuperas ${heal} HP.`);
          if (ab.effect === 'healBuff') {
            newRun.buffs = [...newRun.buffs, { id: 'defbuff', name: 'DEF↑', turns: 2, stat: 'def', value: Math.round(s.def * 0.25) }];
            log('🧬 DEF +25% por 2t.');
          }
          sfxHeal();
          break;
        }

        // Habilidades de daño
        const noMiss = ab.effect === 'noMiss' || ab.effect === 'copyLast';
        const dodged = !noMiss && ab.type === 'skill' && rollDodge(enemyStat(newEnemy, 'spd'), s.spd);
        if (dodged) { log(`${eDef.name} esquiva tu ${ab.name}!`); break; }
        const scaleStat = ab.scaling === 'atk' ? s.atk : s.mag;
        let powerMul = ab.power;
        let critUse = isCrit;
        if (ab.effect === 'critUp') critUse = rollCrit(s.lck, 35);
        if (ab.effect === 'assassin' && newEnemy.hp > newEnemy.maxHp * 0.8) critUse = true;
        const wEff = getWeapon(baseRun)?.effect;
        if (ab.type === 'magic' && wEff === 'judgement') critUse = rollCrit(s.lck, 25);
        if (wEff === 'doublecast' && pct(25)) { powerMul *= 1.5; log('✨ El grimorio duplica el lanzamiento.'); }
        if (ab.type === 'magic') {
          const chIdx = newRun.buffs.findIndex(b => b.id === 'channel');
          if (chIdx >= 0) { powerMul *= 2; newRun.buffs = newRun.buffs.filter((_, i) => i !== chIdx); log('🌀 ¡Canalización duplica el hechizo!'); }
        }
        let defForCalc = enemyStat(newEnemy, 'def');
        if (ab.effect === 'pierce') defForCalc = Math.round(defForCalc * 0.7);
        const rawDmg = ab.scaling === 'atk'
          ? calcDamage(scaleStat, defForCalc, 0, critUse, powerMul)
          : calcMagicDamage(scaleStat, enemyStat(newEnemy, 'spd'), 0, critUse, powerMul);
        const element = ab.type === 'magic' ? abilityElement(ab) : 'physical';
        const dmg = applyElement(element, rawDmg);
        newEnemy.hp -= dmg;
        log(`${ab.icon} ${ab.name}: ${dmg} daño${critUse ? ' ¡CRÍTICO!' : ''}`);
        if (ab.type === 'magic') sfxMagic(); else sfxHit();
        setShakeEnemy(true); setTimeout(() => setShakeEnemy(false), 300);

        if (ab.effect === 'drain') { const h = Math.round(dmg * 0.4); newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + h) }; log(`🧛 Drenas ${h} HP.`); }
        if (ab.effect === 'bleed') { newEnemy.buffs.push({ id: 'bleed', name: 'BLD', turns: 3, stat: 'hp', value: -5 }); log('🩸 Sangrado.'); }
        if (ab.effect === 'burn') { newEnemy.buffs.push({ id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -6 }); log('🔥 Quemadura.'); }
        if (ab.effect === 'stun') { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 Aturdido.'); }
        if (ab.effect === 'slow' || ab.effect === 'freeze') { newEnemy.buffs.push({ id: 'slow', name: 'SLW', turns: 3, stat: 'spd', value: -Math.round(enemyStat(newEnemy, 'spd') * 0.25) }); log('❄️ Ralentizado.'); }
        if (ab.effect === 'curse' || ab.effect === 'curseAll') { newEnemy.buffs.push({ id: 'curse', name: 'CRS', turns: 4 }); log('💜 Maldito.'); }
        if (ab.effect === 'poison') { newEnemy.buffs.push({ id: 'poison', name: 'PSN', turns: 3, stat: 'hp', value: -4 }); log('☠ Envenenado.'); }
        if (ab.effect === 'poisonBurn') { newEnemy.buffs.push({ id: 'poison', name: 'PSN', turns: 2, stat: 'hp', value: -4 }, { id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -5 }); log('🤒 Veneno y quemadura.'); }
        if (ab.effect === 'guilt') { newEnemy.buffs.push({ id: 'guilt', name: 'GLT', turns: 2, stat: 'atk', value: -Math.round(eDef.atk * 0.15) }); log('😔 Culpa debilita al enemigo.'); }
        if (ab.effect === 'defBreak') { newEnemy.buffs.push({ id: 'defbreak', name: 'DEF↓', turns: 1, stat: 'def', value: -Math.round(eDef.def * 0.15) }); }
        if (ab.effect === 'selfHarm') { newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - Math.round(newRun.stats.maxHp * 0.05)) }; log('💔 Te lastimas en el proceso.'); }
        if (ab.effect === 'multiHit3') { const ex = Math.round(dmg * 0.5) * 2; newEnemy.hp -= ex; log(`💥 ×3 golpes: +${ex} daño extra.`); }
        if (ab.effect === 'infection') { newEnemy.buffs.push({ id: 'poison', name: 'INF', turns: 3, stat: 'hp', value: -3 }); log('🦠 Infección.'); }
        if (ab.effect === 'lckDrain') { newEnemy.buffs.push({ id: 'lckdrain', name: 'LCK↓', turns: 3, stat: 'lck', value: -5 }); log('🐦‍⬛ Mala suerte.'); }
        if (ab.effect === 'blind') { newEnemy.buffs.push({ id: 'blind', name: 'BLN', turns: 2, stat: 'spd', value: -5 }); log('🕊️ Cegado.'); }
        if (ab.effect === 'spdBuff') { newRun.buffs = [...newRun.buffs, { id: 'spdbuff', name: 'SPD↑', turns: 3, stat: 'spd', value: Math.round(s.spd * 0.2) }]; log('🌕 +20% SPD.'); }
        if (ab.effect === 'critBuff') { newRun.buffs = [...newRun.buffs, { id: 'critbuff', name: 'CRT↑', turns: 3, stat: 'lck', value: 10 }]; log('😇 +25% crit.'); }
        if (ab.effect === 'royalBuff') { newRun.buffs = [...newRun.buffs, { id: 'atkbuff', name: 'ATK↑', turns: 3, stat: 'atk', value: Math.round(s.atk * 0.25) }, { id: 'defbuff', name: 'DEF↑', turns: 3, stat: 'def', value: Math.round(s.def * 0.25) }]; log('🤴 +25% ATK y DEF.'); }
        if (ab.effect === 'alphaBuff') { newRun.buffs = [...newRun.buffs, { id: 'atkbuff', name: 'ATK↑', turns: 3, stat: 'atk', value: Math.round(s.atk * 0.25) }]; log('🦁 Rugido.'); }
        if (ab.effect === 'tankBuff') { newRun.buffs = [...newRun.buffs, { id: 'defbuff', name: 'DEF↑', turns: 3, stat: 'def', value: Math.round(s.def * 0.4) }]; log('🤖 +40% DEF, -20% SPD.'); }
        if (ab.effect === 'speedBuff') { newRun.buffs = [...newRun.buffs, { id: 'spdbuff', name: 'SPD↑', turns: 2, stat: 'spd', value: Math.round(s.spd * 0.3) }]; log('💨 +30% SPD.'); }
        if (ab.effect === 'evasionBuff') { newRun.buffs = [...newRun.buffs, { id: 'evade', name: 'EVD↑', turns: 2, stat: 'spd', value: 8 }]; log('🧛 +Evasión.'); }
        if (ab.effect === 'terrorDebuff') { newEnemy.buffs.push({ id: 'terror', name: 'TRR', turns: 2, stat: 'atk', value: -Math.round(eDef.atk * 0.1) }); log('😨 Terror.'); }
        if (ab.effect === 'toxicAll') { newEnemy.buffs.push({ id: 'poison', name: 'PSN', turns: 2, stat: 'hp', value: -4 }, { id: 'slow', name: 'SLW', turns: 2, stat: 'spd', value: -Math.round(enemyStat(newEnemy, 'spd') * 0.15) }); log('🦠 Nube tóxica.'); }
        if (ab.effect === 'plagueAll') { newEnemy.buffs.push({ id: 'poison', name: 'PSN', turns: 2, stat: 'hp', value: -3 }, { id: 'burn', name: 'BRN', turns: 1, stat: 'hp', value: -4 }); log('☠️ Plaga.'); }
        if (ab.effect === 'confusion') { newEnemy.buffs.push({ id: 'confuse', name: 'CNF', turns: 2 }); log('💀 Confusión.'); }
        if (ab.effect === 'chaos') {
          const cr = Math.random();
          if (cr < 0.4) { newEnemy.hp -= Math.round(dmg * 1.5); log('🌀 ¡Caos masivo!'); }
          else if (cr < 0.6) { const h = Math.round(newRun.stats.maxHp * 0.2); newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + h) }; log('🌀 Caos te cura.'); }
          else log('🌀 El caos se disipa sin efecto.');
        }
        if (ab.effect === 'floorScale') { const bonus = Math.round(dmg * (baseRun.floor * 0.01)); newEnemy.hp -= bonus; log(`🎭 Magia escala con piso ${baseRun.floor}.`); }
        if (ab.effect === 'trapStun') { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }, { id: 'defbreak', name: 'DEF↓', turns: 2, stat: 'def', value: -Math.round(enemyStat(newEnemy, 'def') * 0.2) }); log('⛓️ Aturde y -20% DEF.'); }
        if (ab.effect === 'stunChance' && pct(20)) { newEnemy.buffs.push({ id: 'stun', name: 'STN', turns: 1 }); log('💫 Aturdido.'); }
        if (ab.effect === 'evolvingDebuff') {
          const opts = [
            { id: 'poison', name: 'PSN', stat: 'hp', value: -4, txt: 'Veneno' },
            { id: 'burn', name: 'BRN', stat: 'hp', value: -5, txt: 'Quemadura' },
            { id: 'slow', name: 'SLW', txt: 'Ralentizado', stat: 'spd', value: -Math.round(enemyStat(newEnemy, 'spd') * 0.15) },
            { id: 'curse', name: 'CRS', txt: 'Maldito', stat: 'def', value: -Math.round(enemyStat(newEnemy, 'def') * 0.1) },
          ];
          const o = opts[Math.floor(Math.random() * opts.length)];
          newEnemy.buffs.push({ id: o.id, name: o.name, turns: 2, stat: o.stat, value: o.value });
          log(`🧪 Cepa mutante: ${o.txt}.`);
        }
        if (ab.effect === 'statSwap') {
          for (const k of ['atk', 'def'] as const) {
            newRun.buffs.push({ id: `swap_${k}`, name: `${k.toUpperCase()}↑`, turns: 2, stat: k, value: Math.round(s[k] * 0.15) });
            newEnemy.buffs.push({ id: `eswap_${k}`, name: `${k.toUpperCase()}↓`, turns: 2, stat: k, value: -Math.round(enemyStat(newEnemy, k) * 0.15) });
          }
          log('🎼 Intercambias fuerza con el enemigo.');
        }
        if (ab.effect === 'reflect') { newRun.buffs = [...newRun.buffs, { id: 'reflect', name: 'REF↩', turns: 1 }]; log('↩️ Reflejas 40% del daño físico por 1t.'); }
        if (ab.effect === 'drainAll') {
          for (const k of ['atk', 'def', 'mag', 'spd'] as const) newEnemy.buffs.push({ id: `drain_${k}`, name: `${k.toUpperCase()}↓`, turns: 4, stat: k, value: -Math.round(enemyStat(newEnemy, k) * 0.15) });
          log('👑 Trono de Cenizas: -15% a las stats enemigas por 4t.');
        }
        break;
      }

      case 'special': {
        const clsDef = getClass(baseRun.className);
        const sp = clsDef?.specials.find(x => x.effect === payload?.specialEffect);
        if (!sp) { setPlayerTurn(true); return; }
        if (baseRun.stats.mas < sp.mas) {
          log(`⚠ Necesitas ${sp.mas} MAS para ${sp.name}.`);
          flushAndReturn();
          return;
        }
        const eDefEff = enemyStat(newEnemy, 'def');
        const eSpdEff = enemyStat(newEnemy, 'spd');
        const magicCrit = getWeapon(baseRun)?.effect === 'judgement' ? rollCrit(s.lck, 25) : isCrit;
        const addBuff = (b: StatusEffect) => { newRun.buffs = [...newRun.buffs, b]; };
        const addEnemyBuff = (b: StatusEffect) => { newEnemy.buffs.push(b); };
        switch (sp.effect) {
          case 'shieldBuff': addBuff({ id: 'defbuff', name: 'DEF↑', turns: 3, stat: 'def', value: Math.round(s.def * 0.4) }); log('🛡 Escudo Inquebrantable: DEF +40% por 3 turnos.'); break;
          case 'holyCharge': { const dmg = calcDamage(s.atk, eDefEff, 0, isCrit, 2.2); newEnemy.hp -= dmg; log(`✨ Carga Sagrada: ${dmg} daño${isCrit ? ' ¡CRÍTICO!' : ''}`); if (pct(25)) { addEnemyBuff({ id: 'stun', name: 'STN', turns: 1 }); log('💫 ¡Aturdido!'); } sfxHit(); showFloat(String(dmg), isCrit, 'enemy'); break; }
          case 'bastion': { const hpCost = Math.round(newRun.stats.maxHp * 0.1); newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) }; addBuff({ id: 'bastion', name: 'BST', turns: 1 }); log(`🛡 Bastión: reduces el daño 60% este turno. -${hpCost} HP.`); break; }
          case 'arcaneStorm': { if (newRun.stats.mp < 20) { log('⚠ Necesitas 20 MP para Tormenta Arcana.'); flushAndReturn(); return; } newRun.stats = { ...newRun.stats, mp: newRun.stats.mp - 20 }; const dmg = calcMagicDamage(s.mag, eSpdEff, 0, magicCrit, 3.0); newEnemy.hp -= dmg; log(`🌩 Tormenta Arcana: ${dmg} daño${magicCrit ? ' ¡CRÍTICO!' : ''}`); sfxMagic(); showFloat(String(dmg), magicCrit, 'enemy'); break; }
          case 'manaBarrier': { const mpConv = Math.max(1, Math.round(newRun.stats.mp * 0.5)); newRun.stats = { ...newRun.stats, mp: newRun.stats.mp - mpConv }; addBuff({ id: 'shield', name: 'ESC', turns: 4, value: mpConv }); log(`🔷 Barrera de Maná: ${mpConv} MP se convierten en escudo.`); break; }
          case 'channel': addBuff({ id: 'channel', name: 'CANAL', turns: 2 }); log('🌀 Canalización: tu siguiente hechizo hará el doble de daño.'); break;
          case 'arcaneDrain': { const steal = Math.min(newEnemy.mp, 12 + baseRun.level); newEnemy.mp -= steal; newRun.stats = { ...newRun.stats, mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + steal) }; log(`💎 Drenaje Arcano: robas ${steal} MP.`); break; }
          case 'sneakCrit': { const crit = newEnemy.hp > newEnemy.maxHp * 0.7; const dmg = calcDamage(s.atk, eDefEff, 0, crit || isCrit, 1.6); newEnemy.hp -= dmg; log(`🗡 Golpe Traicionero: ${dmg} daño${crit ? ' ¡CRÍTICO!' : ''}`); sfxHit(); showFloat(String(dmg), crit, 'enemy'); break; }
          case 'perfectDodge': addBuff({ id: 'perfectDodge', name: 'EVD!', turns: 2 }); log('💨 Evasión Perfecta: esquivas los próximos 2 ataques.'); break;
          case 'shadowPoison': addEnemyBuff({ id: 'poison', name: 'PSN', turns: 3, stat: 'hp', value: -Math.max(1, Math.round(newEnemy.maxHp * 0.05)) }); addEnemyBuff({ id: 'guilt', name: 'ATK↓', turns: 3, stat: 'atk', value: -Math.round(enemyStat(newEnemy, 'atk') * 0.2) }); log('☠ Veneno de Sombra: veneno fuerte y -20% ATK enemigo por 3t.'); break;
          case 'stealBuffs': { const stolen = newEnemy.buffs.filter(b => b.turns > 0); newRun.buffs = [...newRun.buffs, ...stolen]; newEnemy.buffs = []; log(`🎲 Robo de Fortuna: robas ${stolen.length} efecto(s) enemigo(s).`); break; }
          case 'holyJudge': { const dmg = calcDamage(s.atk + Math.round(s.mag * 0.6), Math.round(eDefEff * 0.7), 0, isCrit, 1.3); newEnemy.hp -= dmg; log(`☀ Juicio Luminoso: ${dmg} daño híbrido${isCrit ? ' ¡CRÍTICO!' : ''}`); sfxMagic(); showFloat(String(dmg), isCrit, 'enemy'); break; }
          case 'protectAura': addBuff({ id: 'defbuff', name: 'DEF↑', turns: 3, stat: 'def', value: Math.round(s.def * 0.25) }); addBuff({ id: 'regen', name: 'REG', turns: 3, value: Math.round(newRun.stats.maxHp * 0.05) }); log('✨ Aura de Protección: DEF +25% y +5% HP/turno por 3t.'); break;
          case 'sacrifice': { const hpCost = Math.round(newRun.stats.maxHp * 0.3); newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) }; const dmg = Math.round(hpCost * 1.5 + s.atk * 1.5); newEnemy.hp -= dmg; log(`⚔ Sacrificio: ${dmg} daño verdadero. -${hpCost} HP.`); sfxHit(); showFloat(String(dmg), false, 'enemy'); break; }
          case 'fury': { const hpCost = Math.round(newRun.stats.maxHp * 0.1); newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) }; addBuff({ id: 'fury_atk', name: 'FUR⚔', turns: 3, stat: 'atk', value: Math.round(s.atk * 0.5) }); addBuff({ id: 'fury_def', name: 'FUR●', turns: 3, stat: 'def', value: -Math.round(s.def * 0.3) }); log(`💢 Furia Berserker: ATK +50%, DEF -30% por 3t. -${hpCost} HP.`); break; }
          case 'execute': { const weak = newEnemy.hp <= newEnemy.maxHp * 0.25; const dmg = calcDamage(s.atk, eDefEff, 0, isCrit, weak ? 2.5 : 1.2); newEnemy.hp -= dmg; log(`🪓 Ejecución: ${dmg} daño${weak ? ' ¡masivo!' : ''}`); sfxHit(); showFloat(String(dmg), isCrit, 'enemy'); break; }
          case 'warCry': { const hpCost = Math.round(newRun.stats.maxHp * 0.05); newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) }; addBuff({ id: 'atkbuff', name: 'ATK↑', turns: 3, stat: 'atk', value: Math.round(s.atk * 0.25) }); addBuff({ id: 'spdbuff', name: 'SPD↑', turns: 3, stat: 'spd', value: Math.round(s.spd * 0.25) }); log(`📢 Grito de Guerra: ATK y SPD +25% por 3t. -${hpCost} HP.`); break; }
          case 'devastate': { const dmg = calcDamage(s.atk, Math.round(eDefEff * 0.5), 0, isCrit, 1.8); newEnemy.hp -= dmg; log(`💥 Golpe Devastador: ${dmg} daño (ignora 50% DEF)${isCrit ? ' ¡CRÍTICO!' : ''}`); sfxHit(); showFloat(String(dmg), isCrit, 'enemy'); break; }
          case 'bloodPact': { const hpCost = Math.round(newRun.stats.maxHp * 0.15); newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - hpCost) }; addBuff({ id: 'bloodPact', name: 'PACTO', turns: 3 }); log(`🩸 Pacto de Sangre: tu próximo hechizo no cuesta MP. -${hpCost} HP.`); break; }
          case 'eternalCurse': { for (const k of ['atk', 'def', 'mag', 'spd', 'lck'] as const) { const base = enemyStat(newEnemy, k); if (base > 0) addEnemyBuff({ id: `curse_${k}`, name: `${k.toUpperCase()}↓`, turns: 4, stat: k, value: -Math.round(base * 0.2) }); } log('💜 Maldición Eterna: -20% a todas las stats enemigas por 4t.'); break; }
          case 'darkSummon': addEnemyBuff({ id: 'poison', name: 'SOM', turns: 3, stat: 'hp', value: -Math.max(1, Math.round(s.mag * 0.3)) }); log('👤 Invocación Oscura: una sombra ataca cada turno por 3t.'); break;
          case 'dimensionalRift': {
            const r = Math.random();
            if (r < 0.45) { const dmg = calcMagicDamage(s.mag, eSpdEff, 0, isCrit, 3.2); newEnemy.hp -= dmg; log(`🌀 Desgarro Dimensional: ¡${dmg} daño devastador!`); sfxMagic(); showFloat(String(dmg), true, 'enemy'); }
            else if (r < 0.75) { newRun.stats = { ...newRun.stats, hp: newRun.stats.maxHp, mp: newRun.stats.maxMp }; log('🌀 El desgarro absorbe tu maldición: HP y MP al máximo.'); }
            else {
              const dmg = Math.round(newRun.stats.maxHp * 0.15);
              newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - dmg) };
              const k = (['atk', 'def', 'mag', 'spd'] as const)[Math.floor(Math.random() * 4)];
              addBuff({ id: 'rift', name: 'RIFT', turns: 3, stat: k, value: Math.round(s[k] * 0.3) });
              log(`🌀 El desgarro te devora: -${dmg} HP, +30% ${k.toUpperCase()} por 3t.`);
            }
            break;
          }
          case 'adapt': {
            const abId = eDef.learnableSkill || eDef.learnableMagic || eDef.abilities[0];
            const copied = abId ? ABILITIES.find(a => a.id === abId) : undefined;
            if (copied && copied.power > 0) {
              const dmg = copied.scaling === 'mag' ? calcMagicDamage(s.mag, eSpdEff, 0, isCrit, copied.power) : calcDamage(s.atk, eDefEff, 0, isCrit, copied.power);
              newEnemy.hp -= dmg;
              log(`👤 Adaptación: copias ${copied.icon} ${copied.name} → ${dmg} daño.`);
              sfxHit(); showFloat(String(dmg), isCrit, 'enemy');
            } else {
              for (const k of ['atk', 'def', 'mag', 'spd'] as const) addBuff({ id: `adapt_${k}`, name: `${k.toUpperCase()}↑`, turns: 2, stat: k, value: Math.round(s[k] * 0.2) });
              log('👤 Adaptación: +20% a tus stats por 2t.');
            }
            break;
          }
          case 'ironWill': { newRun.buffs = newRun.buffs.filter(b => !['poison', 'burn', 'infection', 'curse', 'guilt', 'blind', 'slow', 'lckdrain', 'terror'].includes(b.id)); addBuff({ id: 'ironWill', name: 'VOL', turns: 2 }); log('👤 Voluntad Humana: inmune a estados por 2 turnos.'); break; }
          case 'transcend': { const p = newRun.permStats; const total = p.hp + p.mp + p.atk + p.def + p.mag + p.int + p.spd + p.lck; const dmg = Math.max(1, Math.round(total * 0.5)); newEnemy.hp -= dmg; log(`👑 Trascendencia: ${dmg} daño puro.`); sfxMagic(); showFloat(String(dmg), true, 'enemy'); break; }
          default: log(`${sp.name}: pasiva activada automáticamente.`);
        }
        break;
      }

      case 'useItem': {
        const kind = payload?.itemKind;
        const idx = payload?.itemIdx ?? -1;
        if (kind === 'potion') {
          const pot = baseRun.potions[idx];
          if (!pot) { setPlayerTurn(true); return; }
          newRun.potions = baseRun.potions.filter((_, i) => i !== idx);
          if (pot.effect === 'healHP') { const h = Math.round(newRun.stats.maxHp * 0.25); newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + h) }; log(`💚 ${pot.name}: +${h} HP.`); sfxHeal(); }
          else if (pot.effect === 'healMP') { const m = Math.round(newRun.stats.maxMp * 0.25); newRun.stats = { ...newRun.stats, mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + m) }; log(`💎 ${pot.name}: +${m} MP.`); sfxHeal(); }
          else if (pot.effect === 'healBoth') { const h = Math.round(newRun.stats.maxHp * 0.1); const m = Math.round(newRun.stats.maxMp * 0.1); newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + h), mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + m) }; log(`✨ ${pot.name}: +${h} HP, +${m} MP.`); sfxHeal(); }
          else if (pot.effect === 'vigor') { newRun.hunger = 50; newRun.energy = Math.min(100, newRun.energy + 10); log(`⚡ ${pot.name}: hambre→50, +10 energía.`); }
          else if (pot.effect === 'darkElixir') { const h = Math.round(newRun.stats.maxHp * 0.4); const m = Math.round(newRun.stats.maxMp * 0.4); newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + h), mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + m) }; newRun.buffs = [...newRun.buffs, { id: 'curse', name: 'CRS', turns: 2, stat: 'def', value: -Math.round(newRun.stats.def * 0.05) }]; log(`🖤 ${pot.name}: +${h} HP, +${m} MP. Maldición.`); sfxHeal(); }
          else if (pot.effect === 'fireDamage') { const fd = 30 + baseRun.floor * 2; newEnemy.hp -= fd; log(`🔥 ${pot.name}: ${fd} daño.`); sfxMagic(); }
          else if (pot.effect === 'mistScroll') { newRun.buffs = [...newRun.buffs, { id: 'evade', name: 'EVD↑', turns: 3, stat: 'spd', value: 8 }]; log(`🌫️ ${pot.name}: +evasión.`); }
          else if (pot.effect === 'curePoison') { newRun.buffs = baseRun.buffs.filter(b => !['poison', 'burn', 'infection'].includes(b.id)); log(`✨ ${pot.name}: estados curados.`); }
          else if (pot.effect === 'reduceHunger') { newRun.hunger = clamp(baseRun.hunger - 40, 0, 100); log(`🤮 ${pot.name}: hambre -40.`); }
          else if (pot.effect === 'increaseHunger') { newRun.hunger = clamp(baseRun.hunger + 35, 0, 100); log(`🍽️ ${pot.name}: hambre +35.`); }
          else if (pot.effect === 'revealScroll') { log(`📜 ${pot.name}: ${eDef.name} — HP:${newEnemy.hp}/${newEnemy.maxHp} ATK:${eDef.atk} DEF:${eDef.def} MAG:${eDef.mag} SPD:${eDef.spd}`); }
          else if (pot.effect === 'escapeScroll') {
            if (eDef.isBoss) { log('⚠ No puedes huir de un jefe.'); newRun.potions = [...baseRun.potions]; }
            else {
              log('💨 ¡Huyes del combate!');
              for (const l of turnLog) addLog(l);
              commitRun(newRun); setEnemy(null); setPhase('postCombat');
              setPostCombatData({ enemyName: '', damageTaken: 0, statsGained: {} });
              return;
            }
          } else log(`Usas ${pot.name}.`);
        } else if (kind === 'food') {
          const f = baseRun.foods[idx];
          if (!f) { setPlayerTurn(true); return; }
          newRun.foods = baseRun.foods.filter((_, i) => i !== idx);
          newRun.hunger = clamp(newRun.hunger + f.hunger, 0, 100);
          newRun.energy = clamp(newRun.energy + f.energy, 0, 100);
          if (f.hpHeal) newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + f.hpHeal) };
          if (f.mpHeal) newRun.stats = { ...newRun.stats, mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + f.mpHeal) };
          log(`🍖 Comes ${f.name}.`); sfxEat();
        } else if (kind === 'beverage') {
          const b = baseRun.beverages[idx];
          if (!b) { setPlayerTurn(true); return; }
          newRun.beverages = baseRun.beverages.filter((_, i) => i !== idx);
          newRun.energy = clamp(newRun.energy + b.energy, 0, 100);
          if (b.hunger) newRun.hunger = clamp(newRun.hunger + b.hunger, 0, 100);
          if (b.mpHeal) newRun.stats = { ...newRun.stats, mp: Math.min(newRun.stats.maxMp, newRun.stats.mp + b.mpHeal) };
          log(`🥤 Bebes ${b.name}.`); sfxEat();
        }
        break;
      }

      case 'swap': {
        const idx = payload?.weaponIdx ?? -1;
        if (idx < 0 || idx === baseRun.equippedWeapon || !baseRun.weapons[idx]) { setPlayerTurn(true); return; }
        newRun.equippedWeapon = idx;
        log(`🔄 Empuñas ${baseRun.weapons[idx].name}. Pierdes el turno.`);
        sfxSwap();
        break;
      }
      default:
        setPlayerTurn(true);
        return;
    }

    // Turnos de emboscada
    let nextAmbushTurns = ambushTurns;
    if (ambushState === 'player' && nextAmbushTurns > 0) {
      nextAmbushTurns--;
      setAmbushTurns(nextAmbushTurns);
      if (nextAmbushTurns > 0) log('[EMBOSCADA] Turno extra de emboscada.');
    }

    for (const l of turnLog) addLog(l);
    setEnemy(newEnemy);

    if (newEnemy.hp <= 0) {
      handleEnemyDeath(newRun, newEnemy);
      return;
    }

    if (ambushState === 'player' && nextAmbushTurns > 0) {
      commitRun(newRun);
      setTimeout(() => setPlayerTurn(true), 600);
      return;
    }

    commitRun(newRun);
    setTimeout(() => doEnemyTurn(newEnemy, newRun), 800);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, ambushState, ambushTurns, commitRun, enemy, meditationBuff, playerTurn, showFloat]);

  const doEnemyTurn = useCallback((inputEnemy: CombatEnemy, inputRun: RunState) => {
    const s = getEffectiveStats(inputRun);
    const eDef = inputEnemy.def;
    let newRun: RunState = { ...inputRun };
    const turnLog: string[] = [];
    const log = (m: string) => turnLog.push(m);
    let ce: CombatEnemy = { ...inputEnemy, buffs: [...inputEnemy.buffs] };

    // Daño por turno y aturdir
    let enemyStunned = false;
    const surviving: StatusEffect[] = [];
    for (const b of ce.buffs) {
      if (b.stat === 'hp' && b.value && b.value < 0) {
        ce.hp += b.value;
        log(`☠ ${eDef.name} sufre ${-b.value} (${b.name}).`);
      }
      if (b.id === 'stun') enemyStunned = true;
      if (b.turns > 1) surviving.push({ ...b, turns: b.turns - 1 });
    }
    ce.buffs = surviving;

    if (ce.hp <= 0) {
      for (const l of turnLog) addLog(l);
      setEnemy(ce);
      handleEnemyDeath(newRun, ce);
      return;
    }
    if (enemyStunned) {
      log(`💫 ${eDef.name} está aturdido y pierde el turno.`);
      for (const l of turnLog) addLog(l);
      setEnemy(ce);
      commitRun(newRun);
      setTimeout(() => setPlayerTurn(true), 400);
      return;
    }

    let playerStunned = false;
    const perfectDodge = newRun.buffs.some(b => b.id === 'perfectDodge');
    const playerDodge = perfectDodge || rollDodge(s.spd, enemyStat(ce, 'spd'), meditationBuff ? 10 : 0);
    if (playerDodge) {
      log(perfectDodge ? `» Esquivas el ataque de ${eDef.name} con Evasión Perfecta!` : `» Esquivas el ataque de ${eDef.name}!`);
      if (perfectDodge) newRun.buffs = newRun.buffs.filter(b => b.id !== 'perfectDodge');
    } else {
      const defMod = defending ? 1.5 : 1;
      let dmg = Math.max(1, calcDamage(enemyStat(ce, 'atk'), Math.round(s.def * defMod), 0, pct(5)));
      if (newRun.buffs.some(b => b.id === 'bastion')) {
        dmg = Math.max(1, Math.round(dmg * 0.4));
        log('🛡 Bastión reduce el daño 60%.');
      }
      const shieldBuff = newRun.buffs.find(b => b.id === 'shield' && (b.value || 0) > 0);
      if (shieldBuff) {
        const absorbed = Math.min(shieldBuff.value || 0, dmg);
        shieldBuff.value = (shieldBuff.value || 0) - absorbed;
        dmg -= absorbed;
        log(`🔷 La barrera absorbe ${absorbed} daño.`);
        if ((shieldBuff.value || 0) <= 0) newRun.buffs = newRun.buffs.filter(b => b !== shieldBuff);
      }
      if (dmg > 0) {
        newRun.stats = { ...newRun.stats, hp: newRun.stats.hp - dmg };
        log(`💥 ${eDef.name} ataca por ${dmg} daño${defending ? ' (defendido)' : ''}.`);
        sfxDamage();
        showFloat(String(dmg), false, 'player');
        setShakePlayer(true); setHitFlash(true); setEnemyLunge(true);
        setTimeout(() => { setShakePlayer(false); setHitFlash(false); setEnemyLunge(false); }, 500);

        if (newRun.relics.some(r => r.effect === 'thorns')) {
          const th = Math.max(1, Math.round(s.def * 0.1));
          ce = { ...ce, hp: Math.max(0, ce.hp - th) };
          log(`👑 La reliquia devuelve ${th} daño.`);
        }
        if (newRun.buffs.some(b => b.id === 'reflect')) {
          const back = Math.max(1, Math.round(dmg * 0.4));
          ce = { ...ce, hp: Math.max(0, ce.hp - back) };
          newRun.buffs = newRun.buffs.filter(b => b.id !== 'reflect');
          log(`↩️ Reflejas ${back} daño.`);
        }
      } else log('🔷 La barrera bloquea el ataque por completo.');

      // Habilidad especial enemiga
      const sig = enemySignatureAbility(eDef);
      const eff = sig.effect;
      if (eff && pct(45)) {
        log(`⚡ ¡${eDef.name} usa ${sig.ability ? `${sig.ability.icon} ${sig.ability.name}` : sig.kw}!`);
        if (eff === 'drain' || eDef.abilities.includes('drain')) {
          const drain = Math.round(dmg * 0.4);
          ce = { ...ce, hp: Math.min(ce.maxHp, ce.hp + drain) };
          log(`🧛 drena ${drain} HP.`);
        }
        if (eff === 'heal' || eff === 'healBuff') { const h = Math.round(ce.maxHp * 0.2); ce = { ...ce, hp: Math.min(ce.maxHp, ce.hp + h) }; log(`⛪ se cura ${h} HP.`); }
        if (eff === 'poison' || eff === 'poisonBurn' || eff === 'toxicAll' || eff === 'plagueAll' || eff === 'infection') {
          newRun.buffs = [...newRun.buffs, { id: 'poison', name: 'PSN', turns: eff === 'poison' ? 3 : 2, stat: 'hp', value: eff === 'infection' ? -3 : -5 }];
          log('☠ ¡Envenenado!');
        }
        if (eff === 'poisonBurn' || eff === 'toxicAll' || eff === 'plagueAll') {
          newRun.buffs = [...newRun.buffs, { id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -5 }];
          log('🔥 ¡Quemadura!');
        }
        if (eff === 'bleed' || eDef.abilities.includes('bleed')) { newRun.buffs = [...newRun.buffs, { id: 'bleed', name: 'BLD', turns: 3, stat: 'hp', value: -4 }]; log('🩸 ¡Sangrado!'); }
        if (eff === 'burn' || eDef.abilities.includes('burn')) { newRun.buffs = [...newRun.buffs, { id: 'burn', name: 'BRN', turns: 2, stat: 'hp', value: -6 }]; log('🔥 ¡Quemadura!'); }
        if (eff === 'slow' || eff === 'freeze') { newRun.buffs = [...newRun.buffs, { id: 'slow', name: 'SLW', turns: 3, stat: 'spd', value: -Math.round(s.spd * 0.3) }]; log('❄️ ¡Ralentizado!'); }
        if (eff === 'curse' || eff === 'curseAll' || eff === 'drainAll' || eff === 'terrorDebuff') {
          newRun.buffs = [...newRun.buffs, { id: 'curse', name: 'CRS', turns: 3, stat: 'def', value: -Math.round(s.def * 0.15) }, { id: 'curse2', name: 'ATK↓', turns: 3, stat: 'atk', value: -Math.round(s.atk * 0.15) }];
          log('💜 ¡Maldición!');
        }
        if (eff === 'guilt') { newRun.buffs = [...newRun.buffs, { id: 'guilt', name: 'GLT', turns: 2, stat: 'atk', value: -Math.round(s.atk * 0.2) }]; log('🥺 ¡Culpa!'); }
        if (eff === 'lckDrain') { newRun.buffs = [...newRun.buffs, { id: 'lckdrain', name: 'LCK↓', turns: 3, stat: 'lck', value: -5 }]; log('🐦‍⬛ ¡Mala suerte!'); }
        if (eff === 'blind') { newRun.buffs = [...newRun.buffs, { id: 'blind', name: 'BLN', turns: 2, stat: 'spd', value: -5 }]; log('🕊️ ¡Cegado!'); }
        if (eff === 'stun' || eff === 'stunChance' || eff === 'trapStun') { playerStunned = true; log('💫 ¡Estás aturdido y pierdes tu próximo turno!'); }
        if (eff === 'spdBuff' || eff === 'evasionBuff' || eff === 'speedBuff') { ce = { ...ce, buffs: [...ce.buffs, { id: 'e_spd', name: 'SPD↑', turns: 3, stat: 'spd', value: Math.round(enemyStat(ce, 'spd') * 0.25) }] }; log('💨 gana velocidad.'); }
        if (eff === 'tankBuff' || eff === 'protectAura') { ce = { ...ce, buffs: [...ce.buffs, { id: 'e_def', name: 'DEF↑', turns: 3, stat: 'def', value: Math.round(enemyStat(ce, 'def') * 0.35) }] }; log('🛡 gana defensa.'); }
        if (eff === 'fury' || eff === 'critBuff' || eff === 'royalBuff' || eff === 'alphaBuff') { ce = { ...ce, buffs: [...ce.buffs, { id: 'e_atk', name: 'ATK↑', turns: 3, stat: 'atk', value: Math.round(enemyStat(ce, 'atk') * 0.25) }] }; log('⚔ gana fuerza.'); }
        if (eff === 'floorScale') { const extra = Math.round(dmg * (1 + eDef.floors[0] * 0.01) * 0.5); newRun.stats = { ...newRun.stats, hp: newRun.stats.hp - extra }; log(`🎭 magia primordial: +${extra} daño.`); }
      } else {
        if (eDef.isBoss && pct(40)) {
          const dmg2 = Math.max(1, calcDamage(Math.round(enemyStat(ce, 'atk') * 0.7), Math.round(s.def * defMod), 0, false));
          newRun.stats = { ...newRun.stats, hp: newRun.stats.hp - dmg2 };
          log(`👑 ${eDef.name} ataca de nuevo por ${dmg2}!`);
        }
        if (eDef.mag > 10 && ce.mp >= 5 && pct(35) && !ce.buffs.some(b => b.id === 'silence')) {
          const mgDmg = calcMagicDamage(enemyStat(ce, 'mag'), s.int, 0, false);
          newRun.stats = { ...newRun.stats, hp: newRun.stats.hp - mgDmg };
          ce = { ...ce, mp: ce.mp - 5 };
          log(`★ ${eDef.name} lanza magia por ${mgDmg} daño.`);
        }
      }
    }

    // Voluntad Humana
    if (newRun.buffs.some(b => b.id === 'ironWill')) {
      newRun.buffs = newRun.buffs.filter(b => b.id === 'ironWill' || !['poison', 'curse', 'guilt', 'lckdrain', 'blind', 'slow', 'terror'].includes(b.id));
    }

    // Estados del jugador: daño y regeneración
    const newBuffs: StatusEffect[] = [];
    for (const b of newRun.buffs) {
      if ((b.id === 'poison' || b.id === 'bleed' || b.id === 'burn') && b.turns > 0 && b.stat === 'hp' && b.value && b.value < 0) {
        newRun.stats = { ...newRun.stats, hp: newRun.stats.hp + b.value };
        log(`☠ ${b.name}: ${b.value} HP.`);
      } else if ((b.stat === 'hp' || b.id === 'regen') && b.value && b.value > 0) {
        newRun.stats = { ...newRun.stats, hp: Math.min(newRun.stats.maxHp, newRun.stats.hp + b.value) };
        log(`💚 ${b.name}: +${b.value} HP.`);
      }
      if (b.turns > 1) newBuffs.push({ ...b, turns: b.turns - 1 });
    }
    newRun.buffs = newBuffs;

    const selfWeapon = getWeapon(inputRun);
    if (selfWeapon?.effect === 'void') { newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - 5) }; log('🕳 El Vacío te drena 5 HP.'); }
    if (selfWeapon?.effect === 'doublecast') { newRun.stats = { ...newRun.stats, hp: Math.max(1, newRun.stats.hp - 2) }; log('🩸 El grimorio te drena 2 HP.'); }

    for (const l of turnLog) addLog(l);
    setDefending(false);
    setEnemy(ce);

    const cls = getClass(inputRun.className);
    if (newRun.stats.hp <= 0) {
      const used = usedPassivesRef.current;
      if (cls?.id === 'caballero' && newRun.stats.mas >= 100 && !used.includes('lastStand')) {
        used.push('lastStand');
        newRun.stats = { ...newRun.stats, hp: Math.max(1, Math.round(newRun.stats.maxHp * 0.2)) };
        addLog('🛡 ¡Voluntad de Acero! Te levantas con el 20% de tu HP.');
      } else if (cls?.id === 'paladin' && newRun.stats.mas >= 100 && newRun.stats.mp > 0 && !used.includes('resurrect')) {
        used.push('resurrect');
        newRun.stats = { ...newRun.stats, hp: newRun.stats.maxHp, mp: 0 };
        addLog('✝️ ¡Resurrección Sagrada! Vuelves con todo tu HP y 0 MP.');
      } else {
        newRun.stats.hp = 0;
        commitRun(newRun);
        handleDeath(newRun);
        return;
      }
    } else if (cls?.id === 'humano' && newRun.stats.mas >= 25 && newRun.stats.hp < newRun.stats.maxHp * 0.15 && !usedPassivesRef.current.includes('survive')) {
      usedPassivesRef.current.push('survive');
      newRun.buffs = [...newRun.buffs, { id: 'regen', name: 'REG', turns: 2, value: Math.round(newRun.stats.maxHp * 0.15) }];
      addLog('👤 ¡Supervivencia! Regeneras 15% HP por turno durante 2 turnos.');
    }

    if (ce.hp <= 0) {
      handleEnemyDeath(newRun, ce);
      return;
    }

    commitRun(newRun);
    if (playerStunned) {
      addLog('💫 Estás aturdido: pierdes tu turno.');
      setTimeout(() => doEnemyTurn(ce, newRun), 700);
      return;
    }
    setTimeout(() => setPlayerTurn(true), 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, commitRun, defending, meditationBuff, showFloat]);

  const handleEnemyDeath = useCallback((currentRun: RunState, ce: CombatEnemy) => {
    const res = computeKillRewards(currentRun, ce, profileRef.current);
    for (const l of res.logs) addLog(l);
    speak(res.outro);
    sfxLevelUp();
    commitProfile(res.profile);
    commitRun({ ...res.run, mode: 'combat' });
    setPostCombatData(res.postData);
    setEnemy(null);
    setSocial(null);
    setPhase('postCombat');
    setAmbushState('none');
    setAmbushTurns(0);
  }, [addLog, commitProfile, commitRun]);

  const handleDeath = useCallback((currentRun: RunState) => {
    sfxDeath();
    const prof = profileRef.current;
    const scores = [...prof.highScores, {
      cls: currentRun.className, floor: currentRun.floor, day: currentRun.day,
      score: currentRun.score, date: new Date().toLocaleDateString(),
    }].sort((a, b) => b.score - a.score).slice(0, 10);
    commitProfile({ ...prof, highScores: scores });
    // Roguelike: se pierde experiencia, técnicas y progreso de la partida.
    commitRun(null);
    setRun(currentRun);
    setScreen('death');
  }, [commitProfile, commitRun]);

  const advanceFloor = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    if (r.floor + 1 > 100) {
      const prof = profileRef.current;
      const newAscended = [...new Set([...prof.ascendedClasses, r.className])];
      const unlockHumano = newAscended.length >= 6 && !prof.unlockedClasses.includes('humano');
      const newUnlocked = unlockHumano ? [...prof.unlockedClasses, 'humano'] : prof.unlockedClasses;
      const scores = [...prof.highScores, {
        cls: r.className, floor: 100, day: r.day, score: r.score + 1000, date: new Date().toLocaleDateString(),
      }].sort((a, b) => b.score - a.score).slice(0, 10);
      commitProfile({ ...prof, ascendedClasses: newAscended, unlockedClasses: newUnlocked, highScores: scores });
      commitRun(null);
      setRun(r);
      setScreen('victory');
      return;
    }
    const res = advanceFloorState(r);
    for (const l of res.log) addLog(l);
    if (res.run.sanity <= 15 && r.sanity > 15) addLog('🧠 Tu cordura se está deshaciendo. Busca una hoguera.');
    commitRun(res.run);
    enterFloor(res.run);
    if (res.run.floor % 10 === 0) sfxBossWarning();
  }, [addLog, commitProfile, commitRun, enterFloor]);

  // ==================== DIÁLOGO ====================
  const toggleMode = useCallback((mode: 'combat' | 'dialogue') => {
    const r = runRef.current;
    if (!r) return;
    if (mode === 'dialogue') {
      if (!enemy) return;
      const soc = createSocialState(enemy.def, r.day);
      const mad = !canNegotiate(enemy.def, r.day);
      const intro = mad
        ? `👁 ${enemy.def.name} ha perdido la razón. No reconoce intenciones: solo queda la violencia.`
        : `🗣 ${enemy.def.name} te observa. Codicia ${GREED_INFO[soc.greed].icon} ${GREED_INFO[soc.greed].label}.`;
      addLog(intro);
      setSocial(soc);
      setPhase('social');
      setPlayerTurn(true);
      commitRun({ ...r, mode: 'dialogue' });
    } else {
      setSocial(null);
      setPhase('combat');
      setPlayerTurn(true);
      commitRun({ ...r, mode: 'combat' });
    }
  }, [addLog, commitRun, enemy]);

  const socialAction = useCallback((action: 'talk' | 'bribe' | 'intimidate' | 'persuade', payload?: SocialActionPayload) => {
    const r = runRef.current;
    if (!r || !enemy || !social) return;
    sfxClick();
    const res = doSocialAction(social, action, enemy.def, r, payload || {});
    for (const l of res.logs) addLog(l);
    setSocial(res.social);
    if (res.run !== r) commitRun(res.run);

    if (res.outcome === 'continue') return;

    if (res.outcome === 'fight') {
      addLog('⚔ ¡El habitante ataca!');
      setSocial(null);
      setPhase('combat');
      setPlayerTurn(true);
      commitRun({ ...res.run, mode: 'combat' });
      return;
    }

    // pass o reward: el habitante deja pasar
    const isFinal = enemy.def.isBoss && r.floor >= 100;
    if (isFinal) {
      addLog(`👑 ${enemy.def.name} te reconoce como el nuevo habitante de la sima.`);
      setEnemy(null);
      setSocial(null);
      setPhase('postCombat');
      setPostCombatData({ enemyName: `${enemy.def.name} (convencido)`, damageTaken: 0, statsGained: {} });
      commitRun({ ...res.run, mode: 'combat', score: res.run.score + 500 });
      setScreen('victory');
      return;
    }
    addLog(`🕊️ ${enemy.def.name} te deja continuar en paz.`);
    setEnemy(null);
    setSocial(null);
    setPhase('postCombat');
    setPostCombatData({ enemyName: `${enemy.def.name} (en paz)`, damageTaken: 0, statsGained: {} });
    commitRun({ ...res.run, mode: 'combat', score: res.run.score + 30 });
    setAmbushState('none');
    setAmbushTurns(0);
  }, [addLog, commitRun, enemy, social]);

  const bribeDemand = useCallback((): number | null => {
    const r = runRef.current;
    if (!r || !social || !enemy) return null;
    return getBribeDemand(social.greed, r, enemy.def);
  }, [enemy, social]);

  // ==================== POSTGAME ====================
  const enterPostgame = useCallback(() => {
    const r = runRef.current || run;
    if (!r) return;
    const pg = initPostgame(r);
    const next: RunState = { ...r, postgame: pg };
    commitRun(next);
    setScreen('postgame');
    addLog(pick(POSTGAME_INTRO));
  }, [addLog, commitRun, run]);

  const postgameAction = useCallback((action: 'await' | 'receive' | 'reject' | 'build' | 'descend' | 'sink' | 'leave', payload?: { buildingId?: string }) => {
    const r = runRef.current;
    if (!r?.postgame) return;
    sfxClick();
    const res = doPostgameAction(r.postgame, action, payload);
    for (const l of res.logs) addLog(l);
    commitRun({ ...r, postgame: res.pg, ending: res.ending || r.ending });
  }, [addLog, commitRun]);

  const finishEnding = useCallback(() => {
    commitRun(null);
    setRun(null);
    stopMusic();
    setScreen('start');
  }, [commitRun]);

  const abandonRun = useCallback(() => {
    commitRun(null);
    setRun(null);
    stopMusic();
    setScreen('start');
  }, [commitRun]);

  const goToScreen = useCallback((next: Screen) => {
    sfxClick();
    setScreen(next);
  }, []);

  // Debug / desbloqueos
  const debugUnlockAll = useCallback(() => {
    const prof = profileRef.current;
    const allNotes = FOUND_NOTES.map((_, i) => i);
    const nb: GlobalProfile['bestiary'] = {};
    ENEMIES.forEach(e => { nb[e.id] = { seen: true, killed: 5 }; });
    const allItems = [...WEAPONS.map(w => w.id), ...POTIONS.map(p => p.id), ...FOODS.map(f => f.id)];
    commitProfile({
      ...prof,
      foundNotes: allNotes,
      bestiary: nb,
      unlockedClasses: ['caballero', 'mago', 'picaro', 'paladin', 'guerrero', 'brujo', 'humano'],
      discoveredItems: allItems,
    });
  }, [commitProfile]);

  const debugEditRun = useCallback((patch: Partial<RunState>) => {
    const r = runRef.current;
    if (!r) return;
    commitRun({ ...r, ...patch });
  }, [commitRun]);

  return {
    // estado
    screen, profile, run, phase, enemy, social, floorText, combatLog,
    ambushState, ambushTurns, playerTurn, defending, meditationBuff, postCombatData,
    floatDmg, shakeEnemy, shakePlayer, hitFlash, enemyLunge, floorEvent, audioStarted,
    // setters / acciones
    setScreen, goToScreen, setFloorEvent, setPhaseDecision: () => setPhase('decision'), startAudio, updateSettings,
    startNewGame, continueGame, enterPostgame,
    doFloorDecision, resolveFloorEvent, advanceFloor, doRest, useOutsideItem,
    doCombatAction, toggleMode, socialAction, bribeDemand,
    postgameAction, finishEnding, abandonRun,
    debugUnlockAll, debugEditRun, setRun: commitRun,
    getClassAbility, getClass, getWeapon,
    // helpers para la vista
    statsOf: (r: RunState) => getEffectiveStats(r),
    BODY_PARTS,
  };
}

export type GameApi = ReturnType<typeof useGame>;
