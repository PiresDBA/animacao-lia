import "./studio.css";
import {
  LIA_CLIPS,
  CLIP_MAP,
  MOTION_PRESETS,
  DEFAULT_TIMELINE,
  LiaAssetEngine,
  renderLiaStage,
} from "./liaEngine.js";

const engine = new LiaAssetEngine();

// ============================================================================
// Application State
// ============================================================================
const state = {
  playbackMode: "timeline", // "timeline" | "clip"
  playing: true,
  backdrop: "studio", // "studio" | "chroma" | "alpha"
  aspect: "9:16", // "9:16" | "16:9"
  category: "all",
  search: "",
  timeline: DEFAULT_TIMELINE.map((c) => ({ ...c })),
  selectedCueId: DEFAULT_TIMELINE[0].id,
  selectedClipId: "shocked_gasp",
  singleClipMotion: "surto_shake",
  singleClipCaption: "",
  singleClipReconstruct: true,
  manualX: 0.5,
  scaleMultiplier: 1.0,
  globalTime: 0,
  // Per-clip runtime fine-tuning overrides for the lower-body reconstructor
  reconOverrides: {},
  recording: false,
};

let mediaRecorder = null;
let recordedChunks = [];

// ============================================================================
// DOM References
// ============================================================================
const canvas = document.getElementById("stage-canvas");
const ctx = canvas.getContext("2d");
const clipListEl = document.getElementById("clip-list");
const cueListEl = document.getElementById("cue-list");
const searchInput = document.getElementById("clip-search");
const filterTabs = document.querySelectorAll(".filter-tab");
const btnPlay = document.getElementById("btn-play");
const btnRestart = document.getElementById("btn-restart");
const btnRecord = document.getElementById("btn-record");
const btnExportJson = document.getElementById("btn-export-json");
const btnResetTimeline = document.getElementById("btn-reset-timeline");
const scrubber = document.getElementById("scrubber");
const timeReadout = document.getElementById("time-readout");
const stageHint = document.getElementById("stage-hint");
const toastEl = document.getElementById("toast");
const btnUploadClip = document.getElementById("btn-upload-clip");
const uploadClipInput = document.getElementById("upload-clip-input");
const clipCountSub = document.getElementById("clip-count-sub");

// Inspector Controls
const inspectorTitle = document.getElementById("inspector-clip-title");
const inspectorMeta = document.getElementById("inspector-clip-meta");
const motionSelect = document.getElementById("motion-select");
const durationInput = document.getElementById("duration-input");
const durationGroup = document.getElementById("duration-group");
const captionInput = document.getElementById("caption-input");
const scaleSlider = document.getElementById("scale-slider");
const scaleVal = document.getElementById("scale-val");
const reconToggle = document.getElementById("recon-toggle");
const reconDesc = document.getElementById("recon-desc");
const reconSlidersWrap = document.getElementById("recon-sliders");
const reconOverlap = document.getElementById("recon-overlap");
const reconOverlapVal = document.getElementById("recon-overlap-val");
const reconOffsetX = document.getElementById("recon-offset-x");
const reconOffsetXVal = document.getElementById("recon-offset-x-val");
const reconScale = document.getElementById("recon-scale");
const reconScaleVal = document.getElementById("recon-scale-val");

// ============================================================================
// Helpers
// ============================================================================
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("visible"), 2600);
}

function getTotalTimelineDuration() {
  return state.timeline.reduce((acc, c) => acc + Math.max(0.5, Number(c.duration) || 2), 0);
}

function getSingleClipDuration(clip) {
  if (!clip) return 4.0;
  if (clip.isGeneratedVideo) return 4.0;
  const fps = clip.fps || 24;
  const totalFrames = clip.pingPong ? Math.max(2, (clip.n - 1) * 2) : Math.max(1, clip.n);
  return Math.max(2.0, Math.min(9.0, totalFrames / fps));
}

function getCueAtTime(t) {
  if (!state.timeline.length) return null;
  let acc = 0;
  for (let i = 0; i < state.timeline.length; i++) {
    const cue = state.timeline[i];
    const dur = Math.max(0.5, Number(cue.duration) || 2);
    if (t < acc + dur || i === state.timeline.length - 1) {
      return { cue, index: i, localTime: Math.max(0, t - acc), startTime: acc, duration: dur };
    }
    acc += dur;
  }
  return null;
}

