import type { Greed, GameElement, PostgameState } from '../types/game';

// ==================== TEXTO DE LA HISTORIA ====================
export const HISTORIA_INTRO: string[] = [
  'La torre oscura se alza en todos los tiempos y en todos los lugares. Es una confluencia producto de la ambivalencia. Dios nos dio amor y vida, pero apartó su mirada, y esa nada ha aflorado.',
  'La torre nos llama. Si subo a su sima, conoceré todas las respuestas. No importa el motivo: la torre nos convence.',
  'Los hombres, las madres, los niños, los deformes, las bestias de la noche... todos suben. Aquí el idioma sobra: uno se entiende por el latido. Mi sangre es valiosa, mi aliento es valioso, y mi oro también. Solo debo preguntar bien quién lo quiere.',
  'Las hogueras de habitantes pasados permiten descansar. Pero descansar hace pasar los días, y con los días la razón se drena. Los que caen en la locura ya no reconocen intenciones: solo queda la violencia.',
];

export const HISTORIA_TOWER_LORE: { title: string; text: string }[] = [
  { title: 'La Torre Oscura', text: 'Edificio consciente. No se sabe qué fuerza lo manifiesta. Puede ser la purga de una línea temporal: si Dios aparta la mirada, su ausencia permite que la torre aflore. Se alimenta del dolor y de la muerte.' },
  { title: 'Los Cuatro Apuros', text: 'Existen cuatro codicias: los que comen carne y sangre codician la Sangre; los inmortales codician el Aliento de vida; los humanoides codician el Oro, incluso ahora que debería ser inútil; los hambrientos codician la Comida.' },
  { title: 'El Comercio y la Razón', text: 'El razonamiento permite comerciar. Se puede sobornar, intimidar, hablar o persuadir. Lo difícil es confiar y entenderse. Los que ya cayeron en la locura no aceptan lo que codician: cuando el hambre es demasiada, uno no piensa.' },
  { title: 'La Hoguera', text: 'Las fogatas de habitantes pasados permiten descansar el cuerpo y la cordura. Pero hacen pasar los días rápido, y la razón se drena de todos los habitantes. Cada día que pasa los vuelve más violentos.' },
  { title: 'El Combate', text: 'Combate por turnos con partes del cuerpo: cabeza, torso, brazos y piernas. Las técnicas y magias apuntan a zonas fijas. El conocimiento del enemigo vale más que la fuerza.' },
  { title: 'La Magia es Ciencia', text: 'Para nosotros la tecnología puede ser indistinguible de la magia. Las bolas de fuego tienen coste de fabricación. Existen debilidades marcadas: fuego, agua, santidad, malicia. Electro paraliza, hielo detiene, temporal acelera o retrasa.' },
  { title: 'La Sima', text: 'El que llega arriba y vence a su habitante, por combate o por diálogo, ocupa su lugar. Desde la sima se espera a los que suben, se construye un descanso o una fortaleza, y se intenta bajar hasta el piso 1 para salir... o hundirse para siempre en la oscuridad de la torre.' },
];

export const HISTORIA_DEATH_TEXTS: string[] = [
  'Tu cuerpo cae, pero tu conciencia sigue. En la torre no existe la muerte: tu cuerpo seguirá consciente aunque sea despedazado, y tu mente se vuelve parte de la niebla.',
  'No mueres. Tu conciencia se diluye en la neblina de la torre y se convierte en un habitante más.',
  'La torre te absorbe. Pierdes tus técnicas, tu experiencia y tu nombre. Solo queda un eco que llama a otros desde abajo.',
];

// ==================== CODICIA ====================
export const GREED_INFO: Record<Greed, { label: string; icon: string; desc: string }> = {
  sangre: { label: 'Sangre', icon: '🩸', desc: 'Codicia Sangre: se paga con tu vida (HP).' },
  aliento: { label: 'Aliento', icon: '💨', desc: 'Codicia Aliento: se paga con tu maná (MP).' },
  oro: { label: 'Oro', icon: '🪙', desc: 'Codicia Oro: se paga con monedas de oro.' },
  comida: { label: 'Comida', icon: '🍖', desc: 'Codicia Comida: se paga con comida de tu mochila.' },
};

