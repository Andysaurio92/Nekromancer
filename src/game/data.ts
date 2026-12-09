/**
 * Game Data & Constants for NEKROMANCER: Rise of the Feline God
 */
import { ArmorData, BossConfig, CatAccessoryId, CatBreedId, EnchantmentData, SkillData, WeaponData, WorldConfig } from './types';

export const WORLDS_DATA: WorldConfig[] = [
  {
    id: 1,
    name: 'Los Suburbios del Basurero',
    subtitle: 'Niveles 1 al 10',
    theme: 'Fábricas en ruinas, lluvia constante, desguaces industriales.',
    skyColorTop: '#0a0d14',
    skyColorBottom: '#1a2233',
    groundColor1: '#12161f',
    groundColor2: '#1c2430',
    gridColor: 'rgba(56, 189, 248, 0.25)',
    ambientParticle: 'rain',
  },
  {
    id: 2,
    name: 'Las Minas de Magma y Vapor',
    subtitle: 'Niveles 11 al 20',
    theme: 'Rocas incandescentes, tuberías a presión, fundiciones de hierro forzado.',
    skyColorTop: '#1a0505',
    skyColorBottom: '#3d120a',
    groundColor1: '#260a0a',
    groundColor2: '#3e1610',
    gridColor: 'rgba(249, 115, 22, 0.35)',
    ambientParticle: 'ash',
  },
  {
    id: 3,
    name: 'La Selva de Concreto y Cemento',
    subtitle: 'Niveles 21 al 30',
    theme: 'Rascacielos brutalistas cubiertos de maleza, puentes colgantes, lluvia ácida.',
    skyColorTop: '#04140c',
    skyColorBottom: '#0e2b1b',
    groundColor1: '#0d1f14',
    groundColor2: '#183321',
    gridColor: 'rgba(52, 211, 153, 0.28)',
    ambientParticle: 'acid',
  },
  {
    id: 4,
    name: 'La Fortaleza Acorazada',
    subtitle: 'Niveles 31 al 40',
    theme: 'Instalaciones militares de alta tecnología, torretas láser, laboratorios químicos.',
    skyColorTop: '#0c071a',
    skyColorBottom: '#22143d',
    groundColor1: '#181028',
    groundColor2: '#2a1b42',
    gridColor: 'rgba(168, 85, 247, 0.35)',
    ambientParticle: 'sparks',
  },
  {
    id: 5,
    name: 'El Palacio Celestial del Gran Mandril',
    subtitle: 'Niveles 41 al 50',
    theme: 'Templos dorados sobre las nubes, estatuas gigantescas de Wukong, mármol y fuego divino.',
    skyColorTop: '#1e1403',
    skyColorBottom: '#422e07',
    groundColor1: '#332306',
    groundColor2: '#523a09',
    gridColor: 'rgba(234, 179, 8, 0.4)',
    ambientParticle: 'golden_feathers',
  },
];

export const WEAPONS_DATA: WeaponData[] = [
  {
    id: 'pistol_scrap',
    name: 'Pistola de Chatarra',
    worldReq: 1,
    baseDamage: 14,
    fireRate: 0.28,
    spread: 1,
    bulletSpeed: 720,
    cost: 0,
    description: 'Encontrada entre los escombros del refugio. Disparo físico fiable con munición de 9mm reciclada.',
    color: '#a855f7',
  },
  {
    id: 'pistol_shadow',
    name: 'Pistola Doble Sombra',
    worldReq: 1,
    baseDamage: 24,
    fireRate: 0.18,
    spread: 1,
    bulletSpeed: 780,
    cost: 350,
    description: 'Doble recámara forjada con aleación oscura. Alta cadencia cinética y precisión limpia.',
    color: '#c084fc',
  },
  {
    id: 'shotgun_fang',
    name: 'Escopeta Colmillo Cortado',
    worldReq: 2,
    baseDamage: 18, // per pellet x 5 = 90 max
    fireRate: 0.55,
    spread: 5,
    bulletSpeed: 620,
    cost: 950,
    description: 'Abanico brutal de 5 perdigones de acero sólido a corta y media distancia.',
    color: '#f97316',
  },
  {
    id: 'gatling_kitty',
    name: 'Rifle de Asalto "Gatling Minina"',
    worldReq: 3,
    baseDamage: 20,
    fireRate: 0.08,
    spread: 1,
    bulletSpeed: 840,
    cost: 2400,
    description: 'Tambor rotativo de seis cañones. Desata una ráfaga supersónica continua de plomo puro.',
    color: '#22c55e',
  },
  {
    id: 'plasma_cannon',
    name: 'Cañón Pesado de Energía',
    worldReq: 4,
    baseDamage: 96,
    fireRate: 0.45,
    spread: 1,
    bulletSpeed: 600,
    cost: 5500,
    description: 'Proyectiles de energía comprimida de alto calibre con impacto devastador a un objetivo.',
    color: '#38bdf8',
  },
  {
    id: 'lightning_rifle',
    name: 'Rifle de Precisión Imperial',
    worldReq: 5,
    baseDamage: 88,
    fireRate: 0.34,
    spread: 1,
    bulletSpeed: 880,
    cost: 12000,
    description: 'Cañón largo de calibre divino. Daño masivo por impacto directo; ideal para encantar con almas.',
    color: '#eab308',
  },
];