function getActiveClipAndConfig() {
  if (state.playbackMode === "timeline") {
    const selected = state.timeline.find((c) => c.id === state.selectedCueId) || state.timeline[0];
    if (selected) {
      return {
        clip: CLIP_MAP[selected.clipId] || LIA_CLIPS[0],
        cue: selected,
        reconstruct: selected.reconstruct,
        motion: selected.motion,
        caption: selected.caption,
      };
    }
  }
  const clip = CLIP_MAP[state.selectedClipId] || LIA_CLIPS[0];
  return {
    clip,
    cue: null,
    reconstruct: state.singleClipReconstruct,
    motion: state.singleClipMotion,
    caption: state.singleClipCaption,
  };
}

function getReconConfig(clip) {
  const base = clip.recon || {
    donorYStart: 0.78,
    overlapPx: 28,
    xOffsetFrac: 0,
    scale: 1.0,
    featherPx: 16,
    flipDonor: false,
  };
  return { ...base, ...(state.reconOverrides[clip.id] || {}) };
}

function syncCanvasResolution() {
  if (state.aspect === "9:16") {
    canvas.width = 720;
    canvas.height = 1280;
  } else {
    canvas.width = 1280;
    canvas.height = 720;
  }
}

function modeStatusLabel(clip) {
  if (clip.mode === "full_body") return { text: "Corpo inteiro", cls: "tag-full" };
  if (clip.mode === "edge_peek") return { text: "Entrada de borda", cls: "tag-edge" };
  if (clip.mode === "paws_only") return { text: "Pés reconstruídos", cls: "tag-recon" };
  return { text: "Cintura e pés reconstruídos", cls: "tag-recon" };
}