export const SOCIAL_LINES = {
  talk: [
    'Bajas el arma. El habitante te mira con desconfianza, pero responde.',
    'Hablas del hambre, del frío, de la torre. El otro asiente despacio.',
    'El idioma sobra: os entendéis por el latido. La tensión baja un poco.',
    'Recuerdas en voz alta que todos vinisteis buscando respuestas. El habitante duda.',
  ],
  intimidateOk: [
    'Muestras los dientes y el arma. El habitante retrocede y prefiere no buscar problemas.',
  ],
  intimidateBribe: [
    'El habitante se asusta y te ofrece algo para que te alejes en paz.',
  ],
  intimidateFail: [
    'Tu amenaza no le impresiona. El habitante decide que la violencia es el único idioma.',
  ],
  persuadeFail: [
    'El habitante ya no reconoce tus intenciones. Solo ve a una presa.',
  ],
  bribeAccept: [
    'El habitante toma lo ofrecido. Asiente: no busca problemas.',
  ],
  bribeGenerous: [
    'El habitante se sorprende por tu generosidad. Toma lo justo y te devuelve algo.',
  ],
  bribeReject: [
    'El habitante mira lo ofrecido y lo rechaza. No es suficiente.',
  ],
  mad: [
    'Lo miras a los ojos y solo ves hambre y locura. Ya no reconoce intenciones. No hay nada que negociar.',
  ],
  calm: [
    'La tensión se deshace. El habitante te deja pasar en paz.',
  ],
  spare: [
    'Perdonas al habitante y le das lo que puedes. La santidad te reconforta.',
  ],
};

// ==================== PARTES DEL CUERPO ====================
export interface BodyPart {
  id: 'cabeza' | 'torso' | 'brazos' | 'piernas';
  name: string;
  icon: string;
  desc: string;
  damageMult: number;   // multiplicador de daño base
  hitPenalty: number;   // probabilidad de fallar por ser zona pequeña
  effect?: string;      // efecto al acertar
}

export const BODY_PARTS: BodyPart[] = [
  { id: 'torso', name: 'Torso', icon: '🎯', desc: 'Zona amplia. Daño normal.', damageMult: 1, hitPenalty: 0 },
  { id: 'cabeza', name: 'Cabeza', icon: '🗣️', desc: 'Daño ×1.3. Puede aturdir. Más fácil de fallar.', damageMult: 1.3, hitPenalty: 15, effect: 'stun' },
  { id: 'brazos', name: 'Brazos', icon: '💪', desc: 'Daño ×0.85. Reduce la fuerza del enemigo.', damageMult: 0.85, hitPenalty: 5, effect: 'weakenAtk' },
  { id: 'piernas', name: 'Piernas', icon: '🦵', desc: 'Daño ×0.85. Reduce la velocidad del enemigo.', damageMult: 0.85, hitPenalty: 5, effect: 'slow' },
];

// ==================== ELEMENTOS ====================
export const ELEMENT_INFO: Record<GameElement, { label: string; icon: string }> = {
  physical: { label: 'Físico', icon: '⚔️' },
  fire: { label: 'Fuego', icon: '🔥' },
  water: { label: 'Agua', icon: '💧' },
  holy: { label: 'Santidad', icon: '✝️' },
  dark: { label: 'Malicia', icon: '🌑' },
  poison: { label: 'Veneno', icon: '☠️' },
  arcane: { label: 'Arcano', icon: '🔮' },
  electric: { label: 'Electro', icon: '⚡' },
  ice: { label: 'Hielo', icon: '❄️' },
  temporal: { label: 'Temporal', icon: '⏳' },
};

