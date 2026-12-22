// Procedural Web Audio synthesizer: kart engine hum, drift sparks, boost turbo whoosh, item SFX, spin-out, and upbeat original BGM.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let engineOsc = null;
  let engineGain = null;
  let bgmTimer = 0;
  let bgmStep = 0;

  const MELODY = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
  const BASS = [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196.0, 146.83];

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 65;
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch {
      ctx = null;
    }
  }

  function tone(freq, duration, type = 'triangle', volume = 0.08, slideTo = null) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  return {
    unlock,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      }
      return muted;
    },
    update(player, mode, dt) {
      if (!ctx || muted || !engineOsc || !engineGain) return;
      const now = ctx.currentTime;
      const active = mode === 'race' || mode === 'grid';
      const speedNorm = Math.max(0, Math.min(1.5, Math.abs(player.speed) / 95));
      const targetFreq = 58 + speedNorm * 95 + player.boost.intensity * 48;
      const targetVol = active ? 0.032 + speedNorm * 0.025 : 0;
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
      engineGain.gain.setTargetAtTime(targetVol, now, 0.06);

      // Upbeat original synthwave racing BGM loop during active race
      if (mode === 'race') {
        bgmTimer -= dt;
        if (bgmTimer <= 0) {
          bgmTimer = 0.19;
          const idx = bgmStep % MELODY.length;
          tone(BASS[idx], 0.16, 'triangle', 0.035);
          if (bgmStep % 2 === 0) {
            tone(MELODY[idx], 0.14, 'square', 0.022);
          }
          bgmStep += 1;
        }
      }
    },
    playCountdown(go) {
      tone(go ? 880 : 440, go ? 0.32 : 0.16, 'square', 0.09, go ? 1174 : null);
    },
    playDriftTier(tier) {
      const notes = [440, 587, 740, 988];
      tone(notes[tier] || 587, 0.14, 'triangle', 0.09);
    },
    playBoost(source) {
      tone(source === 'comet' ? 320 : 240, 0.34, 'sawtooth', 0.08, source === 'comet' ? 980 : 720);
    },
    playItemPickup() {
      tone(660, 0.1, 'sine', 0.08, 990);
    },
    playItemUse() {
      tone(520, 0.18, 'triangle', 0.08, 310);
    },
    playSpinout(blocked) {
      if (blocked) {
        tone(620, 0.2, 'triangle', 0.09, 880);
      } else {
        tone(540, 0.42, 'sawtooth', 0.09, 150);
      }
    },
    playShortcut() {
      tone(587, 0.12, 'triangle', 0.09);
      setTimeout(() => tone(880, 0.2, 'triangle', 0.09), 90);
    },
    playLap(finalLap) {
      tone(finalLap ? 784 : 659, 0.16, 'square', 0.08);
      setTimeout(() => tone(finalLap ? 1046 : 880, 0.24, 'square', 0.08), 120);
    },
    playVictory() {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.09), i * 110));
    },
  };
}