// ============================================================================
// UI Renderers
// ============================================================================
function renderClipLibrary() {
  if (clipCountSub) {
    const mp4Count = LIA_CLIPS.filter((c) => c.isGeneratedVideo).length;
    const seqCount = LIA_CLIPS.length - mp4Count;
    clipCountSub.textContent = `${LIA_CLIPS.length} clipes animados · 0 estáticas · ${seqCount} seq + ${mp4Count} MP4s`;
  }
  const q = state.search.trim().toLowerCase();
  const filtered = LIA_CLIPS.filter((c) => {
    if (state.category === "gerados") {
      if (c.category !== "gerados" && !c.isGeneratedVideo) return false;
    } else if (state.category !== "all" && c.category !== state.category) {
      return false;
    }
    if (q && !c.label.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) return false;
    return true;
  });

  const activeClipId = getActiveClipAndConfig().clip.id;
  clipListEl.innerHTML = "";

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "panel-sub";
    empty.style.padding = "16px 10px";
    empty.textContent = "Nenhum movimento encontrado para esse filtro.";
    clipListEl.appendChild(empty);
    return;
  }

  for (const clip of filtered) {
    const row = document.createElement("div");
    row.className = `clip-row${clip.id === activeClipId ? " active" : ""}`;

    const badge = modeStatusLabel(clip);
    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "clip-main";
    mainBtn.innerHTML = `
      <div class="clip-name">${clip.label}</div>
      <div class="clip-meta">
        <span class="mono">${clip.n}f</span>
        <span aria-hidden="true"> · </span>
        <span class="${badge.cls}">${badge.text}</span>
      </div>
    `;
    mainBtn.addEventListener("click", () => {
      state.playbackMode = "clip";
      state.selectedClipId = clip.id;
      state.singleClipMotion = clip.defaultMotion || "static_center";
      state.singleClipReconstruct = clip.mode === "paws_only" || clip.mode === "waist_and_paws";
      state.singleClipCaption = "";
      state.manualX = 0.5;
      state.globalTime = 0;
      state.playing = true;
      syncAllUI();
    });

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "clip-add-btn";
    addBtn.title = `Adicionar "${clip.label}" ao roteiro`;
    addBtn.setAttribute("aria-label", `Adicionar ${clip.label} ao roteiro`);
    addBtn.textContent = "+";
    addBtn.addEventListener("click", () => {
      const newCue = {
        id: `cue_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        clipId: clip.id,
        duration: 2.4,
        motion: clip.defaultMotion || "static_center",
        reconstruct: clip.mode === "paws_only" || clip.mode === "waist_and_paws",
        caption: "",
      };
      state.timeline.push(newCue);
      state.playbackMode = "timeline";
      state.selectedCueId = newCue.id;
      const startOfNew = getTotalTimelineDuration() - newCue.duration;
      state.globalTime = Math.max(0, startOfNew);
      syncAllUI();
      showToast(`"${clip.label}" adicionado ao roteiro`);
    });

    row.appendChild(mainBtn);
    row.appendChild(addBtn);
    clipListEl.appendChild(row);
  }
}

function renderTimelineList() {
  cueListEl.innerHTML = "";
  if (!state.timeline.length) {
    const empty = document.createElement("div");
    empty.className = "panel-sub";
    empty.textContent = "Roteiro vazio. Clique no + de qualquer movimento à esquerda para montar uma cena.";
    cueListEl.appendChild(empty);
    return;
  }

  let acc = 0;
  state.timeline.forEach((cue, idx) => {
    const clip = CLIP_MAP[cue.clipId] || LIA_CLIPS[0];
    const startSec = acc;
    acc += Math.max(0.5, Number(cue.duration) || 2);

    const item = document.createElement("div");
    item.className = `cue-item${state.playbackMode === "timeline" && cue.id === state.selectedCueId ? " active" : ""}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cue-btn";
    const motionLabel = MOTION_PRESETS.find((m) => m.id === cue.motion)?.label || cue.motion;
    btn.innerHTML = `
      <div class="cue-title">${idx + 1}. ${clip.label}</div>
      <div class="cue-sub">
        <span class="mono">${Number(cue.duration).toFixed(1)}s</span>
        <span aria-hidden="true"> · </span>
        <span>${motionLabel}</span>
        ${cue.reconstruct ? ' · <span>Pés ON</span>' : ""}
      </div>
    `;
    btn.addEventListener("click", () => {
      state.playbackMode = "timeline";
      state.selectedCueId = cue.id;
      state.globalTime = startSec + 0.01;
      syncAllUI();
    });

    const actions = document.createElement("div");
    actions.className = "cue-actions";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "icon-btn";
    upBtn.textContent = "↑";
    upBtn.title = "Mover para cima";
    upBtn.disabled = idx === 0;
    upBtn.addEventListener("click", () => {
      if (idx === 0) return;
      [state.timeline[idx - 1], state.timeline[idx]] = [state.timeline[idx], state.timeline[idx - 1]];
      syncAllUI();
    });

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "icon-btn";
    downBtn.textContent = "↓";
    downBtn.title = "Mover para baixo";
    downBtn.disabled = idx === state.timeline.length - 1;
    downBtn.addEventListener("click", () => {
      if (idx >= state.timeline.length - 1) return;
      [state.timeline[idx + 1], state.timeline[idx]] = [state.timeline[idx], state.timeline[idx + 1]];
      syncAllUI();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn danger";
    delBtn.textContent = "×";
    delBtn.title = "Remover cena";
    delBtn.addEventListener("click", () => {
      state.timeline.splice(idx, 1);
      if (state.selectedCueId === cue.id) {
        state.selectedCueId = state.timeline[0]?.id || null;
      }
      state.globalTime = Math.min(state.globalTime, Math.max(0, getTotalTimelineDuration() - 0.1));
      syncAllUI();
    });

    actions.append(upBtn, downBtn, delBtn);
    item.append(btn, actions);
    cueListEl.appendChild(item);
  });
}

function renderInspector() {
  const { clip, cue, reconstruct, motion, caption } = getActiveClipAndConfig();
  inspectorTitle.textContent = clip.label;
  inspectorMeta.textContent = `${clip.n} frames · ${clip.w}×${clip.h}px · ${clip.note}`;

  motionSelect.value = motion;
  captionInput.value = caption || "";
  scaleSlider.value = String(state.scaleMultiplier);
  scaleVal.textContent = `${Math.round(state.scaleMultiplier * 100)}%`;

  if (cue) {
    durationGroup.style.display = "flex";
    durationInput.value = String(cue.duration);
  } else {
    durationGroup.style.display = "none";
  }

  const canRecon = clip.mode === "paws_only" || clip.mode === "waist_and_paws";
  reconToggle.setAttribute("aria-checked", reconstruct ? "true" : "false");
  reconDesc.textContent = canRecon
    ? "Usa cintura limpa (sem braços) e patas reais da LIA sob o corte"
    : "Opcional para este clipe (já possui corpo inteiro ou borda)";

  const cfg = getReconConfig(clip);
  reconOverlap.value = String(cfg.overlapPx ?? 28);
  reconOverlapVal.textContent = `${cfg.overlapPx ?? 28}px`;
  reconOffsetX.value = String(Math.round((cfg.xOffsetFrac ?? 0) * 100));
  reconOffsetXVal.textContent = `${Math.round((cfg.xOffsetFrac ?? 0) * 100)}%`;
  reconScale.value = String(cfg.scale ?? 1.0);
  reconScaleVal.textContent = `${Math.round((cfg.scale ?? 1.0) * 100)}%`;

  reconSlidersWrap.classList.toggle("hidden", !reconstruct);
}

function syncToolbarStates() {
  document.querySelectorAll("[data-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === state.playbackMode);
  });
  document.querySelectorAll("[data-backdrop]").forEach((b) => {
    b.classList.toggle("active", b.dataset.backdrop === state.backdrop);
  });
  document.querySelectorAll("[data-aspect]").forEach((b) => {
    b.classList.toggle("active", b.dataset.aspect === state.aspect);
  });
  btnPlay.textContent = state.playing ? "Pausar" : "Reproduzir";
  stageHint.textContent =
    state.backdrop === "chroma"
      ? "Fundo Chroma #00FF00 ativo · Pronto para exportar para o Google Vids"
      : "Clique no palco para reposicionar a LIA horizontalmente";
}

function syncAllUI() {
  syncCanvasResolution();
  syncToolbarStates();
  renderClipLibrary();
  renderTimelineList();
  renderInspector();
}

// ============================================================================
// Wire Controls
// ============================================================================
MOTION_PRESETS.forEach((p) => {
  const opt = document.createElement("option");
  opt.value = p.id;
  opt.textContent = p.label;
  motionSelect.appendChild(opt);
});

searchInput.addEventListener("input", () => {
  state.search = searchInput.value;
  renderClipLibrary();
});

filterTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    filterTabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.category = tab.dataset.cat;
    renderClipLibrary();
  });
});

