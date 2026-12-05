// ============================================================================
// LIA MASCOT ENGINE — Reusable 2D/2.5D Presenter, Lower-Body Reconstructor
// & Edge-Peek Choreography Engine for all 30 real LIA clips
// ============================================================================

const GITHUB_LIA_BASE =
  "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/ergo-short/public/lia-seq";

// Complete catalog of all 30 LIA clips in PiresDBA/animacao-lia/ergo-short/public/lia-seq
// Modes:
// - "full_body": paws & tail already intact in PNG
// - "paws_only": hoodie hem / NERD LIFE pocket intact, only legs + paws + tail missing
// - "waist_and_paws": cropped mid-belly/upper-pocket, reconstructs lower hoodie + pocket + paws + tail
// - "edge_peek": 4th-wall border entrance (bottom, left, top-right)
export const LIA_CLIPS = [
  // --- Apresentação & Fala ---
  {
    id: "stand",
    label: "Base Parada",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_mascot_breathing_and_s__48993949_720p_837e8574.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro respirando suave",
  },
  {
    id: "talk",
    label: "Falando (Frente Suave)",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_mascot_presenting_to_c__d11838a8_720p_6d30552e.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Apresentando com cabeça estável",
  },
  {
    id: "wave",
    label: "Acenando Oi",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_waving_paw_0aced3de_720p_58a0fa14.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro acenando oi",
  },
  {
    id: "wave_bye",
    label: "Tchau Empolgado",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Brown_dachshund_waving_goodbye_a49ba9f8_720p_40d31338.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro dando tchau (sem corte!)",
  },
  {
    id: "idle_left",
    label: "Ouvindo (Esquerda)",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_right",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_listening_on_green_screen_35bb2545_720p_53ab3db5.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro ouvindo p/ esquerda",
  },
  {
    id: "idle_right_blink",
    label: "Piscando (Direita)",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_left",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_mascot_smiling_on_gree__aae2cdc7_720p_91b550ea.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro sorrindo p/ direita",
  },
  {
    id: "thumbs_right",
    label: "Joinha (Direita)",
    category: "apresentacao",
    n: 96,
    w: 614,
    h: 655,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_giving_thumbs_up_30c60bcb_720p_bf0637af.mp4",
    videoCrop: { x: 0.26, y: 0.04, w: 0.48, h: 0.91 },
    note: "Novo 720p · Corpo inteiro dando joinha",
  },
  {
    id: "thumbs_left",
    label: "Duplo Joinha",
    category: "apresentacao",
    n: 85,
    w: 510,
    h: 672,
    mode: "paws_only",
    recon: { donorYStart: 0.85, overlapPx: 18, xOffsetFrac: 0.077, scale: 1.05, featherPx: 10, flipDonor: true, keepTail: false },
    defaultMotion: "static_center",
    fps: 20,
    note: "Pés reconstruídos sob o moletom",
  },
  {
    id: "point_tap_right",
    label: "Apontando / Explicando",
    category: "apresentacao",
    n: 93,
    w: 711,
    h: 780,
    mode: "waist_and_paws",
    recon: { donorYStart: 0.725, overlapPx: 28, xOffsetFrac: -0.048, scale: 1.14, featherPx: 22, flipDonor: false, keepTail: true },
    defaultMotion: "static_left",
    fps: 20,
    note: "Cortado na barriga · Cintura e pés reconstruídos",
  },
  {
    id: "laser_explain",
    label: "Apresentadora c/ Laser",
    category: "apresentacao",
    n: 93,
    w: 960,
    h: 684,
    mode: "waist_and_paws",
    recon: { donorYStart: 0.735, overlapPx: 26, xOffsetFrac: -0.244, scale: 1.08, featherPx: 20, flipDonor: false, keepTail: true },
    defaultMotion: "static_left",
    fps: 20,
    note: "Cortado na barriga · Cintura e pés alinhados sob o corpo",
  },
  {
    id: "talk_left",
    label: "Holograma AI (Esquerda)",
    category: "apresentacao",
    n: 164,
    w: 747,
    h: 780,
    mode: "paws_only",
    recon: { donorYStart: 0.85, overlapPx: 18, xOffsetFrac: 0.043, scale: 1.10, featherPx: 10, flipDonor: true, keepTail: true },
    defaultMotion: "static_right",
    fps: 20,
    note: "Cortado nos pés · Pés e rabinho alinhados à direção do corpo",
  },
  {
    id: "eureka_idea",
    label: "Ideia Genial / AHA!",
    category: "apresentacao",
    n: 96,
    w: 640,
    h: 670,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_pointing_upward_75147a41_720p_aab570ff.mp4",
    videoCrop: { x: 0.25, y: 0.03, w: 0.50, h: 0.93 },
    note: "Novo 720p · Corpo inteiro apontando ideia genial",
  },
  {
    id: "talk_calm_omni",
    label: "Fala Limpa (Omni)",
    category: "apresentacao",
    n: 96,
    w: 360,
    h: 582,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    isOmniGenerated: true,
    videoUrl: "/generated/talk_calm_4s_360p_1796453416982.mp4",
    videoCrop: { x: 0.0, y: 0.03, w: 1.0, h: 0.91 },
    note: "Gerado no Omni 1.2 · Corpo inteiro falando calma",
  },
  {
    id: "eureka_lamp",
    label: "Ideia c/ Lâmpada (Omni)",
    category: "apresentacao",
    n: 96,
    w: 360,
    h: 602,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    isOmniGenerated: true,
    videoUrl: "/generated/eureka_idea_4s_360p_1796453552590.mp4",
    videoCrop: { x: 0.0, y: 0.02, w: 1.0, h: 0.94 },
    note: "Gerado no Omni 1.2 · Lâmpada acendendo e brilho nos olhos",
  },

  // --- Movimento & Palco ---
  {
    id: "walk_right",
    label: "Andando p/ Direita",
    category: "movimento",
    n: 72,
    w: 453,
    h: 780,
    mode: "full_body",
    defaultMotion: "walk_lr",
    fps: 24,
    note: "Ciclo completo atravessando a tela",
  },
  {
    id: "walk_left",
    label: "Andando p/ Esquerda",
    category: "movimento",
    n: 111,
    w: 464,
    h: 780,
    mode: "full_body",
    defaultMotion: "walk_rl",
    fps: 24,
    note: "Ciclo completo atravessando a tela",
  },
  {
    id: "walk_forward",
    label: "Andando p/ Frente",
    category: "movimento",
    n: 135,
    w: 1028,
    h: 780,
    mode: "full_body",
    defaultMotion: "zoom_in",
    fps: 24,
    note: "Aproximando da câmera",
  },
  {
    id: "run_panic",
    label: "Corrida em Pânico",
    category: "movimento",
    n: 93,
    w: 518,
    h: 668,
    mode: "full_body",
    defaultMotion: "panic_run",
    fps: 26,
    note: "Correndo desesperada pela tela",
  },
  {
    id: "spin",
    label: "Giro 360°",
    category: "movimento",
    n: 94,
    w: 574,
    h: 780,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    note: "Rotação completa corpo inteiro",
  },
  {
    id: "dance",
    label: "Dancinha Vitória",
    category: "movimento",
    n: 93,
    w: 577,
    h: 644,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    note: "Comemoração corpo inteiro",
  },
  {
    id: "sit_idle",
    label: "Sentada Relaxando",
    category: "movimento",
    n: 93,
    w: 587,
    h: 780,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 20,
    note: "Corpo inteiro sentada",
  },
  {
    id: "lie_down",
    label: "Deitada de Boa",
    category: "movimento",
    n: 93,
    w: 1007,
    h: 780,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 20,
    note: "Corpo inteiro deitada",
  },
  {
    id: "type_keyboard",
    label: "Digitando Frenética",
    category: "movimento",
    n: 93,
    w: 772,
    h: 658,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    note: "Modo nerd programando",
  },
  {
    id: "tap_screen",
    label: "Tocando na Tela",
    category: "movimento",
    n: 93,
    w: 524,
    h: 693,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 22,
    note: "Corpo inteiro cutucando a tela",
  },

  // --- Surtos & Reações (Nerd Doidinha) ---
  {
    id: "shocked_gasp",
    label: "Surto / Choque Total",
    category: "reacoes",
    n: 70,
    w: 712,
    h: 696,
    mode: "paws_only",
    recon: { donorYStart: 0.85, overlapPx: 20, xOffsetFrac: 0.048, scale: 1.08, featherPx: 10, flipDonor: false, keepTail: true },
    defaultMotion: "static_center",
    fps: 24,
    note: "Óculos voando · Pés e rabinho reconstruídos sob o moletom",
  },
  {
    id: "angry_rage",
    label: "Pistola / Raiva Nerd",
    category: "reacoes",
    n: 93,
    w: 1076,
    h: 696,
    mode: "waist_and_paws",
    recon: { donorYStart: 0.725, overlapPx: 26, xOffsetFrac: -0.012, scale: 1.04, featherPx: 20, flipDonor: false, keepTail: true },
    defaultMotion: "static_center",
    fps: 24,
    note: "Cortado na barriga · Cintura e pés reconstruídos",
  },
  {
    id: "laugh_anim",
    label: "Gargalhada",
    category: "reacoes",
    n: 82,
    w: 567,
    h: 679,
    mode: "paws_only",
    recon: { donorYStart: 0.85, overlapPx: 18, xOffsetFrac: -0.021, scale: 1.04, featherPx: 10, flipDonor: false, keepTail: false },
    defaultMotion: "static_center",
    fps: 22,
    note: "Pés reconstruídos sob o moletom",
  },
  {
    id: "facepalm_anim",
    label: "Facepalm / Não Acredito",
    category: "reacoes",
    n: 93,
    w: 520,
    h: 656,
    mode: "waist_and_paws",
    recon: { donorYStart: 0.715, overlapPx: 26, xOffsetFrac: -0.027, scale: 1.10, featherPx: 22, flipDonor: false, keepTail: true },
    defaultMotion: "static_center",
    fps: 22,
    note: "Cortado na barriga · Cintura e pés reconstruídos",
  },
  {
    id: "disappointed_sigh",
    label: "Suspiro Decepcionada",
    category: "reacoes",
    n: 93,
    w: 532,
    h: 670,
    mode: "waist_and_paws",
    recon: { donorYStart: 0.725, overlapPx: 26, xOffsetFrac: -0.052, scale: 1.07, featherPx: 20, flipDonor: false, keepTail: true },
    defaultMotion: "static_center",
    fps: 20,
    note: "Cortado na barriga · Cintura e pés reconstruídos",
  },
  {
    id: "jump_joy",
    label: "Pulo de Alegria",
    category: "reacoes",
    n: 93,
    w: 599,
    h: 696,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    note: "Corpo inteiro pulando de alegria",
  },
  {
    id: "glitch_anim",
    label: "Bug / Glitch Mental",
    category: "reacoes",
    n: 21,
    w: 431,
    h: 780,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    note: "Corpo inteiro dando tela azul",
  },
  {
    id: "mind_blown",
    label: "Mente Explodindo",
    category: "reacoes",
    n: 96,
    w: 691,
    h: 670,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_mascot_reacting_in_ama__e5d9a43b_720p_0bb04997.mp4",
    videoCrop: { x: 0.24, y: 0.02, w: 0.54, h: 0.93 },
    note: "Novo 720p · Corpo inteiro explodindo a mente",
  },
  {
    id: "thinking_chin",
    label: "Pensando / Desconfiada (Omni)",
    category: "reacoes",
    n: 96,
    w: 360,
    h: 576,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    isOmniGenerated: true,
    videoUrl: "/generated/thinking_chin_4s_360p_1796453439081.mp4",
    videoCrop: { x: 0.0, y: 0.04, w: 1.0, h: 0.90 },
    note: "Gerado no Omni 1.2 · Mão no queixo pensativa",
  },
  {
    id: "adjust_glasses",
    label: "Ajeitando Óculos (Omni)",
    category: "reacoes",
    n: 96,
    w: 360,
    h: 576,
    mode: "full_body",
    defaultMotion: "static_center",
    fps: 24,
    isGeneratedVideo: true,
    isOmniGenerated: true,
    videoUrl: "/generated/adjust_glasses_4s_360p_1796453615578.mp4",
    videoCrop: { x: 0.0, y: 0.04, w: 1.0, h: 0.90 },
    note: "Gerado no Omni 1.2 · Brilho anime nos óculos",
  },

  // --- Entradas de Borda (Quebra da 4ª Parede) ---
  {
    id: "peek_bottom_anim",
    label: "Espiando de Baixo",
    category: "bordas",
    n: 32,
    w: 588,
    h: 614,
    mode: "edge_peek",
    edge: "bottom",
    defaultMotion: "peek_bottom",
    fps: 20,
    pingPong: true,
    note: "Ancorado na borda inferior (língua p/ fora)",
  },
  {
    id: "peek_left_anim",
    label: "Entrando pela Esquerda",
    category: "bordas",
    n: 19,
    w: 805,
    h: 687,
    mode: "edge_peek",
    edge: "left",
    defaultMotion: "peek_left",
    fps: 18,
    pingPong: true,
    note: "Ancorado na borda esquerda segurando a moldura",
  },
  {
    id: "peek_right_anim",
    label: "Caindo do Canto Superior Direito",
    category: "bordas",
    n: 17,
    w: 492,
    h: 542,
    mode: "edge_peek",
    edge: "top_right",
    defaultMotion: "peek_top_right",
    fps: 18,
    pingPong: true,
    note: "Ancorado no canto superior direito",
  },
  {
    id: "peek_top_down",
    label: "Pendurada pelo Topo",
    category: "bordas",
    n: 96,
    w: 819,
    h: 684,
    mode: "edge_peek",
    edge: "top",
    defaultMotion: "peek_top",
    fps: 24,
    isGeneratedVideo: true,
    videoUrl: "/assets/aistudio/Dachshund_mascot_peeking_and_waving_982079c6_720p_c0ca869d.mp4",
    videoCrop: { x: 0.18, y: 0.0, w: 0.64, h: 0.95 },
    note: "Novo 720p · Ancorada de cabeça p/ baixo na borda superior",
  },
];