export const ARMORS_DATA: ArmorData[] = [
  {
    id: 'leather_harness',
    name: 'Arnés de Cuero Rebelde',
    worldReq: 1,
    maxHpBonus: 50,
    speedBonus: 0.05,
    physDmgReduction: 0,
    dodgeChance: 0,
    hasRevive: false,
    cost: 200,
    description: 'Ligero y elástico, usado por las cuadrillas de rescate de animales.',
  },
  {
    id: 'lead_vest',
    name: 'Chaleco Antibalas de Plomo',
    worldReq: 2,
    maxHpBonus: 150,
    speedBonus: 0,
    physDmgReduction: 0.10,
    dodgeChance: 0,
    hasRevive: false,
    cost: 800,
    description: 'Placas de plomo forjadas en las calderas de vapor. Absorbe 10% del impacto físico.',
  },
  {
    id: 'simian_exo',
    name: 'Armadura Exoesquelética Simia',
    worldReq: 3,
    maxHpBonus: 350,
    speedBonus: 0.04,
    physDmgReduction: 0.15,
    dodgeChance: 0,
    hasRevive: false,
    cost: 2000,
    description: 'Reciclada de un oficial gorila abatido. Otorga inmunidad al retroceso y +350 HP.',
  },
  {
    id: 'graphene_cuirass',
    name: 'Coraza de Grafeno Táctico',
    worldReq: 4,
    maxHpBonus: 700,
    speedBonus: 0.08,
    physDmgReduction: 0.20,
    dodgeChance: 0.15,
    hasRevive: false,
    cost: 4500,
    description: 'Fibras moleculares de alta densidad militar. 15% de probabilidad de esquiva pasiva.',
  },
  {
    id: 'shadow_mantle',
    name: 'Manto de Sombras del Inframundo',
    worldReq: 5,
    maxHpBonus: 1500,
    speedBonus: 0.12,
    physDmgReduction: 0.25,
    dodgeChance: 0.20,
    hasRevive: true,
    cost: 10000,
    description: 'Tejido con el fuego eterno de Tártaro. Revive al portador una vez por partida con 50% de HP.',
  },
];

export const SKILLS_DATA: SkillData[] = [
  {
    id: 'fireball',
    name: 'Llama Espectral',
    unlockLevel: 1,
    cooldown: 5,
    description: 'Lanza una bola de fuego violeta en línea recta que atraviesa y calcina a los enemigos.',
    icon: 'fireball',
  },
  {
    id: 'claws',
    name: 'Garras del Inframundo',
    unlockLevel: 5,
    cooldown: 12,
    description: 'Zarpazo sombrío en cono que desgarra a media distancia e inflige hemorragia continua por 4 segundos.',
    icon: 'claws',
  },
  {
    id: 'shield',
    name: 'Aura del Rey Muerto',
    unlockLevel: 15,
    cooldown: 25,
    description: 'Escudo temporal de almas que absorbe daño masivo y ralentiza a los enemigos cercanos un 30%.',
    icon: 'shield',
  },
  {
    id: 'meteors',
    name: 'Lluvia de Meteoros de Tártaro',
    unlockLevel: 25,
    cooldown: 40,
    description: 'Bombardeo celestial de fuego fatuo que cae sobre todos los gorilas en la pantalla.',
    icon: 'meteors',
  },
  {
    id: 'frenzy',
    name: 'Furia de las Nueve Vidas',
    unlockLevel: 40,
    cooldown: 60,
    description: 'Estado frenético durante 8 segundos: cadencia de tiro x2, invulnerabilidad al retroceso y 10% robo de vida.',
    icon: 'frenzy',
  },
];

