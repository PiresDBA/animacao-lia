import "./generator.css";

const LIA_REF_PREVIEW =
  "https://raw.githubusercontent.com/PiresDBA/animacao-lia/main/ergo-short/public/lia-seq/stand/f_01.png";

const LIA_CHARACTER_LOCK =
  "Exact same 2D cartoon brown dachshund mascot character from the reference image: thick black-rimmed nerdy glasses, big expressive eyes, small grey cap with wispy hairs, grey hoodie with 'NERD LIFE' kangaroo pocket, small red pixel hearts, binary code '01101110 / 01101011', atom icon, bold clean black ink outlines, cel-shaded 2D illustration style.";

const FULL_BODY_CHROMA_RULE =
  "FULL BODY completely visible from head to paws including BOTH feet and curved brown tail with generous empty margin on all four sides (never crop waist, feet, or tail). Pure flat uniform #00FF00 chroma key green background, NO floor, NO cast shadow, NO gradient, NO props, NO text overlays.";

const MOVEMENT_PRESETS = [
  {
    id: "talk_calm",
    title: "Fala Limpa (Cabeça Estável)",
    meta: "Corpo inteiro · Narração sem balançar cabeça",
    desc: "Pose de apresentadora falando direto para a câmera com cabeça firme, piscadas naturais e gestos suaves das patinhas.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing facing the camera in a friendly confident presenter pose, slight warm open smile, both paws relaxed near her chest ready to explain. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact brown dachshund mascot from the image speaking smoothly and cheerfully to the camera as a tech presenter. Keep her head steady and stable (NO excessive head bobbing), animate only clean natural mouth lip-sync movement, gentle eye blinks, subtle breathing, and soft expressive hand gestures. Locked static camera, full body with both paws and tail visible the entire time on a pure solid flat #00FF00 chroma green background with zero shadows.`,
  },
  {
    id: "thinking_chin",
    title: "Pensando / Desconfiada",
    meta: "Corpo inteiro · Transição de curiosidade",
    desc: "Patas no queixo e sobrancelha arqueada questionando ('Hmm, será que funciona mesmo?').",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body in a curious skeptical thinking pose: one brown paw resting thoughtfully on her chin, one eyebrow raised playfully, eyes glancing slightly sideways behind her big nerdy glasses, mouth in a cute sideways smirk. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot in a playful thinking pose. She gently taps her chin with one paw, narrows one eye curiously behind her glasses, tilts her head very slightly once, and gives a subtle tail wag. Smooth clean animation, locked static camera, full body including feet and tail fully inside frame on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
  {
    id: "eureka_idea",
    title: "Ideia Genial / 'AHA!'",
    meta: "Corpo inteiro · Revelação do pulo do gato",
    desc: "Dedo indicador levantado e sorriso empolgado quando revela uma solução ou curiosidade.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body in an excited 'Eureka / AHA!' presenter pose: right paw raised pointing one finger upward enthusiastically, big bright grin, wide excited eyes behind her black nerdy glasses, lively energetic posture. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot having a sudden bright eureka idea: her eyes light up wide, she cheerfully raises her index finger upward with a crisp playful pop, smiles enthusiastically, and wags her tail happily. Smooth clean cel-shaded animation, locked static camera, full body with feet and tail completely inside frame on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
  {
    id: "adjust_glasses",
    title: "Ajeitando os Óculos Nerd",
    meta: "Corpo inteiro · Momento dado técnico",
    desc: "Empurrando os óculos no nariz com confiança antes de explicar um fato técnico pesado.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body in a confident smart-nerd pose: using one brown paw to push her thick black-rimmed glasses up the bridge of her nose, playful confident smirk, subtle crisp cartoon shine highlight across the glass lenses. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot smoothly pushing her big black nerdy glasses up her nose with one paw while giving a confident mischievous nerd grin, with a brief clean cartoon light glint sliding across the lenses, then lowering her paw smoothly. Locked static camera, full body with feet and tail fully visible on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
  {
    id: "mind_blown",
    title: "Mente Explodindo",
    meta: "Corpo inteiro · Espanto positivo nerd",
    desc: "Duas mãos na cabeça e olhos esbugalhados de admiração para números impressionantes.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body in a hilarious positive 'mind blown' amazed reaction: both paws raised beside her head with fingers spread wide, jaw dropped in awe, huge wide amazed eyes behind her glasses, ears lifted in excitement. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot reacting in hilarious amazed 'mind blown' disbelief: she brings both paws up beside her head and spreads them outward in awe while her eyes widen and mouth opens happily, subtle bouncy cartoon squash-and-stretch (no camera shake). Locked static camera, full body with feet and tail completely inside frame on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
  {
    id: "point_up_cta",
    title: "Apontando p/ Cima (CTA)",
    meta: "Corpo inteiro · Inscreva-se / @nucleo-lia",
    desc: "Apontando para o topo da tela ou botão de inscrição no encerramento do vídeo.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body facing the camera with a big cheerful smile, raising her arm to point clearly upward toward the top of the frame with her index finger, encouraging viewers to look up or subscribe. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot cheerfully pointing upward toward the top of the screen, gently pulsing her pointing finger twice while smiling warmly at the camera and wagging her tail smoothly. Locked static camera, full body with both paws and tail fully inside frame on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
  {
    id: "peek_top_down",
    title: "Pendurada pelo Topo (4ª Parede)",
    meta: "Borda superior · Entrada cômica de ponta-cabeça",
    desc: "Descendo de cabeça para baixo pela borda superior da tela para completar o kit de entradas.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Comical 4th-wall peek: hanging upside-down entering from the very top edge of the frame, showing her head, goofy wide-eyed nerdy glasses, grey cap, floppy ears hanging downward, and upper grey hoodie shoulders with one paw waving playfully. Pure flat uniform #00FF00 chroma key green background everywhere else, NO shadows, NO gradients, NO props.`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot peeking upside-down from the top edge of the screen: she smoothly slides down into view from the top border, blinks her big goofy eyes behind her glasses, gives a playful quick wave with one paw, grins mischievously, and gently bobs slightly. Locked static camera, pure flat #00FF00 chroma key green background, zero shadows.`,
  },
  {
    id: "custom",
    title: "Prompt Personalizado",
    meta: "Livre · Qualquer pose ou gesto novo",
    desc: "Escreva qualquer gesto novo mantendo a aparência exata da LIA em corpo inteiro no fundo verde.",
    imagePrompt: `${LIA_CHARACTER_LOCK} Standing full body holding a tiny glowing blue smartphone and looking excitedly at the camera with a goofy smile. ${FULL_BODY_CHROMA_RULE}`,
    videoPrompt: `2D cartoon animation of the exact dachshund mascot smoothly holding up the glowing blue smartphone, nodding cheerfully with expressive eyes and subtle tail wag. Locked static camera, full body with feet and tail completely visible on a pure flat #00FF00 chroma green background, zero shadows.`,
  },
];

const state = {
  presetId: MOVEMENT_PRESETS[0].id,
  duration: "4s",
  resolution: "360p",
  aspectRatio: "9:16",
  generatedImageFilename: "",
  busyImage: false,
  busyVideo: false,
  batchRunning: false,
  batchCancel: false,
  gallery: [],
};

const presetListEl = document.getElementById("preset-list");
const activeTitleEl = document.getElementById("active-preset-title");
const activeDescEl = document.getElementById("active-preset-desc");
const imgPromptEl = document.getElementById("img-prompt");
const vidPromptEl = document.getElementById("vid-prompt");
const btnGenImage = document.getElementById("btn-gen-image");
const btnGenVideo = document.getElementById("btn-gen-video");
const btnGenBoth = document.getElementById("btn-gen-both");
const btnGenAll = document.getElementById("btn-gen-all");
const batchStatusEl = document.getElementById("batch-status");
const btnDlImage = document.getElementById("btn-dl-image");
const btnDlVideo = document.getElementById("btn-dl-video");
const btnCopyImg = document.getElementById("btn-copy-img-prompt");
const btnCopyVid = document.getElementById("btn-copy-vid-prompt");
const imgStatusEl = document.getElementById("img-status");
const vidStatusEl = document.getElementById("vid-status");
const imgPreviewEl = document.getElementById("img-preview");
const imgPreviewCaption = document.getElementById("img-preview-caption");
const vidPreviewEl = document.getElementById("vid-preview");
const vidEmptyEl = document.getElementById("vid-empty");
const errorBannerEl = document.getElementById("error-banner");
const galleryGridEl = document.getElementById("gallery-grid");
const galleryCountEl = document.getElementById("gallery-count");
const toastEl = document.getElementById("toast");

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function showError(msg) {
  if (!msg) {
    errorBannerEl.classList.add("hidden");
    errorBannerEl.textContent = "";
    return;
  }
  errorBannerEl.textContent = msg;
  errorBannerEl.classList.remove("hidden");
}

function getActivePreset() {
  return MOVEMENT_PRESETS.find((p) => p.id === state.presetId) || MOVEMENT_PRESETS[0];
}

function getPresetSavedAssets(presetId) {
  const prefix = `${presetId}_`;
  const latestImage = state.gallery.find((g) => g.type === "image" && g.filename.startsWith(prefix)) || null;
  const latestVideo = state.gallery.find((g) => g.type === "video" && g.filename.startsWith(prefix)) || null;
  return { latestImage, latestVideo };
}

function renderPresetList() {
  presetListEl.innerHTML = "";
  for (const preset of MOVEMENT_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `preset-item${preset.id === state.presetId ? " active" : ""}`;

    const nameEl = document.createElement("span");
    nameEl.className = "preset-name";
    nameEl.textContent = preset.title;

    const metaEl = document.createElement("span");
    metaEl.className = "preset-meta";
    metaEl.textContent = preset.meta;

    const statusEl = document.createElement("span");
    const { latestImage, latestVideo } = getPresetSavedAssets(preset.id);
    if (latestImage && latestVideo) {
      statusEl.className = "preset-status done mono";
      statusEl.textContent = "Imagem + Vídeo 4s prontos";
    } else if (latestVideo) {
      statusEl.className = "preset-status done mono";
      statusEl.textContent = "Vídeo 4s pronto";
    } else if (latestImage) {
      statusEl.className = "preset-status partial mono";
      statusEl.textContent = "Imagem pronta · falta vídeo";
    } else {
      statusEl.className = "preset-status mono";
      statusEl.textContent = preset.id === "custom" ? "Prompt editável" : "Pronto p/ gerar";
    }

    btn.append(nameEl, metaEl, statusEl);
    btn.addEventListener("click", () => {
      if (state.batchRunning) return;
      selectPreset(preset.id);
    });
    presetListEl.appendChild(btn);
  }
}

function selectPreset(id) {
  state.presetId = id;
  const preset = getActivePreset();
  activeTitleEl.textContent = preset.title;
  activeDescEl.textContent = preset.desc;
  imgPromptEl.value = preset.imagePrompt;
  vidPromptEl.value = preset.videoPrompt;

  const { latestImage, latestVideo } = getPresetSavedAssets(id);
  if (latestImage) {
    state.generatedImageFilename = latestImage.filename;
    imgPreviewEl.src = latestImage.url;
    imgPreviewCaption.textContent = `Pose salva (${latestImage.filename}) — pronta para o Passo 2`;
    btnDlImage.href = latestImage.url;
    btnDlImage.download = latestImage.filename;
    btnDlImage.classList.remove("hidden");
    imgStatusEl.textContent = "Salva";
  } else {
    state.generatedImageFilename = "";
    imgPreviewEl.src = LIA_REF_PREVIEW;
    imgPreviewCaption.textContent =
      "Referência oficial da LIA (stand/f_01.png) — clique em Gerar Imagem-Base ou Gerar Pose + Vídeo";
    btnDlImage.classList.add("hidden");
    imgStatusEl.textContent = "";
  }

  if (latestVideo) {
    vidPreviewEl.src = latestVideo.url;
    vidPreviewEl.classList.remove("hidden");
    vidEmptyEl.classList.add("hidden");
    btnDlVideo.href = latestVideo.url;
    btnDlVideo.download = latestVideo.filename;
    btnDlVideo.classList.remove("hidden");
    vidStatusEl.textContent = "Salvo";
  } else {
    vidPreviewEl.pause();
    vidPreviewEl.removeAttribute("src");
    vidPreviewEl.classList.add("hidden");
    vidEmptyEl.classList.remove("hidden");
    btnDlVideo.classList.add("hidden");
    vidStatusEl.textContent = "";
  }

  showError("");
  renderPresetList();
}

function syncBusyButtons() {
  const anyBusy = state.busyImage || state.busyVideo || state.batchRunning;
  btnGenImage.disabled = anyBusy;
  btnGenVideo.disabled = anyBusy;
  btnGenBoth.disabled = anyBusy;
  btnGenImage.textContent = state.busyImage ? "Gerando imagem..." : "Gerar Imagem-Base";
  btnGenVideo.textContent = state.busyVideo
    ? `Gerando ${state.duration} (${state.resolution})...`
    : `Gerar Vídeo ${state.duration} (Omni 1.2)`;
  btnGenBoth.textContent = state.busyImage || state.busyVideo
    ? "Gerando..."
    : `Gerar Pose + Vídeo ${state.duration}`;
  btnGenAll.textContent = state.batchRunning ? "Parar Lote" : "Gerar Todas as 7 Poses";
}

function bindSegmented(selector, attr, onChange) {
  const buttons = document.querySelectorAll(selector);
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.batchRunning) return;
      buttons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onChange(btn.getAttribute(attr));
    });
  });
}

