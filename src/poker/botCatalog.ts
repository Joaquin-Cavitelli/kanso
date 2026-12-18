import {
  BotAttributes,
  BotPersonality,
  BotProfile,
  BotStrategyId,
  Difficulty,
  Player,
  SpadeRating,
} from './types.ts';

export interface BotCatalogEntry {
  id: string;
  name: string;
  initial: string;
  archetype: string;
  bio: string;
  personality: BotPersonality;
}

function personality(
  agresividad: SpadeRating,
  riesgo: SpadeRating,
  blufeo: SpadeRating,
  lectura: SpadeRating,
  analitico: SpadeRating,
  strategy: BotStrategyId
): BotPersonality {
  return { agresividad, riesgo, blufeo, lectura, analitico, strategy };
}

export const BOT_CATALOG: BotCatalogEntry[] = [
  {
    id: 'kenji',
    name: 'Kenji',
    initial: 'K',
    archetype: 'Roca metódica',
    bio: 'Me tomo cada mano con mucha calma. No me gusta regalar fichas porque sí, así que cuando me veas presionar es porque llevo algo serio.',
    personality: personality(2, 5, 1, 3, 4, 'tight_disciplined'),
  },
  {
    id: 'sora',
    name: 'Sora',
    initial: 'S',
    archetype: 'Equilibrio zen',
    bio: 'Intento mantener la cabeza fría y equilibrar cuándo atacar y cuándo frenar. Voy ajustando mi juego según lo que pide la mesa.',
    personality: personality(3, 3, 2, 3, 3, 'balanced_zen'),
  },
  {
    id: 'hana',
    name: 'Hana',
    initial: 'H',
    archetype: 'Presión intuitiva',
    bio: 'Me gusta incomodar en los botes chicos desde el principio. Si noto que dudas antes de apostar, seguramente intente llevármelo.',
    personality: personality(4, 2, 3, 4, 2, 'intuitive_pressure'),
  },
  {
    id: 'ren',
    name: 'Ren',
    initial: 'R',
    archetype: 'Analista silencioso',
    bio: 'Antes de poner una ficha miro bien las probabilidades del bote. Si los números no me cierran, prefiero soltar la mano sin drama.',
    personality: personality(2, 4, 1, 3, 5, 'analytical_fold'),
  },
  {
    id: 'mei',
    name: 'Mei',
    initial: 'M',
    archetype: 'Control de bote',
    bio: 'Cuido bastante mi stack y no me meto en líos innecesarios. Si la mesa se pone peligrosa sé frenar, pero si ligo fuerte te lo voy a cobrar.',
    personality: personality(2, 4, 2, 4, 3, 'pot_control'),
  },
  {
    id: 'akira',
    name: 'Akira',
    initial: 'A',
    archetype: 'Tiburón implacable',
    bio: 'No me gusta dejar respirar a la mesa. Suelo meter presión desde cualquier lugar para obligarte a tomar decisiones difíciles.',
    personality: personality(5, 2, 3, 3, 3, 'loose_aggressive'),
  },
  {
    id: 'kaito',
    name: 'Kaito',
    initial: 'K',
    archetype: 'Ilusionista de faroles',
    bio: 'Me divierte contar historias en la mesa. Cuando salen cartas que asustan, no me cuesta nada hacerte creer que tengo la mejor jugada.',
    personality: personality(4, 2, 5, 3, 2, 'bluff_illusionist'),
  },
  {
    id: 'haru',
    name: 'Haru',
    initial: 'H',
    archetype: 'Espíritu libre',
    bio: 'Juego sin miedo a perder fichas buscando proyectos escondidos. Entro en muchas manos y más de una vez sorprendo al final.',
    personality: personality(3, 1, 3, 2, 2, 'unpredictable_gambler'),
  },
  {
    id: 'yuki',
    name: 'Yuki',
    initial: 'Y',
    archetype: 'Mente fría',
    bio: 'Me guío por la matemática pura del póker. Evalúo qué tan fuerte es mi mano contra la tuya y casi nunca me dejo llevar por impulsos.',
    personality: personality(2, 3, 1, 3, 5, 'math_pure'),
  },
  {
    id: 'takumi',
    name: 'Takumi',
    initial: 'T',
    archetype: 'Cazador de posición',
    bio: 'Cuando me toca hablar al final suelo aprovecharlo al máximo. Si veo que todos pasan o juegan pasivo, intento robar las ciegas.',
    personality: personality(3, 3, 3, 5, 3, 'positional_hunter'),
  },
  {
    id: 'aoi',
    name: 'Aoi',
    initial: 'A',
    archetype: 'Observadora zen',
    bio: 'Presto mucha atención a cómo apuesta cada uno. Si noto que estás subiendo de más, tarde o temprano te voy a pagar para comprobarlo.',
    personality: personality(2, 3, 2, 5, 3, 'adaptive_observer'),
  },
  {
    id: 'riku',
    name: 'Riku',
    initial: 'R',
    archetype: 'Impulso audaz',
    bio: 'Me encantan los botes grandes y la acción. Si conecto aunque sea un poco con la mesa, es muy raro que me baje ante una subida.',
    personality: personality(3, 1, 2, 2, 1, 'calling_station'),
  },
  {
    id: 'natsuki',
    name: 'Natsuki',
    initial: 'N',
    archetype: 'Trampera selectiva',
    bio: 'Casi nunca faroleo, pero cuando tengo una mano enorme me gusta disimular y dejar que los demás apuesten por mí.',
    personality: personality(1, 4, 1, 5, 4, 'trap_slowplay'),
  },
  {
    id: 'daichi',
    name: 'Daichi',
    initial: 'D',
    archetype: 'Guardián del stack',
    bio: 'Para mí lo primero es cuidar mis fichas. Si siento que hay demasiado peligro en el bote, prefiero retirarme a tiempo y esperar otra mano.',
    personality: personality(1, 5, 0, 2, 3, 'stack_guardian'),
  },
  {
    id: 'yuna',
    name: 'Yuna',
    initial: 'Y',
    archetype: 'Semi-farol creativa',
    bio: 'Cuando tengo un proyecto de color o escalera suelo apostarlo fuerte. Así puedo ganar haciendo que te retires o ligando mi carta.',
    personality: personality(4, 2, 4, 2, 3, 'semi_bluff_creative'),
  },
  {
    id: 'kazuo',
    name: 'Kazuo',
    initial: 'K',
    archetype: 'Veterano clásico',
    bio: 'Juego a la vieja escuela: leo bien el ambiente de la mesa, no regalo fichas en vano y cuando ligo mi mano te hago pagar caro.',
    personality: personality(3, 4, 2, 4, 3, 'classic_veteran'),
  },
  {
    id: 'shiori',
    name: 'Shiori',
    initial: 'S',
    archetype: 'Matemática precisa',
    bio: 'Cada apuesta que hago tiene un porqué numérico. Calculo bien las odds del bote para tomar la mejor decisión posible a largo plazo.',
    personality: personality(3, 3, 2, 3, 5, 'math_precise'),
  },
  {
    id: 'tatsuya',
    name: 'Tatsuya',
    initial: 'T',
    archetype: 'Tormenta en mesa',
    bio: 'Me encanta desordenar partidas tranquilas. Suelo subir seguido y tirar faroles valientes para ver hasta dónde aguantas la presión.',
    personality: personality(5, 1, 5, 2, 2, 'extreme_aggro'),
  },
  {
    id: 'hinata',
    name: 'Hinata',
    initial: 'H',
    archetype: 'Cautela sagaz',
    bio: 'Prefiero no arriesgar de más sin motivo, aunque si veo que todos muestran debilidad no dudo en salir a llevarme el bote.',
    personality: personality(2, 4, 2, 5, 4, 'selective_opportunist'),
  },
  {
    id: 'ryota',
    name: 'Ryota',
    initial: 'R',
    archetype: 'Camaleón táctico',
    bio: 'No juego igual toda la partida: al comienzo voy con paciencia y, a medida que suben las ciegas, empiezo a apretar más fuerte.',
    personality: personality(4, 3, 3, 4, 4, 'chameleon_tactical'),
  },
];

