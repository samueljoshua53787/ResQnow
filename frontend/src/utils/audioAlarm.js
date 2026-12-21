/**
 * ResQnow Emergency Siren Synthesizer using Web Audio API
 */
class EmergencyAudioSynth {
  constructor() {
    this.audioCtx = null;
    this.oscillator = null;
    this.gainNode = null;
    this.intervalId = null;
    this.isPlaying = false;
  }

  init() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
  }

  startAlarm() {
    this.init();
    if (!this.audioCtx || this.isPlaying) return;

    this.isPlaying = true;
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    this.oscillator = this.audioCtx.createOscillator();
    this.gainNode = this.audioCtx.createGain();

    this.oscillator.type = 'sawtooth';
    this.oscillator.frequency.setValueAtTime(800, this.audioCtx.currentTime);

    this.gainNode.gain.setValueAtTime(0.3, this.audioCtx.currentTime);

    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);

    this.oscillator.start();

    // High pitch siren warble effect (800Hz <-> 1400Hz)
    let high = true;
    this.intervalId = setInterval(() => {
      if (this.oscillator && this.audioCtx) {
        const targetFreq = high ? 1400 : 800;
        this.oscillator.frequency.exponentialRampToValueAtTime(targetFreq, this.audioCtx.currentTime + 0.25);
        high = !high;
      }
    }, 300);
  }

  stopAlarm() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.gainNode && this.audioCtx) {
      try {
        this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
      } catch (e) {}
    }

    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) {
        // Ignore if already stopped
      }
      this.oscillator = null;
    }

    this.isPlaying = false;
  }

  testAlarm(durationMs = 2500) {
    this.startAlarm();
    setTimeout(() => {
      this.stopAlarm();
    }, durationMs);
  }
}

export const alarmSynth = new EmergencyAudioSynth();