export const BOSSES_DATA: BossConfig[] = [
  {
    id: 'krag',
    level: 5,
    name: 'Krag, el Rompehuesos de la Cantera',
    subtitle: 'Mini-Jefe de los Suburbios',
    world: 1,
    isWorldBoss: false,
    maxHp: 1350,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Krag', text: '¡Jajaja! ¿Oís cómo chillan estos conejitos en su jaula? ¡Música para mis oídos!' },
        { speaker: 'Tártaro (Gato)', text: 'Ese silbato de capataz en tu cuello... Sonó la noche que encadenaste a mi familia.' },
        { speaker: 'Krag', text: '¿Un gato con pistola? ¡Voy a convertirte en alfombra con mi poste de hierro!' }
      ],
      motivation: 'El silbato de capataz de Krag confirmó su participación directa en el asalto al refugio. Es hora de romper sus huesos.'
    }
  },
  {
    id: 'gortash',
    level: 10,
    name: "General Gor'Tash, Verdugo del Vertedero",
    subtitle: 'Jefe del Mundo 1',
    world: 1,
    isWorldBoss: true,
    maxHp: 3200,
    cinematicIntro: {
      dialogue: [
        { speaker: "Gor'Tash", text: '¡Vaya, la rata con bigotes sobrevivió a la viga de acero! (Escupe el puro al suelo).' },
        { speaker: "Gor'Tash", text: 'Qué lástima que tu familia ya esté encadenada en las calderas de vapor del Mundo 2... Jamás saldrán con vida.' },
        { speaker: 'Tártaro (Gato)', text: 'Firmaste su orden de deportación. Tu excavadora será tu ataúd.' }
      ],
      motivation: 'Gor\'Tash firmó la orden de deportación de los cachorros. Arrebátale la hoja de ruta hacia las minas de magma.'
    }
  },
  {
    id: 'vulcano',
    level: 15,
    name: 'Vulcano, el Maestro Fundidor',
    subtitle: 'Mini-Jefe de las Minas',
    world: 2,
    isWorldBoss: false,
    maxHp: 4800,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Vulcano', text: '¡Más carbón! ¡El metal fundido nunca duerme! Las cadenas electromagnéticas para los cachorros deben estar listas hoy.' },
        { speaker: 'Tártaro (Gato)', text: 'Ningún ser indefenso volverá a sentir el ardor de tu hierro.' },
        { speaker: 'Vulcano', text: '¡Te bañaré en escoria hirviente, bola de pelos!' }
      ],
      motivation: 'Detener la fundición de cadenas que esclavizan a los cachorros y vengar a los prisioneros quemados.'
    }
  },
  {
    id: 'vonsimian',
    level: 20,
    name: 'Barón Von Simian, El Capataz del Monorriel',
    subtitle: 'Jefe del Mundo 2',
    world: 2,
    isWorldBoss: true,
    maxHp: 8200,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Von Simian', text: '¡Magnífico espécimen! Reconozco ese lazo de captura: lo usé personalmente para atar a tu compañera gata.' },
        { speaker: 'Von Simian', text: 'Es terca en los túneles de vapor. Quizá romperte los huesos frente a ella la vuelva más dócil.' },
        { speaker: 'Tártaro (Gato)', text: 'Este monorriel no llegará al palacio de Wukong. Tu vuelo termina aquí.' }
      ],
      motivation: 'Interceptar el convoy de transporte hacia la capital y borrar la arrogante sonrisa del Barón.'
    }
  },
  {
    id: 'baboon',
    level: 25,
    name: 'El Francotirador Fantasma, Cabo Baboon',
    subtitle: 'Mini-Jefe de la Selva de Cemento',
    world: 3,
    isWorldBoss: false,
    maxHp: 11000,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Baboon', text: '(Mira láser roja en la frente del gato) Una bala... limpia y fría. Las guerrillas de animales caen como moscas.' },
        { speaker: 'Tártaro (Gato)', text: 'Has cazado a muchos inocentes desde las alturas. Ahora el depredador eres tú.' },
        { speaker: 'Baboon', text: '¡Nadie esquiva el visor del Cabo Baboon!' }
      ],
      motivation: 'Despejar el nido de francotiradores que diezma a la resistencia en los rascacielos.'
    }
  },
  {
    id: 'madamechimp',
    level: 30,
    name: 'Madame Chimp, La Inquisidora Mental',
    subtitle: 'Jefe del Mundo 3',
    world: 3,
    isWorldBoss: true,
    maxHp: 15500,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Madame Chimp', text: 'Ríndete, dios destronado... Puedo ver en tu mente el dolor de tu familia torturada. En este cuerpo diminuto, no eres más que presa.' },
        { speaker: 'Tártaro (Gato)', text: 'Mis recuerdos no son mi debilidad, sino el combustible de mi fuego eterno.' },
        { speaker: 'Madame Chimp', text: '¡Que tus propios sentidos se vuelvan contra ti! ¡Arrodíllate!' }
      ],
      motivation: 'Destruir el núcleo psíquico de propaganda que mantiene aterrada a la población esclava.'
    }
  },
  {
    id: 'buro',
    level: 35,
    name: 'Comandante Buro, La Muralla de Acero',
    subtitle: 'Mini-Jefe de la Fortaleza',
    world: 4,
    isWorldBoss: false,
    maxHp: 20500,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Buro', text: '¡Nadie cruza este puente! ¡Mis escudos repelen cualquier disparo del mundo exterior!' },
        { speaker: 'Tártaro (Gato)', text: 'Detrás de esa compuerta están los cautivos de honor. No vas a detenerme.' },
        { speaker: 'Buro', text: '¡Te aplastaré como a un insecto contra los muros de la ciudadela!' }
      ],
      motivation: 'Romper la barrera impenetrable que custodia la torre central de la fortaleza acorazada.'
    }
  },
  {
    id: 'goliath',
    level: 40,
    name: 'Goliath Cyber-Kong, El Coloso Biomecánico',
    subtitle: 'Jefe del Mundo 4',
    world: 4,
    isWorldBoss: true,
    maxHp: 29000,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Goliath', text: '¡SISTEMA ACTIVADO! OBJETIVO FELINO IDENTIFICADO. PURGA INMEDIATA.' },
        { speaker: 'Tártaro (Gato)', text: '(Mira hacia arriba) ¡La jaula... Están ahí arriba! ¡Resistan cachorros!' },
        { speaker: 'Goliath', text: 'PROTOCOLO DE EJECUCIÓN INICIADO. LA JAULA SE ABRIRÁ EN EL VACÍO SI INTERFIERES.' }
      ],
      motivation: 'Salvar a la familia antes de que la maquinaria cibernética la pulverice.'
    }
  },
  {
    id: 'twins',
    level: 45,
    name: 'Los Gemelos Dorados: Jin & Yin',
    subtitle: 'Mini-Jefe del Palacio Celestial',
    world: 5,
    isWorldBoss: false,
    maxHp: 36000,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Jin', text: 'Ningún ser impuro tocará los pies del Emperador Wukong.' },
        { speaker: 'Yin', text: 'Dos cuerpos, una sola alma imperial. Tu viaje termina ante las puertas celestiales.' },
        { speaker: 'Tártaro (Gato)', text: 'Miles de esclavos murieron labrando este oro. Vengo a cobrar cada vida.' }
      ],
      motivation: 'El último obstáculo antes del trono imperial de Wukong.'
    }
  },
  {
    id: 'wukong',
    level: 50,
    name: 'WUKONG, EL REY PRIMATE',
    subtitle: 'Soberano Celestial y Azote del Inframundo',
    world: 5,
    isWorldBoss: true,
    maxHp: 65000,
    cinematicIntro: {
      dialogue: [
        { speaker: 'Wukong', text: 'Te recuerdo, Tártaro, Dios del Inframundo. Cuando caíste del cielo, no fuiste más que una estrella fugaz olvidada.' },
        { speaker: 'Wukong', text: '¿Y ahora vienes a mi trono luciendo como el más insignificante de los parásitos? Tu familia presenciará cómo extingo tu última lágrima.' },
        { speaker: 'Tártaro (Gato)', text: '(Sus garras arden en fuego violeta del Tártaro) Creyeron arrebatarme todo. No saben que la muerte camina en cuatro patas. ¡Wukong, pagarás por cada cadena!' }
      ],
      motivation: 'El enfrentamiento definitivo por la libertad de todas las especies y la soberanía del inframundo.'
    }
  }
];

