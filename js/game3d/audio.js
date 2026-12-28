/**
 * Procedural Web Audio Sound Engine
 * --------------------------------------------------------------------------
 * Zero external audio files required — generates subtle, comfortable:
 *  - Gentle road ambience (soft low-pass filtered breeze)
 *  - Bicycle tyre rolling hum & soft pedal/chain clicks synced to speed
 *  - Subtle braking whisper when slowing down
 *  - Soft passing vehicle whoosh when cars/buses pass near the cyclist
 *  - Pleasant chime on checkpoint completion
 *
 * Respects browser autoplay restrictions (unlocks on first user gesture)
 * and persists mute preference for the current session.
 */

const MUTE_KEY = 'melvin_ride_muted';

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let ambienceGain = null;
  let tyreGain = null;
  let tyreFilter = null;
  let unlocked = false;
  let muted = false;
  let pedalAccum = 0;

  try {
    muted = window.sessionStorage.getItem(MUTE_KEY) === '1';
  } catch { /* ignore */ }

  function createNoiseBuffer(audioCtx, durationSec = 2.0) {
    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.2;
    }
    return buffer;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended' && !muted) {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.9;
      masterGain.connect(ctx.destination);

      const noiseBuf = createNoiseBuffer(ctx, 2.5);

      // Gentle road ambience
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = noiseBuf;
      ambSrc.loop = true;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 380;
      ambienceGain = ctx.createGain();
      ambienceGain.gain.value = 0.14;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambienceGain);
      ambienceGain.connect(masterGain);
      ambSrc.start();

      // Clear bicycle tyre roll sound
      const tyreSrc = ctx.createBufferSource();
      tyreSrc.buffer = noiseBuf;
      tyreSrc.loop = true;
      tyreFilter = ctx.createBiquadFilter();
      tyreFilter.type = 'bandpass';
      tyreFilter.frequency.value = 560;
      tyreFilter.Q.value = 1.2;
      tyreGain = ctx.createGain();
      tyreGain.gain.value = 0;
      tyreSrc.connect(tyreFilter);
      tyreFilter.connect(tyreGain);
      tyreGain.connect(masterGain);
      tyreSrc.start();

      unlocked = true;
    } catch {
      /* ignore Web Audio errors on restricted environments */
    }
  }

  function playPedalClick() {
    if (!unlocked || muted || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.045);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playPassWhoosh(intensity = 0.5) {
    if (!unlocked || muted || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + intensity * 35, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 * Math.min(1, intensity), now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  function playBrakeWhisper() {
    if (!unlocked || muted || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.16);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playCheckpointChime() {
    if (!unlocked || muted || !ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.16, now + idx * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.48);
    });
  }

  function update(dt, speedMps, active) {
    if (!unlocked || !ctx || !tyreGain || !tyreFilter) return;
    const absSpd = active ? Math.abs(speedMps) : 0;
    const norm = Math.min(1, absSpd / 11.5);
    const now = ctx.currentTime;

    tyreGain.gain.setTargetAtTime(norm * 0.18, now, 0.08);
    tyreFilter.frequency.setTargetAtTime(360 + norm * 480, now, 0.08);

    if (absSpd > 0.6) {
      pedalAccum += dt * (0.65 + norm * 1.15);
      if (pedalAccum >= 1.0) {
        pedalAccum -= 1.0;
        playPedalClick();
      }
    } else {
      pedalAccum = 0;
    }
  }

  function setMuted(next) {
    muted = Boolean(next);
    try {
      window.sessionStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch { /* ignore */ }
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.04);
    }
  }

  function toggleMute() {
    unlock();
    setMuted(!muted);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function dispose() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    unlock,
    update,
    playPassWhoosh,
    playBrakeWhisper,
    playCheckpointChime,
    toggleMute,
    isMuted,
    dispose,
  };
}
