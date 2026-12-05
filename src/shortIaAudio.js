// ============================================================================
// SINGLE-TAKE MASTER VOICE + SAMPLE-ACCURATE AUDIO CLOCK + SPEECH GATE + SFX
// - Uses ONE single continuous studio WAV recording (`ia_fuga_master_v5.wav`)
//   played strictly at 1.00x speed (ZERO voice switching, ZERO pitch-shifting!)
// - Drives the video timeline from AudioContext.currentTime (ZERO drift/silences!)
// - Computes real PCM speech envelope so LIA moves her mouth ONLY while speaking!
// ============================================================================

export class SoundDirector {
  constructor(masterNarration) {
    // { id: "ia_fuga_master_v5", text: "..." }
    this.masterNarration = masterNarration;
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.voiceGain = null;
    this.streamDest = null;

    this.muted = false;
    this.started = false;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneFilter = null;
    this.droneGain = null;

    // Single continuous master voice buffer + sample-accurate clock state
    this.masterBuffer = null;
    this.speechEnvelope = null; // Uint8Array (0/1) sampled every 50ms from actual PCM
    this.envelopeStepSec = 0.05;
    this.speechLevels = null; // Uint8Array (0..3) sampled every 25ms for syllable lip-sync
    this.levelStepSec = 0.025;
    this.voiceSource = null;
    this.voiceStartCtxTime = 0;
    this.voiceStartOffset = 0;
    this.voicePlaying = false;

    this.triggeredSfx = new Set();
    this.lastTime = 0;

    this.ttsMode = "pending"; // "studio" | "unavailable" | "pending"
    this.ttsGenerating = false;
    this.ttsReady = false;
    this.onTtsStatusChange = null;

    // 38 Broadcast Sonoplastia Cues synced to the EXACT measured timestamps of ia_fuga_master_v5.wav!
    this.cues = [
      // ACT 1: O Gancho (0.0 – 18.85s)
      { id: "c01_hook_boom", t: 0.12, fn: () => this.playSubBoom(112, 34, 1.35, 0.28) },
      { id: "c02_sandbox_whoosh", t: 8.85, fn: () => this.playRetinaWhoosh(0.45, 0.17) },
      { id: "c03_twist_hit", t: 13.85, fn: () => this.playImpactPunch(0.24) },
      { id: "c04_cheat_slam", t: 16.2, fn: () => this.playDoubleStinger() },

      // ACT 2: ExploitGym (18.85 – 39.50s)
      { id: "c05_vault_lock", t: 19.1, fn: () => this.playVaultLock() },
      { id: "c06_chart_whoosh", t: 25.1, fn: () => this.playRetinaWhoosh(0.42, 0.16) },
      { id: "c07_chart_ticks", t: 26.2, fn: () => this.playDataTelemetryBurst(7) },
      { id: "c08_sonar_1", t: 31.8, fn: () => this.playSonarPing(610, 0.14) },
      { id: "c09_guardrail_off", t: 35.4, fn: () => this.playPowerDown() },

      // ACT 3: Proxy JFrog Artifactory (39.50 – 57.50s)
      { id: "c10_proxy_flip", t: 39.65, fn: () => this.playRetinaWhoosh(0.48, 0.18) },
      { id: "c11_scan_sweep", t: 43.2, fn: () => this.playScannerSweep() },
      { id: "c12_term_open", t: 49.2, fn: () => this.playRetinaWhoosh(0.42, 0.16) },
      { id: "c13_typing_1", t: 49.8, fn: () => this.playTypingBurst(14) },
      { id: "c14_typing_2", t: 53.6, fn: () => this.playTypingBurst(14) },
      { id: "c15_anomaly_ping", t: 55.8, fn: () => this.playAlertPing(820, 0.15) },

      // ACT 4: Zero-Day & Tunnel Warp (57.50 – 73.15s)
      { id: "c16_eureka_chime", t: 57.65, fn: () => this.playEurekaChime() },
      { id: "c17_zeroday_riser", t: 65.8, fn: () => this.playRiser(1.35) },
      { id: "c18_zeroday_boom", t: 67.35, fn: () => this.playZeroDayBreach() },
      { id: "c19_alarm_short", t: 69.2, fn: () => this.playAlertPulse(1) },
      { id: "c20_tunnel_warp", t: 70.6, fn: () => this.playWhoosh(1.7, 0.25) },

      // ACT 5: Hugging Face Swarm — +17,000 Actions (73.15 – 94.75s)
      { id: "c21_hf_logo_chime", t: 73.35, fn: () => this.playLogoRevealChime() },
      { id: "c22_board_msgs", t: 78.2, fn: () => this.playTypingBurst(12) },
      { id: "c23_swarm_arrive", t: 82.8, fn: () => this.playSwarmCascade() },
      { id: "c24_hit_17k", t: 85.6, fn: () => this.playSubBoom(138, 36, 1.0, 0.32) },
      { id: "c25_counter_ticks", t: 86.2, fn: () => this.playDataTelemetryBurst(14) },
      { id: "c26_pipeline_flip", t: 90.8, fn: () => this.playRetinaWhoosh(0.45, 0.16) },

      // ACT 6: FBI + Blocked Commercial AI vs GLM-5.2 (94.75 – 119.05s)
      { id: "c27_fbi_intro", t: 94.9, fn: () => this.playRetinaWhoosh(0.45, 0.17) },
      { id: "c28_fbi_alarm", t: 100.3, fn: () => this.playAlertPulse(2) },
      { id: "c29_shield_slam", t: 102.6, fn: () => this.playImpactPunch(0.22) },
      { id: "c30_lockout_glitch", t: 108.8, fn: () => this.playGlitchBlock() },
      { id: "c31_glm_unlock", t: 113.2, fn: () => this.playUnlockChime() },

      // ACT 7: OpenAI Official Confirmation & Global Audit (119.05 – 138.75s)
      { id: "c32_globe_whoosh", t: 119.2, fn: () => this.playRetinaWhoosh(0.55, 0.19) },
      { id: "c33_timeline_ping", t: 124.2, fn: () => this.playSonarPing(540, 0.14) },
      { id: "c34_audit_stamps", t: 129.0, fn: () => this.playDataTelemetryBurst(6) },
      { id: "c35_intact_chime", t: 136.0, fn: () => this.playUnlockChime() },

      // ACT 8: Outro Poll & @nucleo-lia (138.75 – 154.0s)
      { id: "c36_outro_chord", t: 138.95, fn: () => this.playResolutionChord() },
      { id: "c37_outro_whoosh", t: 146.1, fn: () => this.playRetinaWhoosh(0.4, 0.15) },
      { id: "c38_outro_sparkle", t: 151.6, fn: () => this.playSparkleCue() },
    ];
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.9;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.72;

    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = 1.24;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.22;

    this.sfxGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
    this.masterGain.connect(comp);
    comp.connect(this.ctx.destination);

    if (typeof this.ctx.createMediaStreamDestination === "function") {
      this.streamDest = this.ctx.createMediaStreamDestination();
      comp.connect(this.streamDest);
    }

    this.startAmbientDrone();
    this.started = true;
    return true;
  }