export const INTRO_SCENES = [
  {
    title: 'La Caída del Soberano',
    narration: '«Fui Tártaro, el Soberano del Fuego Eterno y Señor del Inframundo. Durante eones goberné las almas de los caídos... hasta que la Rebelión Primigenia abrió las fallas de mi reino. Derrocado por los titanes celestiales, fui despojado de mi divinidad y arrojado al plano terrenal...»',
    bg: 'from-purple-950 via-slate-950 to-black',
    accent: '#a855f7'
  },
  {
    title: 'El Recién Llegado',
    narration: 'Un haz de luz espectral cae sobre un callejón fangoso. Del humo no surge un coloso llameante, sino un pequeño gatito negro de ojos morados brillantes. El protagonista se mira las patas confundido, bufando con furiosa indignación.',
    bg: 'from-slate-900 via-indigo-950 to-black',
    accent: '#818cf8'
  },
  {
    title: 'El Refugio y la Manada',
    narration: 'Pasan las semanas. El gato encuentra refugio en una colonia clandestina en las afueras de la urbe industrial de los simios: conoce a una gata atigrada y a tres cachorros huérfanos que lo adoptan como su líder y familia. Por primera vez en la eternidad, siente una paz desconocida.',
    bg: 'from-amber-950 via-slate-900 to-black',
    accent: '#f59e0b'
  },
  {
    title: 'La Redada de los Gorilas',
    narration: 'La tierra tiembla. Decenas de gorilas fuertemente armados con cadenas electromagnéticas irrumpen en el refugio. Derriban las chozas y encierran a la familia del gato en una jaula de hierro para llevarlos a los campos de trabajos forzados en las minas de magma.',
    bg: 'from-red-950 via-slate-950 to-black',
    accent: '#ef4444'
  },
  {
    title: 'El Resurgir del Dios Felino',
    narration: 'Una bota blindada estrella al gato contra los escombros y una viga de acero cae encima de él. Creyéndolo muerto, los gorilas se marchan entre carcajadas brutales. Entre la chatarra ensangrentada, sus ojos negros vuelven a arder con la llama violeta del Tártaro. Debajo de unos tablones encuentra una vieja pistola táctica 9mm. El gato empuña el arma con sus patas delanteras en postura bípeda...\n\n«Creyeron arrebatarme todo. No saben que la muerte camina en cuatro patas. Wukong pagará por cada cadena.»',
    bg: 'from-purple-950 via-fuchsia-950 to-black',
    accent: '#c084fc'
  }
];