document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.playbackMode = btn.dataset.mode;
    state.globalTime = 0;
    syncAllUI();
  });
});

document.querySelectorAll("[data-backdrop]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.backdrop = btn.dataset.backdrop;
    syncToolbarStates();
  });
});

document.querySelectorAll("[data-aspect]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.aspect = btn.dataset.aspect;
    syncCanvasResolution();
    syncToolbarStates();
  });
});

btnPlay.addEventListener("click", () => {
  state.playing = !state.playing;
  syncToolbarStates();
});

btnRestart.addEventListener("click", () => {
  state.globalTime = 0;
  state.playing = true;
  syncToolbarStates();
});

scrubber.addEventListener("input", () => {
  const activeClip = CLIP_MAP[state.selectedClipId] || LIA_CLIPS[0];
  const total = state.playbackMode === "timeline" ? getTotalTimelineDuration() : getSingleClipDuration(activeClip);
  state.globalTime = (Number(scrubber.value) / 1000) * total;
});

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const relX = (e.clientX - rect.left) / rect.width;
  state.manualX = Math.max(0.12, Math.min(0.88, relX));
});

motionSelect.addEventListener("change", () => {
  const active = getActiveClipAndConfig();
  if (active.cue) {
    active.cue.motion = motionSelect.value;
  } else {
    state.singleClipMotion = motionSelect.value;
  }
  renderTimelineList();
});

durationInput.addEventListener("change", () => {
  const active = getActiveClipAndConfig();
  if (active.cue) {
    active.cue.duration = Math.max(0.6, Math.min(15, Number(durationInput.value) || 2.4));
    renderTimelineList();
  }
});

captionInput.addEventListener("input", () => {
  const active = getActiveClipAndConfig();
  if (active.cue) {
    active.cue.caption = captionInput.value;
  } else {
    state.singleClipCaption = captionInput.value;
  }
});