bindSegmented("[data-duration]", "data-duration", (val) => {
  state.duration = val;
  syncBusyButtons();
});

bindSegmented("[data-resolution]", "data-resolution", (val) => {
  state.resolution = val;
  syncBusyButtons();
});

bindSegmented("[data-aspect]", "data-aspect", (val) => {
  state.aspectRatio = val;
});

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copiado!`);
  } catch {
    showToast("Não foi possível copiar automaticamente.");
  }
}

btnCopyImg.addEventListener("click", () => copyText(imgPromptEl.value, "Prompt de imagem"));
btnCopyVid.addEventListener("click", () => copyText(vidPromptEl.value, "Prompt de vídeo"));

async function runGenerateImage() {
  showError("");
  state.busyImage = true;
  syncBusyButtons();
  imgStatusEl.textContent = "gemini-3.1-flash-lite-image";

  try {
    const res = await fetch("/api/lia/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        presetId: state.presetId,
        prompt: imgPromptEl.value,
        aspectRatio: state.aspectRatio,
        useReference: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }

    state.generatedImageFilename = data.filename;
    imgPreviewEl.src = data.imageUrl;
    imgPreviewCaption.textContent = `Pose gerada (${data.filename}) — pronta para animar no Passo 2`;
    btnDlImage.href = data.imageUrl;
    btnDlImage.download = data.filename;
    btnDlImage.classList.remove("hidden");
    imgStatusEl.textContent = "Pronta";
    showToast("Imagem-base da LIA gerada!");
    await loadGallery();
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showError(msg);
    imgStatusEl.textContent = "Erro";
    return false;
  } finally {
    state.busyImage = false;
    syncBusyButtons();
  }
}

async function runGenerateVideo() {
  showError("");
  state.busyVideo = true;
  syncBusyButtons();
  vidStatusEl.textContent = "Aguarde (~30-90s)";

  try {
    const res = await fetch("/api/lia/generate-video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        presetId: state.presetId,
        prompt: vidPromptEl.value,
        aspectRatio: state.aspectRatio,
        duration: state.duration,
        resolution: state.resolution,
        imageFilename: state.generatedImageFilename,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Erro HTTP ${res.status}`);
    }

    vidPreviewEl.src = data.videoUrl;
    vidPreviewEl.classList.remove("hidden");
    vidEmptyEl.classList.add("hidden");
    vidPreviewEl.play().catch(() => {});

    btnDlVideo.href = data.videoUrl;
    btnDlVideo.download = data.filename;
    btnDlVideo.classList.remove("hidden");
    vidStatusEl.textContent = `${data.duration} · ${data.resolution}`;
    showToast(`Vídeo ${data.duration} (${data.resolution}) pronto e já disponível no Motor da LIA!`);
    await loadGallery();
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showError(msg);
    vidStatusEl.textContent = "Erro";
    return false;
  } finally {
    state.busyVideo = false;
    syncBusyButtons();
  }
}

