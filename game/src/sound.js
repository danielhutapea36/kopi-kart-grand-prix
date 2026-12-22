// Kopi Kart — Grand Prix Warung: tiny synthesised sounds.
// One job: short WebAudio bleeps for the countdown, pickups, boosts and the
// finish — no audio files, so the game stays fully offline. Silent when the
// browser has no AudioContext or the player muted it.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function beep(frequency, seconds, type = 'sine', volume = 0.12, when = 0) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audio.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + when);
      oscillator.stop(audio.currentTime + when + seconds);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    /** Unlock audio on a user gesture (browsers require one). */
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    count(final) {
      beep(final ? 880 : 440, 0.16, 'square', 0.1);
    },
    go() {
      beep(660, 0.12, 'square', 0.12);
      beep(990, 0.3, 'square', 0.12, 0.1);
    },
    pickup() {
      beep(523, 0.1, 'sine', 0.12);
      beep(784, 0.16, 'sine', 0.12, 0.08);
    },
    boost() {
      beep(220, 0.35, 'sawtooth', 0.07);
    },
    spin() {
      beep(180, 0.3, 'sawtooth', 0.09);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, 'triangle', 0.12, i * 0.14));
    },
  };
}