scaleSlider.addEventListener("input", () => {
  state.scaleMultiplier = Number(scaleSlider.value);
  scaleVal.textContent = `${Math.round(state.scaleMultiplier * 100)}%`;
});

reconToggle.addEventListener("click", () => {
  const active = getActiveClipAndConfig();
  const nextVal = !active.reconstruct;
  if (active.cue) {
    active.cue.reconstruct = nextVal;
  } else {
    state.singleClipReconstruct = nextVal;
  }
  renderInspector();
  renderTimelineList();
});

function updateReconOverride(patch) {
  const { clip } = getActiveClipAndConfig();
  state.reconOverrides[clip.id] = { ...(state.reconOverrides[clip.id] || {}), ...patch };
  renderInspector();
}

reconOverlap.addEventListener("input", () => {
  updateReconOverride({ overlapPx: Number(reconOverlap.value) });
});
reconOffsetX.addEventListener("input", () => {
  updateReconOverride({ xOffsetFrac: Number(reconOffsetX.value) / 100 });
});
reconScale.addEventListener("input", () => {
  updateReconOverride({ scale: Number(reconScale.value) });
});

btnResetTimeline.addEventListener("click", () => {
  state.timeline = DEFAULT_TIMELINE.map((c) => ({ ...c }));
  state.selectedCueId = state.timeline[0].id;
  state.playbackMode = "timeline";
  state.globalTime = 0;
  state.playing = true;
  syncAllUI();
  showToast("Roteiro padrão restaurado");
});

btnExportJson.addEventListener("click", () => {
  const payload = {
    engine: "LIA Mascot Studio",
    aspect: state.aspect,
    fps: 30,
    reconstructorOverrides: state.reconOverrides,
    timeline: state.timeline,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "lia_roteiro_mascote.json";
  a.click();
  URL.revokeObjectURL(url);
  showToast("Roteiro exportado (lia_roteiro_mascote.json)");
});

// ============================================================================
// 1-Click Chroma Key Video Recorder (.webm) for Google Vids
// ============================================================================
function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
  state.recording = false;
  btnRecord.classList.remove("recording");
  btnRecord.textContent = "Gravar Chroma";
}

btnRecord.addEventListener("click", () => {
  if (state.recording) {
    stopRecording();
    return;
  }

  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
    showToast("Seu navegador não suporta gravação direta de canvas.");
    return;
  }

  // Switch automatically to clean Chroma Green #00FF00 for Google Vids
  state.backdrop = "chroma";
  state.globalTime = 0;
  state.playing = true;
  syncToolbarStates();

  const stream = canvas.captureStream(30);
  const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

  recordedChunks = [];
  mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : undefined);
  mediaRecorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
  };
  mediaRecorder.onstop = () => {
    const blob = new Blob(recordedChunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lia_mascote_chroma_${state.aspect.replace(":", "x")}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Vídeo Chroma (.webm) pronto para importar no Google Vids!");
  };

  mediaRecorder.start();
  state.recording = true;
  btnRecord.classList.add("recording");
  btnRecord.textContent = "Parar Gravação";
  showToast("Gravando LIA em Chroma Verde (#00FF00)...");
});

// ============================================================================
// Main Render Loop (60fps smooth stage + 24fps LIA animation)
// ============================================================================
let prevNow = performance.now();
let lastActiveCueId = state.selectedCueId;