export const ENDING_SCENES = [
  {
    title: 'La Ruptura del Báculo',
    narration: 'Con un último impacto cargado de toda la energía de las almas del Inframundo, el legendario báculo Ruyi Jingu Bang de Wukong se quiebra en dos. El titán simio cae de rodillas, jadeando mientras su cuerpo se disuelve en cenizas doradas que el viento del palacio dispersa hacia el abismo.',
    bg: 'from-amber-950 via-yellow-950 to-black',
    accent: '#fbbf24'
  },
  {
    title: 'El Rescate Milagroso',
    narration: 'La cadena de la jaula se rompe. Con un salto supremo en el último segundo, el gato dispara un cable de energía espectral hacia el gancho del techo y asegura la jaula con sus propias garras a centímetros de la caída libre.',
    bg: 'from-purple-950 via-indigo-950 to-black',
    accent: '#a855f7'
  },
  {
    title: 'El Abrazo en Libertad',
    narration: 'La compuerta de la jaula se abre. Su compañera gata y los tres pequeños cachorros saltan a abrazarlo entre lágrimas y ronroneos. El protagonista frota su cabeza contra ellos, soltando el arma humeante en el suelo de mármol.',
    bg: 'from-emerald-950 via-slate-900 to-black',
    accent: '#34d399'
  },
  {
    title: 'La Gran Liberación Animal',
    narration: 'Se abren las compuertas de todas las minas y fortalezas del continente. Millones de ciervos, conejos, lobos, aves y gatos salen a la luz del sol rompiendo sus cadenas, mientras los batallones de gorilas arrojan sus armas y se rinden incondicionalmente.',
    bg: 'from-sky-950 via-slate-900 to-black',
    accent: '#38bdf8'
  },
  {
    title: 'La Coronación del Dios Felino',
    narration: 'En la plaza central del Palacio Dorado, ante una multitud infinita de todas las especies redimidas, una delegación de animales sabios coloca una corona forjada en obsidiana y gemas celestiales sobre la cabeza del pequeño gato.',
    bg: 'from-violet-950 via-amber-950 to-black',
    accent: '#c084fc'
  },
  {
    title: 'El Protector Eterno',
    narration: 'El gato se sienta en el gran trono imperial con su familia recostada a sus patas. Sus ojos vuelven a brillar con una llama morada pacífica, no de venganza, sino de soberanía eterna.\n\n«El Inframundo perdió a un carcelero. El mundo ganó a un Protector. Larga vida al Rey Felino.»\n\n¡MODO INFRAMUNDO HEROICO (NG+) DESBLOQUEADO!',
    bg: 'from-purple-950 via-black to-slate-950',
    accent: '#d8b4fe'
  }
];