export const CLIP_MAP = Object.fromEntries(LIA_CLIPS.map((c) => [c.id, c]));

export const MOTION_PRESETS = [
  { id: "static_center", label: "Centro do palco" },
  { id: "static_left", label: "Lado esquerdo" },
  { id: "static_right", label: "Lado direito" },
  { id: "walk_lr", label: "Andar Esquerda -> Direita" },
  { id: "walk_rl", label: "Andar Direita -> Esquerda" },
  { id: "panic_run", label: "Correr em pânico (ida e volta)" },
  { id: "surto_shake", label: "Destaque suave (aproximação)" },
  { id: "zoom_in", label: "Aproximar da câmera" },
  { id: "peek_bottom", label: "Entrar pela borda inferior" },
  { id: "peek_left", label: "Entrar pela borda esquerda" },
  { id: "peek_top_right", label: "Entrar pelo canto superior direito" },
  { id: "peek_top", label: "Descer pendurada pelo topo" },
];

export const DEFAULT_TIMELINE = [
  {
    id: "cue_1",
    clipId: "peek_bottom_anim",
    duration: 2.2,
    motion: "peek_bottom",
    reconstruct: false,
    caption: "Ei! Posso te contar um segredo?",
  },
  {
    id: "cue_2",
    clipId: "walk_right",
    duration: 2.4,
    motion: "walk_lr",
    reconstruct: false,
    caption: "Vem comigo que eu te mostro!",
  },
  {
    id: "cue_3",
    clipId: "talk",
    duration: 2.8,
    motion: "static_center",
    reconstruct: false,
    caption: "Olha como fica suave sem balançar a cabeça",
  },
  {
    id: "cue_4",
    clipId: "shocked_gasp",
    duration: 2.4,
    motion: "static_center",
    reconstruct: true,
    caption: "PERA AÍ!! Olha os meus pezinhos de volta!",
  },
  {
    id: "cue_5",
    clipId: "angry_rage",
    duration: 2.4,
    motion: "static_center",
    reconstruct: true,
    caption: "Quem cortou meu moletom no vídeo?!",
  },
  {
    id: "cue_6",
    clipId: "peek_right_anim",
    duration: 2.0,
    motion: "peek_top_right",
    reconstruct: false,
    caption: "Tô de olho em tudo aqui de cima!",
  },
  {
    id: "cue_7",
    clipId: "laugh_anim",
    duration: 2.2,
    motion: "static_center",
    reconstruct: true,
    caption: "Agora sim, pronta pro Google Vids!",
  },
  {
    id: "cue_8",
    clipId: "dance",
    duration: 2.4,
    motion: "static_center",
    reconstruct: false,
    caption: "@nucleo-lia • Motor de Mascote",
  },
];