function tick(now) {
  const dt = Math.min(0.05, (now - prevNow) / 1000);
  prevNow = now;

  const isTimeline = state.playbackMode === "timeline" && state.timeline.length > 0;
  const activeSingleClip = CLIP_MAP[state.selectedClipId] || LIA_CLIPS[0];
  const totalDur = isTimeline ? getTotalTimelineDuration() : getSingleClipDuration(activeSingleClip);

  if (state.playing) {
    state.globalTime += dt;
    if (state.globalTime >= totalDur) {
      if (state.recording) {
        stopRecording();
      }
      state.globalTime = state.globalTime % Math.max(0.1, totalDur);
    }
  }

  let clip, motion, caption, reconstruct, localTime, cueDuration;

  if (isTimeline) {
    const cur = getCueAtTime(state.globalTime);
    clip = CLIP_MAP[cur.cue.clipId] || LIA_CLIPS[0];
    motion = cur.cue.motion;
    caption = cur.cue.caption;
    reconstruct = cur.cue.reconstruct;
    localTime = cur.localTime;
    cueDuration = cur.duration;

    if (cur.cue.id !== lastActiveCueId) {
      lastActiveCueId = cur.cue.id;
      state.selectedCueId = cur.cue.id;
      renderTimelineList();
      renderInspector();
      renderClipLibrary();
    }
  } else {
    clip = activeSingleClip;
    motion = state.singleClipMotion;
    caption = state.singleClipCaption;
    reconstruct = state.singleClipReconstruct;
    localTime = state.globalTime;
    cueDuration = totalDur;
  }

  const { img, frameNo } = engine.getFrameSyncOrLoad(clip, localTime);
  const sprite =
    img && reconstruct
      ? engine.buildReconstructedSprite(img, clip, getReconConfig(clip), localTime)
      : img;

  renderLiaStage(ctx, canvas.width, canvas.height, {
    sprite,
    clip,
    motion,
    localTime,
    cueDuration,
    backdrop: state.backdrop,
    caption,
    isReconstructed: Boolean(reconstruct),
    scaleMultiplier: state.scaleMultiplier,
    manualX: state.manualX,
  });

  scrubber.value = String(Math.round((state.globalTime / Math.max(0.1, totalDur)) * 1000));
  timeReadout.textContent = `${state.globalTime.toFixed(1)}s / ${totalDur.toFixed(1)}s · f_${String(frameNo).padStart(2, "0")}`;

  requestAnimationFrame(tick);
}

if (btnUploadClip && uploadClipInput) {
  btnUploadClip.addEventListener("click", () => uploadClipInput.click());
  uploadClipInput.addEventListener("change", async () => {
    const files = Array.from(uploadClipInput.files || []).filter((f) =>
      /\.(mp4|webm)$/i.test(f.name) || f.type.startsWith("video/")
    );
    if (!files.length) {
      showToast("Envie apenas vídeos animados (.mp4 ou .webm). Imagens estáticas não entram no motor.");
      uploadClipInput.value = "";
      return;
    }
    btnUploadClip.disabled = true;
    btnUploadClip.textContent = "Importando...";
    let okCount = 0;
    let lastError = "";
    try {
      for (const file of files) {
        const res = await fetch("/api/lia/upload", {
          method: "POST",
          headers: {
            "Content-Type": file.type || "video/mp4",
            "x-upload-filename": encodeURIComponent(file.name),
          },
          body: file,
        });
        if (res.ok) {
          okCount++;
        } else {
          const errJson = await res.json().catch(() => ({}));
          lastError = errJson.error || `HTTP ${res.status}`;
        }
      }
      const added = await engine.loadGeneratedVideoClips();
      if (added.length > 0) {
        const latest = added[0];
        state.category = latest.category || "gerados";
        filterTabs.forEach((b) =>
          b.classList.toggle("active", b.getAttribute("data-cat") === state.category)
        );
        state.playbackMode = "clip";
        state.selectedClipId = latest.id;
        state.singleClipMotion = latest.defaultMotion || "static_center";
        state.singleClipReconstruct = false;
        state.globalTime = 0;
        syncAllUI();
      }
      showToast(
        okCount > 0
          ? `${okCount} vídeo(s) MP4 importado(s) com Chroma Key automático!`
          : `Falha ao importar: ${lastError || "verifique o arquivo."}`
      );
    } catch (err) {
      showToast(`Erro ao importar vídeo: ${err?.message || "falha de rede"}`);
    } finally {
      uploadClipInput.value = "";
      btnUploadClip.disabled = false;
      btnUploadClip.textContent = "Importar MP4 / WebM";
    }
  });
}

// Boot
engine.ensureDonor().then(() => {
  // Preload first frames of default timeline cues for instant playback
  for (const cue of state.timeline) {
    const c = CLIP_MAP[cue.clipId];
    if (c) engine.prefetchClip(c, 0, 3);
  }
});

engine.loadGeneratedVideoClips().then((added) => {
  if (added.length > 0) {
    renderClipLibrary();
  }
});

syncAllUI();
requestAnimationFrame(tick);