/** Elemento de cada habilidad según la Historia (la magia es conocimiento). */
export const ABILITY_ELEMENTS: Record<string, GameElement> = {
  piroexplosion: 'fire',
  piro_brujo: 'fire',
  fuego_acido: 'poison',
  proyectil_arcano: 'arcane',
  llama_divina: 'holy',
  lagrimas_luz: 'holy',
  luz_cegadora: 'holy',
  palabra_prohibida: 'dark',
  sombra_vampirica: 'dark',
  paranoia_mag: 'dark',
  canto_distorsionado: 'temporal',
  magia_primordial: 'temporal',
  encantamiento_austral: 'ice',
  toque_gelido: 'ice',
  lamento: 'ice',
  mirada_paralizante: 'electric',
  juicio_final: 'holy',
  caida_cielo: 'holy',
  trono_cenizas: 'fire',
  nube_toxica: 'poison',
  plaga_mayor: 'poison',
  cepa_mutante: 'poison',
  tormenta_hojas: 'water',
  viento_cortante: 'water',
  corona_solar: 'fire',
  caos_dimensional: 'arcane',
  condena_arcana: 'arcane',
  juicio_luminoso: 'holy',
};

/** Debilidades y resistencias por criatura. */
export const ENEMY_ELEMENTS: Record<string, { weak?: GameElement[]; resist?: GameElement[] }> = {
  hombre_lobo: { weak: ['fire', 'holy'], resist: ['dark'] },
  vampiro: { weak: ['holy', 'fire'], resist: ['dark', 'poison'] },
  clerigo_falso: { weak: ['holy'], resist: ['dark'] },
  zombie: { weak: ['fire', 'holy'], resist: ['poison', 'dark'] },
  bestia_alada: { weak: ['ice', 'electric'] },
  angel_fuego: { weak: ['water', 'ice'], resist: ['fire', 'holy'] },
  rueda_ojos: { weak: ['temporal', 'electric'] },
  querubin: { weak: ['dark', 'ice'], resist: ['holy'] },
  tetracosa: { weak: ['arcane'] },
  falsa_deidad: { weak: ['holy', 'temporal'], resist: ['dark', 'fire'] },
  lucifer: { weak: ['holy'], resist: ['dark', 'fire'] },
  serafin: { weak: ['dark', 'ice'], resist: ['holy'] },
  humano_loco: { weak: ['temporal', 'holy'] },
  locura: { weak: ['holy', 'temporal'] },
  sombra: { weak: ['holy', 'fire'], resist: ['dark', 'ice'] },
  codice: { weak: ['fire', 'electric'] },
  fantasma: { weak: ['holy', 'temporal'], resist: ['physical', 'poison'] },
  canibal: { weak: ['fire', 'water'] },
  rey_pagano: { weak: ['holy'] },
  inhumano: { weak: ['holy', 'fire'] },
  mutante: { weak: ['fire', 'ice'] },
  jorobado: { weak: ['holy'] },
  hojalata: { weak: ['electric', 'water'], resist: ['physical', 'fire'] },
  arquero_elfo: { weak: ['fire', 'dark'] },
  espadachin_elfo: { weak: ['fire', 'electric'] },
  mago_elfo: { weak: ['fire', 'ice'] },
  arcanista_elfo: { weak: ['temporal', 'electric'] },
  elfo_extrano: { weak: ['temporal'] },
  merlin: { weak: ['temporal'] },
  armadura: { weak: ['electric', 'water'], resist: ['physical', 'fire'] },
  perro: { weak: ['fire', 'holy'] },
  felino: { weak: ['fire', 'electric'] },
  pudu: { weak: ['fire'] },
  coipo: { weak: ['electric'] },
  portador_peste: { weak: ['fire', 'holy'], resist: ['poison'] },
  maestro_pestes: { weak: ['fire', 'holy'], resist: ['poison'] },
  creador_virus: { weak: ['fire', 'holy'], resist: ['poison'] },
  mujer_amable: { weak: ['temporal'] },
  fieras: { weak: ['fire', 'ice'] },
  leon_negro: { weak: ['holy', 'fire'], resist: ['dark'] },
  cazador: { weak: ['temporal'] },
  oso: { weak: ['fire', 'ice'] },
};