export const CAT_BREEDS: {
  id: CatBreedId;
  name: string;
  tagline: string;
}[] = [
  {
    id: 'bombay',
    name: 'Bombay Sombrío',
    tagline: 'Silueta ágil clásica del Inframundo, orejas afiladas y pelaje satinado.',
  },
  {
    id: 'maine_coon',
    name: 'Maine Coon Colosal',
    tagline: 'Hombros anchos, melena real en el cuello, mechones en las orejas y cola frondosa.',
  },
  {
    id: 'siamese',
    name: 'Siamés Espectral',
    tagline: 'Porte esbelto veloz, orejas altas y puntas sombreadas de guerrero ninja.',
  },
  {
    id: 'sphynx',
    name: 'Esfinge Abisal',
    tagline: 'Anatomía estilizada esculpida con enormes orejas de murciélago y porte regio.',
  },
  {
    id: 'persian',
    name: 'Persa Imperial',
    tagline: 'Mejillas esponjosas, contextura robusta y presencia imponente de guardián.',
  },
];

export const CAT_FUR_PALETTES: {
  id: string;
  name: string;
  primary: string;
  secondary: string;
}[] = [
  { id: 'abyss', name: 'Negro Abisal', primary: '#1b122b', secondary: '#4c1d95' },
  { id: 'astral', name: 'Blanco Astral', primary: '#e2e8f0', secondary: '#94a3b8' },
  { id: 'solar', name: 'Naranja Atigrado', primary: '#ea580c', secondary: '#fbbf24' },
  { id: 'storm', name: 'Gris Tormenta', primary: '#475569', secondary: '#94a3b8' },
  { id: 'crimson', name: 'Carmesí Infierno', primary: '#7f1d1d', secondary: '#ef4444' },
  { id: 'gold', name: 'Dorado Divino', primary: '#b45309', secondary: '#fde047' },
];

export const CAT_EYE_COLORS: {
  id: string;
  name: string;
  color: string;
}[] = [
  { id: 'violet', name: 'Violeta Tártaro', color: '#e879f9' },
  { id: 'cyan', name: 'Cian Etéreo', color: '#22d3ee' },
  { id: 'amber', name: 'Ámbar Solar', color: '#fbbf24' },
  { id: 'emerald', name: 'Esmeralda Tóxica', color: '#34d399' },
  { id: 'crimson', name: 'Carmesí Sangre', color: '#f43f5e' },
  { id: 'celestial', name: 'Blanco Celestial', color: '#f8fafc' },
];

export const CAT_ACCESSORIES: {
  id: CatAccessoryId;
  name: string;
  description: string;
}[] = [
  { id: 'cloak', name: 'Capa del Inframundo', description: 'Manto oscuro con gema espectral en el pecho.' },
  { id: 'crown', name: 'Corona de Obsidiana', description: 'Corona real de oro y espinas oscuras.' },
  { id: 'visor', name: 'Visor Cibernético', description: 'Gafa táctica holográfica de alta precisión.' },
  { id: 'scarf', name: 'Bufanda Carmesí', description: 'Bufanda de batalla ondeante alrededor del cuello.' },
  { id: 'horns', name: 'Cuernos Demoníacos', description: 'Cuernos curvos forjados en fuego abisal.' },
  { id: 'halo', name: 'Aureola Divina', description: 'Anillo flotante de energía celestial.' },
  { id: 'none', name: 'Sin Accesorio', description: 'Estilo puro y natural de combate.' },
];

