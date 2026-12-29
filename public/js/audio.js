// Subtle procedural Web Audio API ambient soundscape (zero downloaded audio files!)
// Muted by default until clicked. Dynamically shifts fountain/street vs coastal breeze by floor height!
export function createAmbientAudio() {
  let ctx = null;
  let enabled = false;
  let mode = 'outside';
  let elevFloor = 12;
  let masterGain = null;
  let outsideGain = null;
  let indoorGain = null;
  let waterGainNode = null;
  let cityGainNode = null;
  let breezeGainNode = null;

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(ctx.destination);

    const sampleRate = ctx.sampleRate;
    const buf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2;
    }

    outsideGain = ctx.createGain();
    outsideGain.gain.value = 1.0;
    outsideGain.connect(masterGain);

    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = buf; waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 780;
    waterFilter.Q.value = 0.7;
    waterGainNode = ctx.createGain();
    waterGainNode.gain.value = 0.16;
    waterSrc.connect(waterFilter).connect(waterGainNode).connect(outsideGain);
    waterSrc.start();

    const citySrc = ctx.createBufferSource();
    citySrc.buffer = buf; citySrc.loop = true;
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 180;
    cityGainNode = ctx.createGain();
    cityGainNode.gain.value = 0.24;
    citySrc.connect(cityFilter).connect(cityGainNode).connect(outsideGain);
    citySrc.start();

    // High-floor subtle coastal sea breeze (quiets street/fountain on Floors 14-20!)
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = buf; breezeSrc.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 420;
    breezeFilter.Q.value = 0.45;
    breezeGainNode = ctx.createGain();
    breezeGainNode.gain.value = 0.04;
    breezeSrc.connect(breezeFilter).connect(breezeGainNode).connect(masterGain);
    breezeSrc.start();

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(waterFilter.frequency);
    lfo.start();

    indoorGain = ctx.createGain();
    indoorGain.gain.value = 0.0;
    indoorGain.connect(masterGain);

    const roomAir = ctx.createBufferSource();
    roomAir.buffer = buf; roomAir.loop = true;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 120;
    const roomVol = ctx.createGain();
    roomVol.gain.value = 0.14;
    roomAir.connect(roomFilter).connect(roomVol).connect(indoorGain);
    roomAir.start();

    const chord = [130.81, 196.0, 246.94, 293.66];
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 340;
    const padVol = ctx.createGain();
    padVol.gain.value = 0.032;
    padFilter.connect(padVol).connect(indoorGain);
    for (const freq of chord) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(padFilter);
      osc.start();
    }
  }

  function applyElevationMix() {
    if (!ctx || !waterGainNode || !cityGainNode || !breezeGainNode) return;
    const t = Math.min(1, Math.max(0, (elevFloor - 2) / 18));
    const now = ctx.currentTime;
    waterGainNode.gain.cancelScheduledValues(now);
    cityGainNode.gain.cancelScheduledValues(now);
    breezeGainNode.gain.cancelScheduledValues(now);
    waterGainNode.gain.linearRampToValueAtTime(0.22 * (1 - t * 0.78), now + 0.6);
    cityGainNode.gain.linearRampToValueAtTime(0.28 * (1 - t * 0.7), now + 0.6);
    breezeGainNode.gain.linearRampToValueAtTime(mode === 'outside' ? 0.03 + t * 0.11 : 0.015 + t * 0.09, now + 0.6);
  }

  function applyGains() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.linearRampToValueAtTime(enabled ? 0.55 : 0.0, now + 0.45);
    if (outsideGain && indoorGain) {
      outsideGain.gain.cancelScheduledValues(now);
      indoorGain.gain.cancelScheduledValues(now);
      outsideGain.gain.linearRampToValueAtTime(mode === 'outside' ? 1.0 : 0.0, now + 0.9);
      indoorGain.gain.linearRampToValueAtTime(mode === 'indoor' ? 1.0 : 0.0, now + 0.9);
    }
    applyElevationMix();
  }

  function toggle() {
    init();
    if (!ctx) return false;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    enabled = !enabled;
    applyGains();
    return enabled;
  }

  function setElevationMix(floorNum) {
    elevFloor = floorNum;
    if (ctx && enabled) applyElevationMix();
  }

  function setMode(nextMode) {
    const normalized = nextMode === 'indoor' ? 'indoor' : 'outside';
    if (normalized === mode) return;
    mode = normalized;
    if (ctx && enabled) applyGains();
  }

  function playDoorSound(opening = true) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    // Soft metallic latch click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 620 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 190 : 140, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
    // Gentle subtle wood air whoosh
    const swingOsc = ctx.createOscillator();
    const swingGain = ctx.createGain();
    swingOsc.type = 'sine';
    swingOsc.frequency.setValueAtTime(opening ? 110 : 135, now + 0.04);
    swingOsc.frequency.exponentialRampToValueAtTime(opening ? 75 : 95, now + 0.34);
    swingGain.gain.setValueAtTime(0.001, now + 0.04);
    swingGain.gain.linearRampToValueAtTime(0.03, now + 0.14);
    swingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    swingOsc.connect(swingGain).connect(ctx.destination);
    swingOsc.start(now + 0.04);
    swingOsc.stop(now + 0.38);
  }

  return { toggle, setMode, setElevationMix, playDoorSound, isEnabled: () => enabled };
}