export function toBotAttributes(p: BotPersonality): BotAttributes {
  return {
    agresividad: p.agresividad,
    riesgo: p.riesgo,
    blufeo: p.blufeo,
    lectura: p.lectura,
    analitico: p.analitico,
  };
}

export function toBotProfile(entry: BotCatalogEntry): BotProfile {
  const personalityCopy: BotPersonality = { ...entry.personality };
  return {
    id: entry.id,
    name: entry.name,
    initial: entry.initial,
    archetype: entry.archetype,
    bio: entry.bio,
    strategy: personalityCopy.strategy,
    personality: personalityCopy,
    attributes: toBotAttributes(personalityCopy),
  };
}

export function selectRandomBots(
  count: number,
  _difficulty?: Difficulty,
  rng: () => number = Math.random
): BotProfile[] {
  const safeCount = Math.max(1, Math.min(5, count));
  const pool = [...BOT_CATALOG];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, safeCount).map((entry) => toBotProfile(entry));
}

export function getBotProfileById(botId: string): BotProfile | null {
  const found = BOT_CATALOG.find(
    (entry) => entry.id === botId || entry.name.toLowerCase() === botId.toLowerCase()
  );
  return found ? toBotProfile(found) : null;
}

/**
 * Mantiene compatibilidad con llamadas existentes, devolviendo siempre
 * la personalidad permanente del personaje independiente de la dificultad.
 */
export function getBotProfileByIdAndDifficulty(
  botId: string,
  _difficulty?: Difficulty
): BotProfile | null {
  return getBotProfileById(botId);
}

export function resolveFallbackBotProfile(
  player: Pick<Player, 'id' | 'name' | 'botProfile'>,
  _difficulty: Difficulty = 'normal'
): BotProfile {
  if (player.botProfile) {
    const existing = player.botProfile;
    if (existing.personality && existing.strategy) {
      return {
        ...existing,
        attributes: existing.attributes ?? toBotAttributes(existing.personality),
      };
    }
    const catalogMatch = getBotProfileById(existing.id || existing.name);
    if (catalogMatch) return catalogMatch;
  }

  const byName = BOT_CATALOG.find(
    (entry) => entry.name.toLowerCase() === player.name.toLowerCase()
  );
  const entry = byName ?? BOT_CATALOG[Math.abs(player.id) % BOT_CATALOG.length];
  return toBotProfile(entry);
}