export const ENCHANTMENTS_DATA: EnchantmentData[] = [
  {
    id: 'flama',
    name: 'Flama del Tártaro',
    subtitle: 'Combustión Continua + Daño Ígneo',
    accentColor: '#f97316',
    glowHex: '#fb923c',
    description: 'Imbuye cada proyectil con fuego abisal que incinera a los enemigos durante 4 segundos.',
    tiers: [
      { tier: 1, soulCost: 60, summary: '+10% daño y quemadura de 10 dmg/s' },
      { tier: 2, soulCost: 140, summary: '+20% daño y quemadura de 18 dmg/s' },
      { tier: 3, soulCost: 260, summary: '+32% daño y quemadura infernal de 30 dmg/s' },
    ],
  },
  {
    id: 'hielo',
    name: 'Hielo Espectral',
    subtitle: 'Escarcha Ralentizadora + Congelación',
    accentColor: '#38bdf8',
    glowHex: '#67e8f9',
    description: 'Ralentiza constantemente a los simios y puede congelarlos por completo para causar daño crítico por ruptura.',
    tiers: [
      { tier: 1, soulCost: 65, summary: 'Ralentiza 3.2s + 18% prob. de congelar 1.6s' },
      { tier: 2, soulCost: 150, summary: 'Ralentiza 3.2s + 30% prob. de congelar 2.0s (+15% ruptura)' },
      { tier: 3, soulCost: 280, summary: 'Ralentiza 3.2s + 45% prob. de congelar 2.5s (+30% ruptura)' },
    ],
  },
  {
    id: 'recarga',
    name: 'Recarga Crono-Sónica',
    subtitle: 'Cadencia Acelerada + Enfriamiento',
    accentColor: '#a855f7',
    glowHex: '#c084fc',
    description: 'Acelera el disparo y la velocidad de bala, y cada impacto reduce el enfriamiento de tus habilidades.',
    tiers: [
      { tier: 1, soulCost: 70, summary: '+18% cadencia, +20% vel. bala, -0.15s cooldown/impacto' },
      { tier: 2, soulCost: 160, summary: '+30% cadencia, +35% vel. bala, -0.28s cooldown/impacto' },
      { tier: 3, soulCost: 290, summary: '+42% cadencia, +50% vel. bala, -0.45s cooldown/impacto' },
    ],
  },
  {
    id: 'tormenta',
    name: 'Tormenta de Voltios',
    subtitle: 'Cadena Eléctrica Multi-Objetivo',
    accentColor: '#eab308',
    glowHex: '#fde047',
    description: 'Los proyectiles descargan arcos eléctricos que saltan hacia los enemigos cercanos.',
    tiers: [
      { tier: 1, soulCost: 80, summary: 'Salta a +1 enemigo cercano (45% daño)' },
      { tier: 2, soulCost: 175, summary: 'Salta a +2 enemigos cercanos (60% daño)' },
      { tier: 3, soulCost: 310, summary: 'Salta a +3 enemigos cercanos (75% daño)' },
    ],
  },
  {
    id: 'vampirismo',
    name: 'Vampirismo de Almas',
    subtitle: 'Robo de Vida + Cosecha de Almas',
    accentColor: '#f43f5e',
    glowHex: '#fb7185',
    description: 'Drena la vitalidad enemiga con cada bala y multiplica las almas recogidas al derrotar enemigos.',
    tiers: [
      { tier: 1, soulCost: 75, summary: 'Roba 4% del daño en HP y +1 alma extra al matar' },
      { tier: 2, soulCost: 170, summary: 'Roba 7% del daño en HP y +1 alma extra garantizada' },
      { tier: 3, soulCost: 300, summary: 'Roba 11% del daño en HP y +2 almas extras por baja' },
    ],
  },
  {
    id: 'perforacion',
    name: 'Perforación del Vacío',
    subtitle: 'Balas Penetrantes + Crítico Letal',
    accentColor: '#10b981',
    glowHex: '#34d399',
    description: 'Atraviesa múltiples gorilas en fila y aumenta drásticamente la probabilidad de golpe crítico.',
    tiers: [
      { tier: 1, soulCost: 90, summary: 'Perfora +1 enemigo y +10% prob. crítico' },
      { tier: 2, soulCost: 190, summary: 'Perfora +2 enemigos y +18% prob. crítico' },
      { tier: 3, soulCost: 340, summary: 'Perfora +3 enemigos y +28% prob. crítico' },
    ],
  },
];