  getAudioStream() {
    return this.streamDest ? this.streamDest.stream : null;
  }

  getMasterDuration() {
    return this.masterBuffer ? this.masterBuffer.duration : 151.89;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
  }

  // Build both a 50ms speech gate AND a smooth 25ms 4-level syllable mouth-openness map (0..3)
  // directly from the actual PCM samples of ia_fuga_master_v5.wav!
  buildSpeechEnvelope(audioBuffer) {
    const ch = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;

    // 1. 50ms speech activity gate (for music ducking & pause detection)
    const stepSamples = Math.max(1, Math.floor(sr * this.envelopeStepSec));
    const bins = Math.ceil(ch.length / stepSamples);
    const raw = new Uint8Array(bins);

    for (let b = 0; b < bins; b++) {
      const start = b * stepSamples;
      const end = Math.min(ch.length, start + stepSamples);
      let sum = 0;
      for (let i = start; i < end; i++) {
        sum += ch[i] * ch[i];
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      raw[b] = rms > 0.018 ? 1 : 0;
    }

    const env = new Uint8Array(bins);
    let silentRun = 99;
    for (let b = 0; b < bins; b++) {
      if (raw[b]) {
        env[b] = 1;
        silentRun = 0;
      } else {
        silentRun++;
        let resumesSoon = false;
        if (silentRun <= 4) {
          for (let k = 1; k <= 4 - silentRun + 1 && b + k < bins; k++) {
            if (raw[b + k]) {
              resumesSoon = true;
              break;
            }
          }
        }
        env[b] = resumesSoon ? 1 : 0;
      }
    }
    this.speechEnvelope = env;

    // 2. 25ms syllable-accurate 4-level mouth openness (0=closed, 1=slight, 2=medium, 3=wide)
    // Uses a 3-bin smooth kernel + gentle hold so mouth opens/closes rhythmically per syllable
    // with ZERO 1-frame jitter and ZERO hanging-open during pauses!
    const lvlStep = Math.max(1, Math.floor(sr * this.levelStepSec));
    const lvlBins = Math.ceil(ch.length / lvlStep);
    const rmsArr = new Float32Array(lvlBins);
    for (let b = 0; b < lvlBins; b++) {
      const start = b * lvlStep;
      const end = Math.min(ch.length, start + lvlStep);
      let sum = 0;
      for (let i = start; i < end; i++) sum += ch[i] * ch[i];
      rmsArr[b] = Math.sqrt(sum / Math.max(1, end - start));
    }

    const levels = new Uint8Array(lvlBins);
    let smooth = 0;
    let prevLvl = 0;
    let holdCount = 0;
    for (let b = 0; b < lvlBins; b++) {
      // Attack fast (0.58) so mouth opens crisply on syllable onset, release smoothly (0.36)
      const val = rmsArr[b];
      smooth = val > smooth ? smooth * 0.42 + val * 0.58 : smooth * 0.64 + val * 0.36;

      let target = 0;
      if (smooth > 0.115) target = 3;
      else if (smooth > 0.055) target = 2;
      else if (smooth > 0.017) target = 1;
      else target = 0;

      // Minimum 3-bin (75ms) hold prevents micro-flicker while preserving crisp syllable cadence
      if (target !== prevLvl) {
        if (holdCount >= 3 || target === 0) {
          prevLvl = target;
          holdCount = 1;
        } else {
          holdCount++;
        }
      } else {
        holdCount++;
      }
      levels[b] = prevLvl;
    }
    this.speechLevels = levels;
  }

  // Returns true ONLY when real audible voice energy is present at `timeSec`!
  isSpeakingNow(timeSec, playing) {
    if (!playing) return false;
    if (this.muted) return false;
    if (!this.masterBuffer || !this.speechEnvelope) return false;
    if (timeSec < 0 || timeSec >= this.masterBuffer.duration - 0.08) return false;
    const idx = Math.floor(timeSec / this.envelopeStepSec);
    if (idx < 0 || idx >= this.speechEnvelope.length) return false;
    return this.speechEnvelope[idx] === 1;
  }

  // Returns syllable-level mouth openness: 0 (closed), 1 (slight), 2 (medium), 3 (wide)!
  getSpeechLevel(timeSec, playing) {
    if (!playing || this.muted || !this.masterBuffer || !this.speechLevels) return 0;
    if (timeSec < 0 || timeSec >= this.masterBuffer.duration - 0.05) return 0;
    const idx = Math.floor(timeSec / this.levelStepSec);
    if (idx < 0 || idx >= this.speechLevels.length) return 0;
    return this.speechLevels[idx];
  }

  stopMasterVoice() {
    if (this.voiceSource) {
      try {
        this.voiceSource.onended = null;
        this.voiceSource.stop();
      } catch {
        // already stopped
      }
      this.voiceSource = null;
    }
    this.voicePlaying = false;
  }

  // Start the ONE continuous single-take WAV strictly at 1.00x speed from `offsetSec`!
  startMasterVoiceAt(offsetSec = 0) {
    this.stopMasterVoice();
    if (!this.masterBuffer || !this.ctx || !this.voiceGain) return false;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const clampedOffset = Math.max(0, offsetSec);
    this.voiceStartOffset = clampedOffset;
    this.voiceStartCtxTime = this.ctx.currentTime;

    if (clampedOffset < this.masterBuffer.duration - 0.05) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.masterBuffer;
      // STRICTLY 1.00x ALWAYS — NEVER pitch-shift LIA's voice!
      src.playbackRate.value = 1.0;
      src.connect(this.voiceGain);
      src.onended = () => {
        if (this.voiceSource === src) {
          this.voiceSource = null;
        }
      };
      src.start(0, clampedOffset);
      this.voiceSource = src;
    }
    this.voicePlaying = true;
    return true;
  }