btnGenImage.addEventListener("click", () => {
  if (!state.busyImage && !state.batchRunning) runGenerateImage();
});

btnGenVideo.addEventListener("click", () => {
  if (!state.busyVideo && !state.batchRunning) runGenerateVideo();
});

btnGenBoth.addEventListener("click", async () => {
  if (state.busyImage || state.busyVideo || state.batchRunning) return;
  const imgOk = await runGenerateImage();
  if (imgOk) {
    await runGenerateVideo();
  }
});

btnGenAll.addEventListener("click", async () => {
  if (state.batchRunning) {
    state.batchCancel = true;
    batchStatusEl.textContent = "Parando após finalizar o passo atual...";
    return;
  }
  const corePresets = MOVEMENT_PRESETS.filter((p) => p.id !== "custom");
  state.batchRunning = true;
  state.batchCancel = false;
  syncBusyButtons();

  let generatedCount = 0;
  for (let i = 0; i < corePresets.length; i++) {
    if (state.batchCancel) break;
    const preset = corePresets[i];
    const { latestImage, latestVideo } = getPresetSavedAssets(preset.id);
    if (latestVideo) continue;

    selectPreset(preset.id);
    batchStatusEl.textContent = `Lote ${i + 1}/${corePresets.length}: ${preset.title} (imagem)...`;

    if (!latestImage) {
      const okImg = await runGenerateImage();
      if (!okImg || state.batchCancel) break;
    }

    batchStatusEl.textContent = `Lote ${i + 1}/${corePresets.length}: ${preset.title} (vídeo ${state.duration})...`;
    const okVid = await runGenerateVideo();
    if (!okVid) break;
    generatedCount++;
  }

  state.batchRunning = false;
  syncBusyButtons();
  renderPresetList();
  batchStatusEl.textContent = state.batchCancel
    ? `Lote interrompido (${generatedCount} gerados).`
    : generatedCount > 0
      ? `Concluído! ${generatedCount} novos vídeos prontos no Motor da LIA.`
      : "Todas as 7 poses já possuem vídeo gerado!";
});