function padFrame(n) {
  return `f_${String(n).padStart(2, "0")}.png`;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function pickPingPong(start, end, step) {
  const len = end - start + 1;
  if (len <= 1) return start;
  const period = (len - 1) * 2;
  const m = ((step % period) + period) % period;
  return start + (m < len ? m : period - m);
}

// ============================================================================
// Image Cache + Real-Time Lower-Body Donor & Reconstructor
// ============================================================================
export class LiaAssetEngine {
  constructor() {
    this.imageCache = new Map();
    this.inFlight = new Map();
    this.donorImg = null;
    this.donorCanvas = null;
    this.donorPromise = null;
    this.workCanvas = document.createElement("canvas");
    this.workCtx = this.workCanvas.getContext("2d");
    this.featherCanvas = document.createElement("canvas");
    this.featherCtx = this.featherCanvas.getContext("2d");
    this.chromaCanvas = document.createElement("canvas");
    this.chromaCtx = this.chromaCanvas.getContext("2d", { willReadFrequently: true });
    this.videoMap = new Map();
    this.keyedImageCache = new Map();
    this.lastValidFrameByClip = new Map();
  }

  applyChromaKeyToCtx(ctx, w, h) {
    const frame = ctx.getImageData(0, 0, w, h);
    const d = frame.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const maxRB = r > b ? r : b;
      const greenDiff = g - maxRB;
      if (g > 95 && greenDiff > 42) {
        d[i + 3] = 0;
      } else if (g > 80 && greenDiff > 18) {
        const alpha = Math.max(0, Math.min(255, Math.round(255 * (1 - (greenDiff - 18) / 24))));
        d[i + 3] = alpha;
        d[i + 1] = Math.min(g, maxRB + 12);
      }
    }
    ctx.putImageData(frame, 0, 0);
  }

  async loadGeneratedVideoClips() {
    try {
      const res = await fetch("/api/lia/generated");
      if (!res.ok) return [];
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];

      const niceNames = {
        talk_calm: "Fala Limpa",
        thinking_chin: "Pensando / Desconfiada",
        eureka_idea: "Ideia Genial AHA",
        adjust_glasses: "Ajeitando Óculos",
        mind_blown: "Mente Explodindo",
        point_up_cta: "Apontando p/ Cima CTA",
        peek_top_down: "Pendurada pelo Topo",
      };

      const seenPresetImage = new Set();
      const added = [];

      for (const item of items) {
        const isVideo = item.type === "video";
        if (isVideo && LIA_CLIPS.some((c) => c.videoUrl === item.url)) continue;
        const baseName = item.filename.replace(/\.(mp4|webm|png|jpg|jpeg|webp)$/i, "");
        const matchedKey = Object.keys(niceNames).find(
          (k) => item.filename.startsWith(`${k}_`) || item.filename.startsWith(`upload_${k}_`)
        );

        // Keep only the newest generated reference image per preset to avoid duplicate cards
        if (!isVideo && matchedKey) {
          if (seenPresetImage.has(matchedKey)) continue;
          seenPresetImage.add(matchedKey);
        }

        const id = `gen_${baseName}`;
        if (CLIP_MAP[id]) continue;

        const isTopPeek =
          item.filename.startsWith("peek_top_down_") ||
          item.filename.includes("peek_top");

        const readableUpload = baseName
          .replace(/^upload_/, "")
          .replace(/_\d{10,}$/, "")
          .replace(/_/g, " ");

        const label = matchedKey
          ? `${niceNames[matchedKey]} (${isVideo ? "Vídeo" : "Pose"})`
          : `${readableUpload || "Clipe"} (${isVideo ? "Vídeo" : "Pose"})`;

        const clip = {
          id,
          label,
          category: "gerados",
          n: isVideo ? 96 : 1,
          w: 720,
          h: 1280,
          mode: isTopPeek ? "edge_peek" : "full_body",
          defaultMotion: isTopPeek ? "peek_top" : "static_center",
          fps: 24,
          isGeneratedVideo: isVideo,
          isGeneratedImage: !isVideo,
          videoUrl: isVideo ? item.url : undefined,
          imageUrl: !isVideo ? item.url : undefined,
          note: isVideo
            ? "Vídeo importado/gerado · Chroma Key automático"
            : "Pose gerada em corpo inteiro · Chroma Key automático",
        };
        LIA_CLIPS.push(clip);
        CLIP_MAP[id] = clip;
        added.push(clip);
      }
      return added;
    } catch {
      return [];
    }
  }

  getKeyedImageSprite(clip) {
    if (this.keyedImageCache.has(clip.id)) {
      return { img: this.keyedImageCache.get(clip.id), frameNo: 1, loading: false };
    }
    const raw = this.imageCache.get(clip.imageUrl);
    if (raw) {
      const iw = raw.naturalWidth || raw.width;
      const ih = raw.naturalHeight || raw.height;
      const off = document.createElement("canvas");
      off.width = iw;
      off.height = ih;
      const octx = off.getContext("2d", { willReadFrequently: true });
      octx.drawImage(raw, 0, 0, iw, ih);
      this.applyChromaKeyToCtx(octx, iw, ih);
      this.keyedImageCache.set(clip.id, off);
      return { img: off, frameNo: 1, loading: false };
    }
    this.loadImage(clip.imageUrl);
    return { img: null, frameNo: 1, loading: true };
  }

  getKeyedVideoSprite(clip, localTimeSec) {
    let vid = this.videoMap.get(clip.id);
    if (!vid) {
      vid = document.createElement("video");
      vid.src = clip.videoUrl;
      vid.crossOrigin = "anonymous";
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.play().catch(() => {});
      this.videoMap.set(clip.id, vid);
    }
    if (vid.paused && vid.readyState >= 2) {
      vid.play().catch(() => {});
    }
    if (vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
      return { img: null, frameNo: 1, loading: true };
    }

    const vw = vid.videoWidth;
    const vh = vid.videoHeight;
    const crop = clip.videoCrop;
    const sx = crop ? Math.round(vw * crop.x) : 0;
    const sy = crop ? Math.round(vh * crop.y) : 0;
    const sw = crop ? Math.round(vw * crop.w) : vw;
    const sh = crop ? Math.round(vh * crop.h) : vh;

    if (this.chromaCanvas.width !== sw || this.chromaCanvas.height !== sh) {
      this.chromaCanvas.width = sw;
      this.chromaCanvas.height = sh;
    }
    const cctx = this.chromaCtx;
    cctx.drawImage(vid, sx, sy, sw, sh, 0, 0, sw, sh);
    this.applyChromaKeyToCtx(cctx, sw, sh);
    const frameNo = Math.max(1, Math.floor((vid.currentTime || localTimeSec) * 24) + 1);
    return { img: this.chromaCanvas, frameNo, loading: false };
  }

  getFrameUrl(clipId, frameOneBased) {
    return `${GITHUB_LIA_BASE}/${clipId}/${padFrame(frameOneBased)}`;
  }

  loadImage(url) {
    if (this.imageCache.has(url)) return Promise.resolve(this.imageCache.get(url));
    if (this.inFlight.has(url)) return this.inFlight.get(url);

    const p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this.imageCache.set(url, img);
        if (this.imageCache.size > 260) {
          const oldest = this.imageCache.keys().next().value;
          if (!oldest.includes("/wave/f_18.png")) {
            this.imageCache.delete(oldest);
          }
        }
        this.inFlight.delete(url);
        resolve(img);
      };
      img.onerror = () => {
        this.inFlight.delete(url);
        resolve(null);
      };
      img.src = url;
    });

    this.inFlight.set(url, p);
    return p;
  }

  // Uses wave/f_18.png as lower-body donor because BOTH arms are raised above the waist
  // (zero hanging sleeves/hands below y=70%), and removes the small lower heart sticker so
  // cropped upper clips that already have their own heart never show a duplicate patch.
  prepareCleanDonor(img) {
    const dw = img.naturalWidth || img.width;
    const dh = img.naturalHeight || img.height;
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const dctx = canvas.getContext("2d");
    dctx.drawImage(img, 0, 0, dw, dh);

    // Sample adjacent hoodie grey pixels on either side of the lower red heart (x=174..222, y=560..606)
    try {
      const leftPx = dctx.getImageData(Math.round(dw * 0.285), Math.round(dh * 0.748), 1, 1).data;
      const rightPx = dctx.getImageData(Math.round(dw * 0.398), Math.round(dh * 0.748), 1, 1).data;
      const patchX = Math.round(dw * 0.30);
      const patchY = Math.round(dh * 0.715);
      const patchW = Math.round(dw * 0.092);
      const patchH = Math.round(dh * 0.068);
      const grad = dctx.createLinearGradient(patchX, patchY, patchX + patchW, patchY);
      grad.addColorStop(0, `rgb(${leftPx[0]}, ${leftPx[1]}, ${leftPx[2]})`);
      grad.addColorStop(1, `rgb(${rightPx[0]}, ${rightPx[1]}, ${rightPx[2]})`);
      dctx.fillStyle = grad;
      dctx.beginPath();
      dctx.ellipse(
        patchX + patchW * 0.5,
        patchY + patchH * 0.5,
        patchW * 0.54,
        patchH * 0.54,
        0,
        0,
        Math.PI * 2
      );
      dctx.fill();
    } catch {
      // Fallback if pixel readback is blocked
    }
    return canvas;
  }

  async ensureDonor() {
    if (this.donorCanvas) return this.donorCanvas;
    if (!this.donorPromise) {
      this.donorPromise = this.loadImage(this.getFrameUrl("wave", 18)).then((img) => {
        this.donorImg = img;
        this.donorCanvas = img ? this.prepareCleanDonor(img) : null;
        return this.donorCanvas;
      });
    }
    return this.donorPromise;
  }

  computeFrameNumber(clip, localTimeSec) {
    const fps = clip.fps || 20;
    const step = Math.max(0, Math.floor(localTimeSec * fps));
    if (clip.range) {
      const [s, e] = clip.range;
      return clip.pingPong ? pickPingPong(s, e, step) : s + (step % (e - s + 1));
    }
    if (clip.pingPong) {
      return pickPingPong(1, clip.n, step);
    }
    return (step % clip.n) + 1;
  }

  prefetchClip(clip, localTimeSec, count = 6) {
    if (clip.isGeneratedVideo || clip.isGeneratedImage) return;
    const fps = clip.fps || 20;
    for (let i = 1; i <= count; i++) {
      const fn = this.computeFrameNumber(clip, localTimeSec + i / fps);
      this.loadImage(this.getFrameUrl(clip.id, fn));
    }
  }

  getFrameSyncOrLoad(clip, localTimeSec) {
    if (clip.isGeneratedVideo) {
      return this.getKeyedVideoSprite(clip, localTimeSec);
    }
    if (clip.isGeneratedImage) {
      return this.getKeyedImageSprite(clip);
    }
    const frameNo = this.computeFrameNumber(clip, localTimeSec);
    const url = this.getFrameUrl(clip.id, frameNo);
    this.prefetchClip(clip, localTimeSec, 6);
    const cached = this.imageCache.get(url);
    if (cached) {
      this.lastValidFrameByClip.set(clip.id, cached);
      return { img: cached, frameNo, loading: false };
    }
    // Kick off load and return last known frame of this clip so playback never flickers blank
    this.loadImage(url);
    const prev = this.lastValidFrameByClip.get(clip.id) || null;
    return { img: prev, frameNo, loading: !prev };
  }

  // Reconstructs missing paws + tail (+ lower NERD LIFE hoodie when cropped high)
  // using clean armless wave/f_18.png donor pixels anchored to the true hoodie torso center.
  buildReconstructedSprite(upperImg, clip, reconConfig, localTimeSec) {
    const donor = this.donorCanvas || this.donorImg;
    if (!donor || !upperImg) return upperImg;

    const cfg = reconConfig || clip.recon;
    if (!cfg) return upperImg;

    const uw = upperImg.naturalWidth || upperImg.width;
    const uh = upperImg.naturalHeight || upperImg.height;
    const dw = donor.naturalWidth || donor.width;
    const dh = donor.naturalHeight || donor.height;

    const donorSrcY = Math.round(dh * clamp01(cfg.donorYStart ?? 0.725));
    const donorSrcH = dh - donorSrcY;

    // Trim off donor tail (x < 0.223 * dw) for clips that already have their own tail
    const keepTail = cfg.keepTail !== false;
    const donorSrcX = keepTail ? 0 : Math.round(dw * 0.223);
    const donorSrcW = dw - donorSrcX;

    // Measured true torso center in wave/f_18.png is 0.447 * dw across the entire waist/hem
    const donorTorsoCx = dw * 0.447;
    const torsoOffsetInSrc = cfg.flipDonor
      ? donorSrcX + donorSrcW - donorTorsoCx
      : donorTorsoCx - donorSrcX;

    // Scale donor proportionally to upper sprite height so hoodie width & paws match naturally
    const refScale = (uh / 680) * (cfg.scale ?? 1.0);
    const destDonorW = Math.round(donorSrcW * refScale);
    const destDonorH = Math.round(donorSrcH * refScale);
    const destTorsoOffsetX = torsoOffsetInSrc * refScale;

    const overlap = Math.round((cfg.overlapPx ?? 26) * refScale);
    const extraH = Math.max(0, destDonorH - overlap);

    const upperTorsoCx = uw / 2 + (cfg.xOffsetFrac ?? 0) * uw;
    const donorLeftRel = Math.round(upperTorsoCx - destTorsoOffsetX);
    const donorRightRel = donorLeftRel + destDonorW;

    const minX = Math.min(0, donorLeftRel);
    const maxX = Math.max(uw, donorRightRel);
    const outW = Math.max(1, maxX - minX);
    const outH = uh + extraH;

    if (this.workCanvas.width !== outW || this.workCanvas.height !== outH) {
      this.workCanvas.width = outW;
      this.workCanvas.height = outH;
    }
    const ctx = this.workCtx;
    ctx.clearRect(0, 0, outW, outH);

    const upperX = -minX;
    const donorX = donorLeftRel - minX;
    const donorY = uh - overlap;

    // Subtle grounded breathing on reconstructed paws (calm and natural, no artificial jitter)
    const subtleBounce = Math.sin(localTimeSec * 4.0) * 0.6;

    // 1. Draw clean armless lower-body donor (waist + pocket + paws + full unbroken tail) BEHIND upper clip
    ctx.save();
    if (cfg.flipDonor) {
      ctx.translate(donorX + destDonorW, donorY + subtleBounce);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(donorX, donorY + subtleBounce);
    }
    ctx.drawImage(donor, donorSrcX, donorSrcY, donorSrcW, donorSrcH, 0, 0, destDonorW, destDonorH);

    // For paws_only clips with keepTail: true (e.g. talk_left, shocked_gasp), extend ONLY the isolated
    // tail column (x <= 0.212 * dw, separated from hoodie by transparent air) up to the tail tip (0.735 * dh)
    // so the tail is never sliced horizontally when donorYStart is at the hoodie hem (0.85).
    const tailTopY = Math.round(dh * 0.735);
    if (keepTail && donorSrcY > tailTopY) {
      const tailMaxX = Math.round(dw * 0.212);
      const tailExtSrcH = donorSrcY - tailTopY + 2;
      const destTailW = Math.round(tailMaxX * refScale);
      const destTailH = Math.round(tailExtSrcH * refScale);
      const destTailY = -Math.round((donorSrcY - tailTopY) * refScale);
      ctx.drawImage(donor, 0, tailTopY, tailMaxX, tailExtSrcH, 0, destTailY, destTailW, destTailH);
    }
    ctx.restore();

    // 2. Prepare upper clip with optional soft bottom feather (for mid-hoodie seam blending)
    const feather = Math.max(0, Math.min(uh - 1, Math.round(cfg.featherPx ?? 0)));
    if (feather > 0 && clip.mode === "waist_and_paws") {
      if (this.featherCanvas.width !== uw || this.featherCanvas.height !== uh) {
        this.featherCanvas.width = uw;
        this.featherCanvas.height = uh;
      }
      const fctx = this.featherCtx;
      fctx.clearRect(0, 0, uw, uh);
      fctx.globalCompositeOperation = "source-over";
      fctx.drawImage(upperImg, 0, 0, uw, uh);

      // Single full-height mask: keeps 100% of head & torso opaque, fades only the bottom seam
      fctx.globalCompositeOperation = "destination-in";
      const grad = fctx.createLinearGradient(0, 0, 0, uh);
      const fadeStart = Math.max(0, Math.min(0.99, (uh - feather) / uh));
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(fadeStart, "rgba(0,0,0,1)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, uw, uh);
      fctx.globalCompositeOperation = "source-over";

      ctx.drawImage(this.featherCanvas, upperX, 0);
    } else {
      ctx.drawImage(upperImg, upperX, 0);
    }

    return this.workCanvas;
  }
}