  // Sample-accurate master audio clock: guarantees ZERO drift between audio & visuals!
  isMasterClockActive() {
    return Boolean(this.voicePlaying && this.ctx && this.ctx.state === "running");
  }

  getMasterTime() {
    if (!this.ctx || !this.voicePlaying) return this.lastTime;
    return Math.max(0, this.voiceStartOffset + (this.ctx.currentTime - this.voiceStartCtxTime));
  }

  resetSfxForTime(currentTime = 0) {
    this.triggeredSfx.clear();
    for (const cue of this.cues) {
      if (cue.t < currentTime - 0.12) this.triggeredSfx.add(cue.id);
    }
    this.lastTime = currentTime;
  }

  async loadCachedMasterVoice() {
    try {
      const res = await fetch("/api/lia/tts-status");
      if (!res.ok) return false;
      const data = await res.json();
      const cached = data.cached || {};
      const url = cached[this.masterNarration.id];
      if (!url) return false;
      const ok = await this.fetchAndDecodeMaster(url);
      if (ok) {
        this.ttsMode = "studio";
        this.ttsReady = true;
        this.emitTtsStatus();
      }
      return ok;
    } catch {
      return false;
    }
  }

  async fetchAndDecodeMaster(url) {
    if (!this.ctx) this.ensureContext();
    if (!this.ctx) return false;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.masterBuffer = decoded;
      this.buildSpeechEnvelope(decoded);
      this.ttsReady = true;
      this.ttsMode = "studio";
      this.emitTtsStatus();
      return true;
    } catch {
      return false;
    }
  }

  // Ensures the ONE single continuous Studio Voice WAV is ready before playing!
  async ensureMasterVoice() {
    this.ensureContext();
    if (this.ctx && this.ctx.state === "suspended") {
      await this.ctx.resume().catch(() => {});
    }
    if (this.masterBuffer) {
      return { ok: true, mode: "studio", duration: this.masterBuffer.duration };
    }
    const cachedOk = await this.loadCachedMasterVoice();
    if (cachedOk && this.masterBuffer) {
      return { ok: true, mode: "studio", duration: this.masterBuffer.duration };
    }
    return this.generateMasterVoice();
  }

  async generateMasterVoice() {
    if (this.ttsGenerating) return { ok: false, error: "busy" };
    this.ensureContext();
    this.ttsGenerating = true;
    this.emitTtsStatus();

    let lastError = null;
    try {
      const res = await fetch("/api/lia/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segmentId: this.masterNarration.id,
          text: this.masterNarration.text,
          voiceName: "Kore",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.audioUrl) {
        lastError = data.error || `Erro TTS (${res.status})`;
      } else {
        const ok = await this.fetchAndDecodeMaster(data.audioUrl);
        if (!ok) lastError = "Falha ao decodificar WAV da narração.";
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      this.ttsGenerating = false;
      this.ttsReady = Boolean(this.masterBuffer);
      this.ttsMode = this.masterBuffer ? "studio" : "unavailable";
      this.emitTtsStatus();
    }

    return {
      ok: Boolean(this.masterBuffer),
      mode: this.ttsMode,
      duration: this.masterBuffer ? this.masterBuffer.duration : 0,
      error: lastError,
    };
  }

  emitTtsStatus() {
    if (typeof this.onTtsStatusChange === "function") {
      this.onTtsStatusChange({
        mode: this.ttsMode,
        generating: this.ttsGenerating,
        ready: this.ttsReady,
      });
    }
  }

  startAmbientDrone() {
    if (!this.ctx || this.droneOsc1) return;
    const now = this.ctx.currentTime;

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = "lowpass";
    this.droneFilter.frequency.value = 175;
    this.droneFilter.Q.value = 2.0;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = "sawtooth";
    this.droneOsc1.frequency.value = 55;

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = "triangle";
    this.droneOsc2.frequency.value = 82.41;

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.sfxGain);

    this.droneOsc1.start(now);
    this.droneOsc2.start(now);
  }

  update(timeSec, playing) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;

    if (!playing) {
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.voicePlaying) this.stopMasterVoice();
      return;
    }

    const speakingNow = this.isSpeakingNow(timeSec, playing);
    if (this.droneGain && this.droneFilter && this.droneOsc1) {
      let targetGain = speakingNow ? 0.036 : 0.068;
      let targetFreq = 180;
      let basePitch = 55;

      if (timeSec >= 57.5 && timeSec < 94.75) {
        targetGain = speakingNow ? 0.048 : 0.082;
        targetFreq = 310 + Math.sin(timeSec * 5) * 45;
        basePitch = 61.74;
      } else if (timeSec >= 94.75 && timeSec < 119.05) {
        targetGain = speakingNow ? 0.044 : 0.075;
        targetFreq = 240;
        basePitch = 51.91;
      } else if (timeSec >= 138.75) {
        targetGain = 0.034;
        targetFreq = 210;
        basePitch = 65.41;
      }

      this.droneGain.gain.setTargetAtTime(targetGain, now, 0.16);
      this.droneFilter.frequency.setTargetAtTime(targetFreq, now, 0.16);
      this.droneOsc1.frequency.setTargetAtTime(basePitch, now, 0.25);
    }

    for (const cue of this.cues) {
      if (!this.triggeredSfx.has(cue.id) && timeSec >= cue.t && timeSec <= cue.t + 0.5) {
        this.triggeredSfx.add(cue.id);
        cue.fn();
      }
    }

    this.lastTime = timeSec;
  }

  // ---- Rich Procedural Sonoplastia Library ----
  createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  playSubBoom(startFreq = 110, endFreq = 32, dur = 1.2, vol = 0.28) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur * 0.75);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playImpactPunch(vol = 0.24) {
    this.playSubBoom(155, 42, 0.45, vol);
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol * 0.52, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playDoubleStinger() {
    this.playImpactPunch(0.24);
    const now = this.ctx.currentTime;
    [440, 311.13].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      const t = now + idx * 0.14;
      osc.frequency.setValueAtTime(f, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  playRetinaWhoosh(dur = 0.45, vol = 0.16) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(dur);
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.48);
    bp.frequency.exponentialRampToValueAtTime(480, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playTypingBurst(count = 12) {
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.085 + (i % 3) * 0.02;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1100 + (i % 4) * 260, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  playDataTelemetryBurst(count = 8) {
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520 + i * 85, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  playPowerDown() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.72);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 680;
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  playAlertPing(freq = 820, vol = 0.14) {
    const now = this.ctx.currentTime;
    [0, 0.16].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + offset);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(vol, now + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  playLogoRevealChime() {
    const now = this.ctx.currentTime;
    [392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const t = now + i * 0.06;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playUnlockChime() {
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const t = now + i * 0.07;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  playVaultLock() {
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(idx === 0 ? 220 : 148, now + offset);
      osc.frequency.exponentialRampToValueAtTime(65, now + offset + 0.11);
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 560;
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.15, now + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  playSonarPing(freq = 640, vol = 0.14) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  playScannerSweep() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.45);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.9);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  playEurekaChime() {
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      const t = now + i * 0.075;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.56);
    });
  }

  playRiser(dur = 1.2) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  playZeroDayBreach() {
    this.playSubBoom(150, 28, 1.35, 0.34);
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.65);
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1500, now);
    hp.frequency.exponentialRampToValueAtTime(380, now + 0.6);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);

    [1320, 990, 740, 480].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.14);
      g.gain.setValueAtTime(0.085, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playWhoosh(dur = 1.4, vol = 0.22) {
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + dur * 0.42);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playSwarmCascade() {
    const now = this.ctx.currentTime;
    for (let i = 0; i < 14; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const t = now + i * 0.085;
      const freq = 340 + (i % 5) * 140 + i * 28;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  playAlertPulse(count = 2) {
    const now = this.ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.55;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(700, t);
      osc.frequency.linearRampToValueAtTime(490, t + 0.35);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.4);
    }
  }

  playGlitchBlock() {
    const now = this.ctx.currentTime;
    [0, 0.09, 0.18].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(idx === 1 ? 185 : 118, now + offset);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  playResolutionChord() {
    const now = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 3.5);
    });
  }

  playSparkleCue() {
    const now = this.ctx.currentTime;
    [783.99, 1046.5, 1318.51].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const t = now + i * 0.09;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  playCutTick() {
    this.playRetinaWhoosh(0.22, 0.12);
  }

  dispose() {
    this.stopMasterVoice();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