async function loadGallery() {
  try {
    const res = await fetch("/api/lia/generated");
    if (!res.ok) return;
    const data = await res.json();
    state.gallery = Array.isArray(data.items) ? data.items : [];
    renderGallery();
    renderPresetList();
  } catch {
    // Ignore transient load error
  }
}

function renderGallery() {
  galleryCountEl.textContent = `${state.gallery.length} ${state.gallery.length === 1 ? "arquivo" : "arquivos"}`;
  galleryGridEl.innerHTML = "";

  if (!state.gallery.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    empty.textContent = "Nenhuma imagem ou vídeo gerado ainda. Escolha um movimento à esquerda e clique em Gerar.";
    galleryGridEl.appendChild(empty);
    return;
  }

  for (const item of state.gallery) {
    const card = document.createElement("div");
    card.className = "gallery-item";

    const thumb = document.createElement("div");
    thumb.className = "gallery-thumb";
    if (item.type === "video") {
      const v = document.createElement("video");
      v.src = item.url;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.addEventListener("mouseenter", () => v.play().catch(() => {}));
      v.addEventListener("mouseleave", () => v.pause());
      thumb.appendChild(v);
    } else {
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = item.filename;
      img.referrerPolicy = "no-referrer";
      thumb.appendChild(img);
    }

    const info = document.createElement("div");
    info.className = "gallery-info";

    const name = document.createElement("div");
    name.className = "gallery-name mono";
    name.title = item.filename;
    name.textContent = item.filename;

    const btns = document.createElement("div");
    btns.className = "gallery-btns";

    if (item.type === "image") {
      const useBtn = document.createElement("button");
      useBtn.type = "button";
      useBtn.className = "btn-ghost";
      useBtn.textContent = "Usar no vídeo";
      useBtn.addEventListener("click", () => {
        state.generatedImageFilename = item.filename;
        imgPreviewEl.src = item.url;
        imgPreviewCaption.textContent = `Usando ${item.filename} como imagem-base para o Passo 2`;
        btnDlImage.href = item.url;
        btnDlImage.download = item.filename;
        btnDlImage.classList.remove("hidden");
        showToast("Imagem selecionada para o Passo 2!");
      });
      btns.appendChild(useBtn);
    } else {
      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "btn-ghost";
      playBtn.textContent = "Ver";
      playBtn.addEventListener("click", () => {
        vidPreviewEl.src = item.url;
        vidPreviewEl.classList.remove("hidden");
        vidEmptyEl.classList.add("hidden");
        vidPreviewEl.play().catch(() => {});
        btnDlVideo.href = item.url;
        btnDlVideo.download = item.filename;
        btnDlVideo.classList.remove("hidden");
      });
      btns.appendChild(playBtn);
    }

    const dl = document.createElement("a");
    dl.className = "btn-ghost";
    dl.href = item.url;
    dl.download = item.filename;
    dl.textContent = "Baixar";
    btns.appendChild(dl);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-ghost";
    del.textContent = "×";
    del.title = "Excluir arquivo";
    del.addEventListener("click", async () => {
      await fetch(`/api/lia/generated/${encodeURIComponent(item.filename)}`, { method: "DELETE" });
      await loadGallery();
      showToast("Arquivo removido.");
    });
    btns.appendChild(del);

    info.append(name, btns);
    card.append(thumb, info);
    galleryGridEl.appendChild(card);
  }
}

// Init
selectPreset(MOVEMENT_PRESETS[0].id);
syncBusyButtons();
loadGallery().then(() => selectPreset(state.presetId));