export const ELEMENTAL_EFFECTS: Record<GameElement, string> = {
  physical: 'Daño físico normal.',
  fire: 'Puede causar quemadura.',
  water: 'Puede empapar y ralentizar.',
  holy: 'Daño extra a criaturas oscuras. Suma santidad.',
  dark: 'Daño extra a criaturas santas. Resta santidad.',
  poison: 'Puede envenenar.',
  arcane: 'Ignora parte de la defensa.',
  electric: 'Puede paralizar (aturdir).',
  ice: 'Puede ralentizar o detener.',
  temporal: 'Acelera o retrasa: cambia la velocidad de turno.',
};

// ==================== HOGUERA / DÍAS ====================
export const BONFIRE_TEXTS: string[] = [
  'Encuentras una hoguera de un habitante pasado. El fuego aún vive. Te sientas y el cuerpo agradece la pausa.',
  'Una fogata improvisada entre escombros. Descansas, pero sientes que el tiempo de la torre se escapa.',
  'Alguien dejó leña y una piedra para sentarse. Descansas un rato. Al abrir los ojos, otro día ha pasado.',
  'El calor de la hoguera te devuelve un trozo de cordura. La torre, mientras tanto, se vuelve más violenta.',
];

export const DAY_ADVANCE_TEXTS: string[] = [
  'Pasa un día. La torre se retuerce y los habitantes se vuelven más violentos.',
  'Otro día en la torre. Tu cordura se drena un poco más.',
  'El tiempo pasa aquí de forma extraña. Los habitantes están más locos que ayer.',
];

// ==================== POSTGAME ====================
export const POSTGAME_INTRO: string[] = [
  'La cima está vacía. Derrotaste a su habitante, por combate o por diálogo. Ahora tú ocupas su lugar.',
  'Desde la sima ves subir a otros viajeros, medio locos, con los recursos que traen los más fuertes. Puedes recibirlos, construir un descanso... o intentar bajar.',
];

export const POSTGAME_VISITORS: string[] = [
  'Un viajero llega a la sima. Tiene las manos temblorosas y los ojos cansados.',
  'Alguien sube los últimos escalones arrastrando los pies. Murmura nombres que no recuerda.',
  'Un peregrino exhausto se derrumba ante ti. Trae poco consigo, pero ha llegado hasta arriba.',
  'Un superviviente te mira como si fueras la respuesta. Espera algo de ti.',
];

export const POSTGAME_BUILDINGS: { id: string; name: string; icon: string; cost: Partial<PostgameState>; desc: string }[] = [
  { id: 'fogata', name: 'Fogata', icon: '🔥', cost: { food: 2 }, desc: 'Un descanso para los que suben. Recuperan cuerpo y algo de cordura.' },
  { id: 'altar', name: 'Altar', icon: '🕯️', cost: { gold: 5 }, desc: 'Un lugar para rezar. Los visitantes conservan más razón.' },
  { id: 'trampa', name: 'Trampa', icon: '⛓️', cost: { blood: 2 }, desc: 'Defensa de la sima. Disuade a los visitantes violentos.' },
  { id: 'almacen', name: 'Almacén', icon: '📦', cost: { gold: 10, food: 2 }, desc: 'Guarda recursos de los que suben. Aumenta tus reservas cada día.' },
];

export const POSTGAME_ENDINGS = {
  sink: 'Te hundes en la oscuridad de la torre. Dejas de ser un viajero para convertirte en un habitante más, condenado a no salir jamás. La torre te acoge.',
  leave: 'Sales de la torre al amanecer. El sol te ciega. Por primera vez en días respiras aire que no sabe a metal... y mueres. Fuera de la torre, la muerte es un punto final.',
  remain: 'Sigues en la sima. Los visitantes continuarán llegando. Tal vez algún día reúnas fuerzas para bajar.',
} as const;
