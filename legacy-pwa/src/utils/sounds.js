// Web Audio API Synthesizer for high-fidelity custom ping sounds

let audioCtx = null;

const getAudioContext = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
};

export const initAudio = () => {
  try {
    getAudioContext();
  } catch (e) {
    console.warn("Web Audio API not supported or blocked", e);
  }
};

export const playPingSound = (type) => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (type) {
      case 'nudge': {
        // A deep tactile sub-bass thumb pluck
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);

        gain.gain.setValueAtTime(0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }

      case 'hype': {
        // Energetic bubbly ascending major chord arpeggio
        const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.05);

          gain.gain.setValueAtTime(0, now + idx * 0.05);
          gain.gain.linearRampToValueAtTime(0.3, now + idx * 0.05 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.05 + 0.2);

          // Add a subtle frequency vibrato
          osc.frequency.linearRampToValueAtTime(freq * 1.02, now + idx * 0.05 + 0.1);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(now + idx * 0.05);
          osc.stop(now + idx * 0.05 + 0.25);
        });
        break;
      }

      case 'siren': {
        // High-energy sweeping emergency alert tone
        const duration = 0.8;
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sawtooth';
        osc2.type = 'sine';

        // Modulate osc frequency using osc2 (LFO)
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(150, now);
        
        osc2.frequency.setValueAtTime(8, now); // 8 sweeps per second

        osc.frequency.setValueAtTime(880, now);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

        osc2.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc2.start(now);
        osc.start(now);

        osc2.stop(now + duration);
        osc.stop(now + duration);
        break;
      }

      case 'spark': {
        // Ethereal crystal chime sound
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(1600, now + 0.3);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

        // Add high-frequency overlay for brightness
        const oscBright = ctx.createOscillator();
        const gainBright = ctx.createGain();
        
        oscBright.type = 'sine';
        oscBright.frequency.setValueAtTime(2400, now);
        
        gainBright.gain.setValueAtTime(0.15, now);
        gainBright.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        oscBright.connect(gainBright);
        gainBright.connect(ctx.destination);

        osc.start(now);
        oscBright.start(now);

        osc.stop(now + 0.45);
        oscBright.stop(now + 0.25);
        break;
      }

      default:
        break;
    }
  } catch (error) {
    console.error("Failed playing synthesized audio:", error);
  }
};