// ============================================================================
// Stage Renderer (Supports 9:16 & 16:9, Studio / Chroma #00FF00 / Alpha)
// ============================================================================
export function renderLiaStage(ctx, canvasW, canvasH, options) {
  const {
    sprite,
    clip,
    motion,
    localTime,
    cueDuration,
    backdrop,
    caption,
    isReconstructed,
    scaleMultiplier = 1.0,
    manualX = 0.5,
  } = options;

  ctx.clearRect(0, 0, canvasW, canvasH);

  // 1. Backdrop
  if (backdrop === "chroma") {
    ctx.fillStyle = "#00FF00";
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (backdrop === "studio") {
    const bg = ctx.createLinearGradient(0, 0, 0, canvasH);
    bg.addColorStop(0, "#101926");
    bg.addColorStop(0.68, "#162436");
    bg.addColorStop(0.70, "#0F1722");
    bg.addColorStop(1, "#090E15");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Subtle studio floor horizon line + soft stage spotlight
    const floorY = Math.round(canvasH * 0.77);
    const spot = ctx.createRadialGradient(
      canvasW * 0.5,
      floorY,
      20,
      canvasW * 0.5,
      floorY,
      canvasW * 0.52
    );
    spot.addColorStop(0, "rgba(56, 189, 248, 0.14)");
    spot.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, floorY - canvasH * 0.12, canvasW, canvasH * 0.24);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(canvasW, floorY);
    ctx.stroke();
  } else {
    // Transparent checkerboard preview
    const tile = 28;
    for (let y = 0; y < canvasH; y += tile) {
      for (let x = 0; x < canvasW; x += tile) {
        const odd = ((x / tile) + (y / tile)) % 2 === 0;
        ctx.fillStyle = odd ? "#1B2330" : "#121822";
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  if (!sprite) {
    // Subtle loading placeholder inside stage
    ctx.fillStyle = backdrop === "chroma" ? "rgba(0,0,0,0.45)" : "rgba(148, 163, 184, 0.7)";
    ctx.font = "600 28px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Carregando frames da LIA...", canvasW / 2, canvasH / 2);
    return;
  }

  const sw = sprite.naturalWidth || sprite.width;
  const sh = sprite.naturalHeight || sprite.height;
  const aspect = sw / sh;
  const progress = cueDuration > 0 ? clamp01(localTime / cueDuration) : 0;

  // Target base height in pixels relative to stage height
  const isVertical = canvasH > canvasW;
  const baseStageH = canvasH * (isVertical ? 0.44 : 0.62) * scaleMultiplier;
  const floorY = canvasH * (isVertical ? 0.79 : 0.88);

  const drawContactShadow = (cx, y, radiusX) => {
    if (backdrop !== "studio") return;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, y, 4, cx, y, radiusX);
    grad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
    grad.addColorStop(0.6, "rgba(0, 0, 0, 0.22)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, y, radiusX, radiusX * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 2. Edge-Peek Anchor Modes (4th-wall entrances!)
  if (motion === "peek_bottom") {
    const enter = easeOutBack(clamp01(localTime / 0.35));
    const exit = cueDuration > 0.8 && localTime > cueDuration - 0.28
      ? clamp01((cueDuration - localTime) / 0.28)
      : 1;
    const pop = enter * exit;
    const drawH = canvasH * (isVertical ? 0.38 : 0.56) * scaleMultiplier;
    const drawW = drawH * aspect;
    const x = canvasW * manualX - drawW / 2;
    const y = canvasH - drawH * pop + 10;
    ctx.drawImage(sprite, x, y, drawW, drawH);
  } else if (motion === "peek_left") {
    const enter = easeOutBack(clamp01(localTime / 0.35));
    const exit = cueDuration > 0.8 && localTime > cueDuration - 0.28
      ? clamp01((cueDuration - localTime) / 0.28)
      : 1;
    const slide = enter * exit;
    const drawH = canvasH * (isVertical ? 0.40 : 0.58) * scaleMultiplier;
    const drawW = drawH * aspect;
    const x = -drawW * (1 - slide) - 10;
    const y = canvasH * (isVertical ? 0.34 : 0.24);
    ctx.drawImage(sprite, x, y, drawW, drawH);
  } else if (motion === "peek_top_right") {
    const enter = easeOutBack(clamp01(localTime / 0.35));
    const exit = cueDuration > 0.8 && localTime > cueDuration - 0.28
      ? clamp01((cueDuration - localTime) / 0.28)
      : 1;
    const slide = enter * exit;
    const drawH = canvasH * (isVertical ? 0.34 : 0.50) * scaleMultiplier;
    const drawW = drawH * aspect;
    const x = canvasW - drawW * slide + 14;
    const y = -drawH * (1 - slide) - 8;
    ctx.drawImage(sprite, x, y, drawW, drawH);
  } else if (motion === "peek_top") {
    const enter = easeOutBack(clamp01(localTime / 0.4));
    const exit = cueDuration > 0.8 && localTime > cueDuration - 0.28
      ? clamp01((cueDuration - localTime) / 0.28)
      : 1;
    const drop = enter * exit;
    const drawH = canvasH * (isVertical ? 0.44 : 0.62) * scaleMultiplier;
    const drawW = drawH * aspect;
    const x = canvasW * manualX - drawW / 2;
    const y = -drawH * (1 - drop) - 6 + Math.sin(localTime * 3.5) * 4;
    ctx.drawImage(sprite, x, y, drawW, drawH);
  } else {
    // 3. Full-stage presenter placement & motion
    let cx = canvasW * manualX;
    let cyBottom = floorY;
    let dynScale = 1.0;
    let rotRad = 0;

    if (motion === "static_left") {
      cx = canvasW * 0.30;
    } else if (motion === "static_right") {
      cx = canvasW * 0.70;
    } else if (motion === "walk_lr") {
      cx = canvasW * (0.14 + progress * 0.72);
      cyBottom = floorY - Math.abs(Math.sin(localTime * 11)) * 10;
    } else if (motion === "walk_rl") {
      cx = canvasW * (0.86 - progress * 0.72);
      cyBottom = floorY - Math.abs(Math.sin(localTime * 11)) * 10;
    } else if (motion === "panic_run") {
      const ping = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
      cx = canvasW * (0.18 + ping * 0.64);
      cyBottom = floorY - Math.abs(Math.sin(localTime * 18)) * 18;
    } else if (motion === "surto_shake") {
      // Smooth, natural punch-in highlight without artificial shaking or rotation
      const t = clamp01(localTime / 0.45);
      const smooth = 1 - Math.pow(1 - t, 3);
      dynScale = 0.98 + smooth * 0.08;
    } else if (motion === "zoom_in") {
      dynScale = 0.78 + progress * 0.36;
    }

    const drawH = baseStageH * dynScale;
    const drawW = drawH * aspect;

    // Ground contact shadow right under LIA's paws
    const shouldDrawShadow = clip.mode === "full_body" || isReconstructed;
    if (shouldDrawShadow) {
      drawContactShadow(cx, floorY + 6, Math.min(drawW * 0.34, canvasW * 0.24));
    }

    ctx.save();
    ctx.translate(cx, cyBottom);
    if (rotRad !== 0) ctx.rotate(rotRad);
    ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  // 4. Presenter Caption (clean bold outline, hidden on pure chroma unless non-empty)
  if (caption && caption.trim() && backdrop !== "chroma") {
    const capY = canvasH * (isVertical ? 0.87 : 0.92);
    const fontSize = isVertical ? 52 : 44;
    ctx.save();
    ctx.font = `800 ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(8, 12, 18, 0.94)";
    ctx.fillStyle = "#FFFFFF";
    const maxW = canvasW - 96;
    ctx.strokeText(caption, canvasW / 2, capY, maxW);
    ctx.fillText(caption, canvasW / 2, capY, maxW);
    ctx.restore();
  }
}
