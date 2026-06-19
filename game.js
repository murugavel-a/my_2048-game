/* ============================================================
   2048 COSMIC EDITION — Game Logic
   ============================================================ */
(function () {
  'use strict';

  // ===================== CONSTANTS =====================
  const SIZE = 4;
  const WIN_VALUE = 2048;
    const SWIPE_THRESHOLD = 30;        // min px to register a swipe
  const ANIM_SLIDE = 140;            // ms for slide transition
  const ANIM_POST = 80;              // ms after slide for merge/pop
  const SWAP_EARN_EVERY = 15;        // earn a swap charge every N moves
  const SHUFFLE_EARN_SCORE = 2000;   // earn shuffle every N score gained

  const VECTORS = {
    0: { row: -1, col: 0 },  // up
    1: { row: 0, col: 1 },   // right
    2: { row: 1, col: 0 },   // down
    3: { row: 0, col: -1 },  // left
  };

  // ===================== HIGH SCORE MANAGER =====================
  class HighScoreManager {
    static KEY = 'game_high_score';

    static loadHighScore() {
      try {
        const val = localStorage.getItem(this.KEY);
        const parsed = parseInt(val, 10);
        return isNaN(parsed) ? 0 : parsed;
      } catch (e) {
        console.warn('Could not read high score from localStorage:', e);
        return 0;
      }
    }

    static saveHighScore(score) {
      try {
        localStorage.setItem(this.KEY, score);
      } catch (e) {
        console.warn('Could not save high score to localStorage:', e);
      }
    }

    static updateHighScore(currentScore) {
      const best = this.loadHighScore();
      if (currentScore > best) {
        this.saveHighScore(currentScore);
        return true;
      }
      return false;
    }

    static resetHighScore() {
      try {
        localStorage.removeItem(this.KEY);
      } catch (e) {
        console.warn('Could not reset high score in localStorage:', e);
      }
    }
  }

  // ===================== AUDIO MANAGER =====================
  class AudioManager {
    constructor() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = AudioContext ? new AudioContext() : null;
      console.log('[AudioManager] Initialized. AudioContext state:', this.ctx ? this.ctx.state : 'NULL');
      if (!this.ctx) return;
      
      const savedVol = localStorage.getItem('2048_music_volume');
      this.settings = {
        muted: localStorage.getItem('2048_muted') === 'true',
        musicMuted: localStorage.getItem('2048_music_muted') === 'true',
        musicVolume: savedVol !== null ? parseFloat(savedVol) : 0.25,
        sfxVolume: 1.0
      };

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.updateVolume();

      this.hasPlayedStartSound = false;
      this._contextResumed = false;

      // Ensure audio context starts (browsers require user interaction)
      // Music start is deferred to the newGame intro sequence.
      const resumeAudio = () => {
        if (this.ctx.state === 'suspended') {
          console.log('[AudioManager] Resuming suspended AudioContext on user gesture...');
          this.ctx.resume().then(() => {
            console.log('[AudioManager] AudioContext resumed successfully.');
            this._contextResumed = true;
            if (!this.settings.musicMuted && !this.musicSource) this.startMusic();
          });
        } else {
           console.log('[AudioManager] AudioContext already running:', this.ctx.state);
           this._contextResumed = true;
           if (!this.settings.musicMuted && !this.musicSource) this.startMusic();
        }
        document.removeEventListener('touchstart', resumeAudio);
        document.removeEventListener('click', resumeAudio);
        document.removeEventListener('keydown', resumeAudio);
      };
      document.addEventListener('touchstart', resumeAudio, { once: true });
      document.addEventListener('click', resumeAudio, { once: true });
      document.addEventListener('keydown', resumeAudio, { once: true });
    }

    updateVolume() {
      if (this.masterGain) this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.sfxVolume;
      if (this.musicGain) {
        this.musicGain.gain.value = this.settings.musicMuted ? 0 : this.settings.musicVolume;
      }
    }

    setMusicVolume(vol) {
      this.settings.musicVolume = vol;
      localStorage.setItem('2048_music_volume', vol);
      if (!this.settings.musicMuted && this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.1);
      }
    }

    toggleMute() {
      this.settings.muted = !this.settings.muted;
      localStorage.setItem('2048_muted', this.settings.muted);
      this.updateVolume();
      return this.settings.muted;
    }

    toggleMusicMute() {
      this.settings.musicMuted = !this.settings.musicMuted;
      localStorage.setItem('2048_music_muted', this.settings.musicMuted);
      this.updateVolume();
      if (this.settings.musicMuted) {
        this.stopMusic();
      } else {
        if (this.ctx && this.ctx.state === 'running') {
          this.startMusic();
        }
      }
      return this.settings.musicMuted;
    }

    initMusic() {
      if (!this.ctx || this.musicBuffer) return;
      const duration = 16;
      const sr = this.ctx.sampleRate;
      this.musicBuffer = this.ctx.createBuffer(2, sr * duration, sr);
      const L = this.musicBuffer.getChannelData(0);
      const R = this.musicBuffer.getChannelData(1);

      const playMarimba = (time, freq, amp, dur) => {
        const start = Math.floor(time * sr);
        const end = Math.min(start + Math.floor(dur * sr), sr * duration);
        for (let i = start; i < end; i++) {
          const t = (i - start) / sr;
          const env = Math.exp(-t * 8); 
          const mod = Math.sin(2 * Math.PI * (freq * 3.4) * t) * Math.exp(-t * 20) * 1.5;
          const sample = Math.sin(2 * Math.PI * freq * t + mod) * env * amp;
          L[i] += sample * 0.6;
          R[i] += sample * 0.4;
        }
      };

      const playPluck = (time, freq, amp, dur) => {
        const start = Math.floor(time * sr);
        const end = Math.min(start + Math.floor(dur * sr), sr * duration);
        for (let i = start; i < end; i++) {
          const t = (i - start) / sr;
          const env = Math.exp(-t * 4);
          const sample = (
            Math.sin(2 * Math.PI * freq * t) +
            (1/9) * Math.sin(2 * Math.PI * freq * 3 * t) +
            (1/25) * Math.sin(2 * Math.PI * freq * 5 * t)
          ) * env * amp;
          L[i] += sample * 0.4;
          R[i] += sample * 0.6;
        }
      };
      
      const playPad = (time, freq, amp, dur) => {
        const start = Math.floor(time * sr);
        const end = Math.min(start + Math.floor(dur * sr), sr * duration);
        for (let i = start; i < end; i++) {
          const t = (i - start) / sr;
          let env = 1;
          if (t < 0.5) env = t / 0.5;
          if (t > dur - 0.5) env = (dur - t) / 0.5;
          if (env < 0) env = 0;
          const sample = Math.sin(2 * Math.PI * freq * t) * env * amp;
          L[i] += sample * 0.5;
          R[i] += sample * 0.5;
        }
      };

      const chords = [
        [261.63, 329.63, 392.00, 523.25], // C
        [174.61, 261.63, 349.23, 440.00], // F
        [220.00, 261.63, 329.63, 440.00], // Am
        [196.00, 246.94, 293.66, 392.00], // G
      ];

      for (let bar = 0; bar < 4; bar++) {
        const c = chords[bar];
        const barTime = bar * 4;
        
        playPad(barTime, c[0]/2, 0.08, 4.0);
        
        for (let beat = 0; beat < 8; beat++) {
          const beatTime = barTime + beat * 0.5;
          
          if (beat % 2 === 1) {
            playPluck(beatTime, c[1], 0.04, 1.0);
            playPluck(beatTime, c[2], 0.04, 1.0);
          }

          const note = c[beat % 4];
          playMarimba(beatTime, note, 0.15, 0.8);
          
          if (beat === 3 || beat === 7) {
            playMarimba(beatTime + 0.25, c[(beat+1)%4] * 2, 0.08, 0.5);
          }
        }
      }
    }

    startMusic() {
      if (!this.ctx || this.settings.musicMuted) return;
      if (!this._contextResumed) return;
      if (this.musicSource) return;
      if (!this.musicBuffer) this.initMusic();
      
      this.musicSource = this.ctx.createBufferSource();
      this.musicSource.buffer = this.musicBuffer;
      this.musicSource.loop = true;
      this.musicSource.connect(this.musicGain);
      this.musicSource.start();
    }
    
    stopMusic() {
      if (this.musicSource) {
        this.musicSource.stop();
        this.musicSource.disconnect();
        this.musicSource = null;
      }
    }

    duckMusic(duckPercent = 0.1, duration = 0.5) {
      if (!this.ctx || !this.musicGain || this.settings.musicMuted) return;
      const t = this.ctx.currentTime;
      const baseVol = this.settings.musicVolume;
      const duckedVol = Math.max(0, baseVol - duckPercent);
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.setTargetAtTime(duckedVol, t, 0.05);
      this.musicGain.gain.setTargetAtTime(baseVol, t + duration, 0.2);
    }

    pauseMusic(duration = 0.3) {
      if (!this.ctx || !this.musicGain || this.settings.musicMuted) return;
      const t = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.linearRampToValueAtTime(0, t + duration);
    }

    resumeMusic(duration = 0.3) {
      if (!this.ctx || !this.musicGain || this.settings.musicMuted) return;
      const t = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.linearRampToValueAtTime(this.settings.musicVolume, t + duration);
    }

    play(soundName, options = {}) {
      console.log(`[AudioManager] play requested: ${soundName}`);
      if (!this.ctx) { console.warn('[AudioManager] Cannot play, no AudioContext'); return; }
      if (this.settings.muted) { console.log('[AudioManager] Muted, skipping'); return; }
      if (this.ctx.state === 'suspended') {
        console.log('[AudioManager] Context suspended during play, attempting resume...');
        this.ctx.resume();
      }
      
      console.log(`[AudioManager] Synthesizing: ${soundName}`);
      const t = this.ctx.currentTime;

      let volScale = 1.0;
      if (['click', 'undo', 'swap', 'shuffle'].includes(soundName)) volScale = 0.35;
      if (soundName === 'spawn') volScale = 0.45;
      if (soundName === 'merge') volScale = 0.60;
      if (['combo', 'bomb', 'double'].includes(soundName)) volScale = 0.80;
      if (['milestone', 'gameStart', 'highScore', 'ready', 'go', 'confirmation', 'bong'].includes(soundName)) volScale = 1.0;

      const outG = this.ctx.createGain();
      outG.gain.value = volScale;
      outG.connect(this.masterGain);

      const g = this.ctx.createGain();
      g.connect(outG);

      // Procedural Synthesizers
      switch (soundName) {
        case 'click': {
          const osc = this.ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(400, t);
          osc.frequency.exponentialRampToValueAtTime(100, t + 0.05);
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.05);
          break;
        }
        case 'move': {
          const bufferSize = Math.floor(this.ctx.sampleRate * 0.1);
          const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const noise = this.ctx.createBufferSource();
          noise.buffer = buffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(600, t);
          filter.Q.value = 1;
          noise.connect(filter);
          filter.connect(g);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.1, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
          noise.start(t);
          noise.stop(t + 0.1);
          break;
        }
        case 'spawn': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(600, t);
          osc.frequency.exponentialRampToValueAtTime(200, t + 0.1);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.2, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.1);
          break;
        }
        case 'merge': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          const freq = options.val ? Math.min(800 + Math.log2(options.val) * 100, 2000) : 1000;
          osc.frequency.setValueAtTime(freq / 2, t);
          osc.frequency.linearRampToValueAtTime(freq, t + 0.05);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.3, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.15);
          break;
        }
        case 'bomb': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(100, t);
          osc.frequency.exponentialRampToValueAtTime(10, t + 0.3);
          const oscG = this.ctx.createGain();
          oscG.gain.setValueAtTime(0.5, t);
          oscG.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
          osc.connect(oscG);
          oscG.connect(g);
          osc.start(t);
          osc.stop(t + 0.3);

          const bufferSize = Math.floor(this.ctx.sampleRate * 0.4);
          const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const noise = this.ctx.createBufferSource();
          noise.buffer = buffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(800, t);
          filter.frequency.exponentialRampToValueAtTime(100, t + 0.4);
          noise.connect(filter);
          filter.connect(g);
          g.gain.setValueAtTime(0.8, t);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
          noise.start(t);
          noise.stop(t + 0.4);
          break;
        }
        case 'double': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, t);
          osc.frequency.exponentialRampToValueAtTime(1200, t + 0.3);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.3, t + 0.05);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.3);
          break;
        }
        case 'swap': {
          const bufferSize = Math.floor(this.ctx.sampleRate * 0.2);
          const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const noise = this.ctx.createBufferSource();
          noise.buffer = buffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(100, t);
          filter.frequency.exponentialRampToValueAtTime(1200, t + 0.2);
          noise.connect(filter);
          filter.connect(g);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.15, t + 0.1);
          g.gain.linearRampToValueAtTime(0, t + 0.2);
          noise.start(t);
          noise.stop(t + 0.2);
          break;
        }
        case 'shuffle': {
          const bufferSize = Math.floor(this.ctx.sampleRate * 0.3);
          const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const noise = this.ctx.createBufferSource();
          noise.buffer = buffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.value = 1000;
          noise.connect(filter);
          filter.connect(g);
          g.gain.setValueAtTime(0, t);
          
          for (let i = 0; i < 4; i++) {
            const time = t + i * 0.07;
            g.gain.setValueAtTime(0, time);
            g.gain.linearRampToValueAtTime(0.15, time + 0.01);
            g.gain.exponentialRampToValueAtTime(0.01, time + 0.06);
          }
          noise.start(t);
          noise.stop(t + 0.3);
          break;
        }
        case 'undo': {
          const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
          const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const noise = this.ctx.createBufferSource();
          noise.buffer = buffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1500, t);
          filter.frequency.exponentialRampToValueAtTime(200, t + 0.25);
          noise.connect(filter);
          filter.connect(g);
          g.gain.setValueAtTime(0.01, t);
          g.gain.exponentialRampToValueAtTime(0.15, t + 0.2);
          g.gain.linearRampToValueAtTime(0, t + 0.25);
          noise.start(t);
          noise.stop(t + 0.25);
          break;
        }
        case 'highScore': {
          const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
          notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const noteG = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            osc.connect(noteG);
            noteG.connect(g);
            const time = t + i * 0.1;
            noteG.gain.setValueAtTime(0, time);
            noteG.gain.linearRampToValueAtTime(0.2, time + 0.02);
            noteG.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
            osc.start(time);
            osc.stop(time + 0.2);
          });
          break;
        }
        case 'gameStart': {
          const notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // C4, D4, E4, G4, A4, C5
          notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const noteG = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(noteG);
            noteG.connect(g);
            const time = t + i * 0.08;
            noteG.gain.setValueAtTime(0, time);
            noteG.gain.linearRampToValueAtTime(0.15, time + 0.02);
            noteG.gain.exponentialRampToValueAtTime(0.01, time + 0.4);
            osc.start(time);
            osc.stop(time + 0.4);
          });
          break;
        }
        case 'milestone': {
          const notes = [440, 554.37, 659.25]; // A4, C#5, E5
          notes.forEach(freq => {
            const osc = this.ctx.createOscillator();
            const noteG = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(noteG);
            noteG.connect(g);
            noteG.gain.setValueAtTime(0, t);
            noteG.gain.linearRampToValueAtTime(0.15, t + 0.05);
            noteG.gain.exponentialRampToValueAtTime(0.01, t + 0.8);
            osc.start(t);
            osc.stop(t + 0.8);
          });
          break;
        }
        case 'gameOver': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(300, t);
          osc.frequency.exponentialRampToValueAtTime(50, t + 0.8);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.2, t + 0.1);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.8);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.8);
          break;
        }
        case 'combo': {
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          const multiplier = options.val || 2;
          const baseFreq = 400 + (multiplier * 100);
          osc.frequency.setValueAtTime(baseFreq, t);
          osc.frequency.linearRampToValueAtTime(baseFreq * 1.5, t + 0.15);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.3, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
          osc.connect(g);
          osc.start(t);
          osc.stop(t + 0.15);
          break;
        }
        case 'ready': {
          // Soft rising anticipatory tone — two sine layers sweeping upward
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const g1 = this.ctx.createGain();
          const g2 = this.ctx.createGain();
          osc1.type = 'sine';
          osc2.type = 'triangle';
          // Rising pitch sweep: C4→E4 (soft, anticipatory)
          osc1.frequency.setValueAtTime(261.63, t);
          osc1.frequency.linearRampToValueAtTime(329.63, t + 0.35);
          osc2.frequency.setValueAtTime(392.00, t);
          osc2.frequency.linearRampToValueAtTime(440.00, t + 0.35);
          // Gentle fade in/out envelope
          g1.gain.setValueAtTime(0, t);
          g1.gain.linearRampToValueAtTime(0.18, t + 0.08);
          g1.gain.setValueAtTime(0.18, t + 0.2);
          g1.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
          g2.gain.setValueAtTime(0, t);
          g2.gain.linearRampToValueAtTime(0.1, t + 0.1);
          g2.gain.setValueAtTime(0.1, t + 0.2);
          g2.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
          osc1.connect(g1); g1.connect(g);
          osc2.connect(g2); g2.connect(g);
          osc1.start(t); osc1.stop(t + 0.4);
          osc2.start(t); osc2.stop(t + 0.4);
          break;
        }
        case 'go': {
          // Punchy, energetic upward whoosh + chime — "start now!" feel
          // Layer 1: fast ascending sine sweep
          const oscSweep = this.ctx.createOscillator();
          oscSweep.type = 'sine';
          oscSweep.frequency.setValueAtTime(400, t);
          oscSweep.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
          const gSweep = this.ctx.createGain();
          gSweep.gain.setValueAtTime(0, t);
          gSweep.gain.linearRampToValueAtTime(0.25, t + 0.02);
          gSweep.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
          oscSweep.connect(gSweep); gSweep.connect(g);
          oscSweep.start(t); oscSweep.stop(t + 0.15);
          // Layer 2: bright chime arpeggio (C5, E5, G5)
          const chimeNotes = [523.25, 659.25, 783.99];
          chimeNotes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const noteG = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            osc.connect(noteG); noteG.connect(g);
            const nt = t + 0.04 + i * 0.05;
            noteG.gain.setValueAtTime(0, nt);
            noteG.gain.linearRampToValueAtTime(0.22, nt + 0.015);
            noteG.gain.exponentialRampToValueAtTime(0.01, nt + 0.25);
            osc.start(nt); osc.stop(nt + 0.25);
          });
          // Layer 3: short noise burst for "whoosh" texture
          const whooshLen = Math.floor(this.ctx.sampleRate * 0.1);
          const whooshBuf = this.ctx.createBuffer(1, whooshLen, this.ctx.sampleRate);
          const whooshData = whooshBuf.getChannelData(0);
          for (let i = 0; i < whooshLen; i++) whooshData[i] = Math.random() * 2 - 1;
          const whooshSrc = this.ctx.createBufferSource();
          whooshSrc.buffer = whooshBuf;
          const whooshFilter = this.ctx.createBiquadFilter();
          whooshFilter.type = 'bandpass';
          whooshFilter.frequency.setValueAtTime(2000, t);
          whooshFilter.frequency.exponentialRampToValueAtTime(6000, t + 0.08);
          whooshFilter.Q.value = 0.8;
          const gWhoosh = this.ctx.createGain();
          gWhoosh.gain.setValueAtTime(0, t);
          gWhoosh.gain.linearRampToValueAtTime(0.12, t + 0.02);
          gWhoosh.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
          whooshSrc.connect(whooshFilter); whooshFilter.connect(gWhoosh); gWhoosh.connect(g);
          whooshSrc.start(t); whooshSrc.stop(t + 0.1);
          break;
        }
        case 'confirmation': {
          const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 (bright chord)
          notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const noteG = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(noteG);
            noteG.connect(g);
            const time = t + i * 0.08;
            noteG.gain.setValueAtTime(0, time);
            noteG.gain.linearRampToValueAtTime(0.2, time + 0.02);
            noteG.gain.exponentialRampToValueAtTime(0.01, time + 0.4);
            osc.start(time);
            osc.stop(time + 0.4);
          });
          break;
        }
        case 'bong': {
          // Deep resonant bell/bong
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const g1 = this.ctx.createGain();
          const g2 = this.ctx.createGain();
          osc1.type = 'sine';
          osc2.type = 'triangle';
          osc1.frequency.setValueAtTime(150, t);
          osc2.frequency.setValueAtTime(300, t);
          
          g1.gain.setValueAtTime(0, t);
          g1.gain.linearRampToValueAtTime(0.5, t + 0.05);
          g1.gain.exponentialRampToValueAtTime(0.01, t + 2.0);
          
          g2.gain.setValueAtTime(0, t);
          g2.gain.linearRampToValueAtTime(0.2, t + 0.05);
          g2.gain.exponentialRampToValueAtTime(0.01, t + 1.0);
          
          osc1.connect(g1); g1.connect(g);
          osc2.connect(g2); g2.connect(g);
          osc1.start(t); osc1.stop(t + 2.0);
          osc2.start(t); osc2.stop(t + 1.0);
          break;
        }
      }
    }
  }

  // ===================== GAME CLASS =====================
  class Game {
    constructor() {
      this.tileId = 0;
      this.grid = [];           // 4x4: null | {id, value, isWildcard}
      this.tileEls = {};        // id → DOM element
      this.score = 0;
      this.bestScore = HighScoreManager.loadHighScore();
      this.moveCount = 0;
      this.prevState = null;
      this.undoUsed = false;
      this.swapCharges = 1;
      this.shuffleCharges = 1;
      this.lastShuffleThreshold = 0;
      this.hasWon = false;
      this.keepPlaying = false;
      this.gameOver = false;
      this.animating = false;
      this.swapMode = false;
      this.swapFirst = null;    // {row,col}
      this.swapHintEl = null;
      this.highestTile = this.prevState ? this.prevState.highestTile : 0;
      this.milestones = new Set();

      this.audio = new AudioManager();
      this.cacheDOM();
      this.bind();
      this.spawnAmbientParticles();
      this.newGame();
    }

    // ===================== DOM CACHE =====================
    cacheDOM() {
      this.boardEl = document.getElementById('board');
      this.tileBox = document.getElementById('tile-container');
      this.popupBox = document.getElementById('popup-container');
      this.particlesContainer = document.getElementById('particles-container');
      this.ambientBg = document.getElementById('ambient-bg');
      this.scoreEl = document.getElementById('current-score');
      this.bestEl = document.getElementById('best-score');
      this.moveEl = document.getElementById('move-counter');
      this.comboEl = document.getElementById('combo-display');
      this.winOv = document.getElementById('win-overlay');
      this.overOv = document.getElementById('gameover-overlay');
      this.finalEl = document.getElementById('final-score');
      this.undoBtn = document.getElementById('btn-undo');
      this.swapBtn = document.getElementById('btn-swap');
      this.shuffBtn = document.getElementById('btn-shuffle');
      this.bombBtn = document.getElementById('btn-bomb-pu');
      this.doubleBtn = document.getElementById('btn-double-pu');
      this.swapBadge = document.getElementById('swap-badge');
      this.shuffBadge = document.getElementById('shuffle-charges');
      this.bombBadge = document.getElementById('bomb-badge');
      this.doubleBadge = document.getElementById('double-badge');
      this.scoreBox = document.getElementById('score-box');
      this.settingsBtn = document.getElementById('btn-settings');
      this.settingsOv = document.getElementById('settings-overlay');
      this.btnSettingsSound = document.getElementById('btn-settings-sound');
      this.btnSettingsMusic = document.getElementById('btn-settings-music');
      this.btnHeaderSound = document.getElementById('btn-toggle-sound');
      this.btnHeaderMusic = document.getElementById('btn-toggle-music');
      this.musicSlider = document.getElementById('music-volume-slider');
      this.btnResume = document.getElementById('btn-resume');
    }

    // ===================== EVENT BINDING =====================
    bind() {
      // Touch on board
      this.touchSX = 0; this.touchSY = 0; this.touchTime = 0;

      const board = this.boardEl;
      board.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
      board.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
      board.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });

      // Mouse fallback for desktop swipe (click-drag)
      this.mouseDown = false;
      board.addEventListener('mousedown', (e) => this.onMouseDown(e));
      window.addEventListener('mousemove', (e) => this.onMouseMove(e));
      window.addEventListener('mouseup', (e) => this.onMouseUp(e));

      // Keyboard
      document.addEventListener('keydown', (e) => this.onKeyDown(e));

      // Audio & Button Press Wrap
      const addClickWithAudio = (el, action, sound = 'click') => {
        if (!el) return;
        el.addEventListener('click', (e) => {
          this.audio.play(sound);
          el.classList.remove('btn-press');
          void el.offsetWidth; // reflow
          el.classList.add('btn-press');
          action(e);
        });
      };

      // Buttons
      addClickWithAudio(document.getElementById('btn-restart'), () => this.newGame());
      addClickWithAudio(document.getElementById('btn-new-game-win'), () => this.newGame());
      addClickWithAudio(document.getElementById('btn-new-game-over'), () => this.newGame());
      addClickWithAudio(document.getElementById('btn-keep-playing'), () => this.continuePlay());
      addClickWithAudio(this.undoBtn, () => this.undo(), 'click');
      addClickWithAudio(this.swapBtn, () => this.toggleSwap(), 'click');
      addClickWithAudio(this.shuffBtn, () => this.shuffle(), 'click');
      addClickWithAudio(this.bombBtn, () => this.toggleBombMode(), 'click');
      addClickWithAudio(this.doubleBtn, () => this.toggleDoubleMode(), 'click');
      
      // Settings
      addClickWithAudio(this.settingsBtn, () => this.showSettings(), 'click');
      addClickWithAudio(this.btnResume, () => this.hideSettings(), 'click');

      // Sound Toggles
      const handleSoundToggle = () => {
        this.audio.toggleMute();
        this.updateSoundToggleUI();
        this.audio.play('click');
      };
      
      this.updateSoundToggleUI();
      if (this.btnSettingsSound) this.btnSettingsSound.addEventListener('click', handleSoundToggle);
      if (this.btnHeaderSound) addClickWithAudio(this.btnHeaderSound, handleSoundToggle, 'none');

      // Music Toggles
      const handleMusicToggle = () => {
        this.audio.toggleMusicMute();
        this.updateMusicToggleUI();
        this.audio.play('click');
      };

      this.updateMusicToggleUI();
      if (this.btnSettingsMusic) this.btnSettingsMusic.addEventListener('click', handleMusicToggle);
      if (this.btnHeaderMusic) addClickWithAudio(this.btnHeaderMusic, handleMusicToggle, 'none');

      // Music Slider
      if (this.musicSlider) {
        this.musicSlider.value = this.audio.settings.musicVolume;
        this.musicSlider.addEventListener('input', (e) => {
          this.audio.setMusicVolume(parseFloat(e.target.value));
        });
      }

      // Prevent pull-to-refresh / overscroll
      document.addEventListener('touchmove', (e) => {
        if (e.target.closest('#board') || e.target.closest('#controls')) {
          e.preventDefault();
        }
      }, { passive: false });
    }

    updateSoundToggleUI() {
      const muted = this.audio.settings.muted;
      if (this.btnSettingsSound) {
        this.btnSettingsSound.textContent = muted ? 'OFF' : 'ON';
        this.btnSettingsSound.classList.toggle('off', muted);
      }
      if (this.btnHeaderSound) {
        this.btnHeaderSound.classList.toggle('muted', muted);
        this.btnHeaderSound.style.opacity = muted ? '0.5' : '1';
      }
    }

    updateMusicToggleUI() {
      const muted = this.audio.settings.musicMuted;
      if (this.btnSettingsMusic) {
        this.btnSettingsMusic.textContent = muted ? 'OFF' : 'ON';
        this.btnSettingsMusic.classList.toggle('off', muted);
      }
      if (this.btnHeaderMusic) {
        this.btnHeaderMusic.classList.toggle('muted', muted);
        this.btnHeaderMusic.style.opacity = muted ? '0.5' : '1';
      }
    }

    showSettings() {
      if (this.isStarting || this.gameOver) return;
      this.settingsOv.classList.remove('hidden');
      this.paused = true;
      this.audio.pauseMusic(0.3);
    }

    hideSettings() {
      this.settingsOv.classList.add('hidden');
      this.paused = false;
      this.audio.resumeMusic(0.3);
    }

    // ===================== NEW GAME =====================
    async newGame() {
      if (this.isStarting) return;
      this.isStarting = true;
      console.log('GAME START — initializing new game');

      this.grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      this.tileId = 0;
      this.score = 0;
      this.moveCount = 0;
      this.prevState = null;
      this.undoUsed = false;
      this.swapCharges = 1;
      this.shuffleCharges = 1;
      this.bombCharges = 1;
      this.doubleCharges = 1;
      this.lastShuffleThreshold = 0;
      this.hasWon = false;
      this.keepPlaying = false;
      this.gameOver = false;
      this.animating = false;
      this.highestTile = 0;
      this.milestones = new Set();
      this.highScoreBeatenThisGame = false;
      this.cancelSwap();
      this.cancelBomb();
      this.cancelDouble();
      this.startBestScore = this.bestScore;

      this.tileBox.innerHTML = '';
      this.popupBox.innerHTML = '';
      this.tileEls = {};

      this.updateUI();
      this.hideOverlays();

      // ── Start Sequence ──
      // Order: READY sound+text → tile spawns with pop sounds → GO sound+text → music starts → gameplay unlocked

      // 1. "READY?" — anticipatory rising tone + text
      this.showStartText("READY?", "ready");
      this.audio.play('ready');
      await this.sleep(800);

      // 2. First tile spawn with pop sound
      const t1 = this.spawn();
      if (t1) {
        this.createTileEl(t1, t1.row, t1.col, false, false, true);
        this.audio.play('spawn');
      }
      await this.sleep(250);

      // 3. Second tile spawn with pop sound
      const t2 = this.spawn();
      if (t2) {
        this.createTileEl(t2, t2.row, t2.col, false, false, true);
        this.audio.play('spawn');
      }
      await this.sleep(500);

      // 4. "GO!" — punchy whoosh/chime + text
      this.showStartText("GO!", "go");
      this.audio.play('go');
      await this.sleep(300);

      // Verify startup board state
      let startTileCount = 0;
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (this.grid[r][c]) startTileCount++;
      console.log('BOARD STATE after startup:', JSON.stringify(this.grid.map(row => row.map(t => t ? {id: t.id, value: t.value, type: t.type} : null))));
      console.log('ACTIVE TILES at game start:', startTileCount);
      if (startTileCount < 2) {
        console.error('[STARTUP ERROR] Expected at least 2 tiles, got', startTileCount, '— spawning rescue tiles');
        while (startTileCount < 2) {
          const rescue = this.spawn();
          if (rescue) {
            this.createTileEl(rescue, rescue.row, rescue.col, true, false);
            startTileCount++;
          } else break;
        }
      }

      // 5. Background music starts after the intro completes
      this.audio.startMusic();
      this.isStarting = false;
      setTimeout(() => this.validateBoard('STARTUP'), 50);
      console.log('GAME START — complete, gameplay unlocked');
    }

    sleep(ms) {
      return new Promise(res => setTimeout(res, ms));
    }

    showStartText(text, type) {
      const el = document.createElement('div');
      el.className = `start-text animate-${type}`;
      el.textContent = text;
      
      const overlay = document.getElementById('start-sequence-overlay');
      if(overlay) {
        overlay.innerHTML = '';
        overlay.appendChild(el);
      }
      el.addEventListener('animationend', () => el.remove());
    }

    showMilestone(value) {
      const el = document.createElement('div');
      el.className = 'milestone-popup';
      el.textContent = `${value}!`;
      document.getElementById('popup-container').appendChild(el);
      
      const boardRect = this.boardEl.getBoundingClientRect();
      const cx = boardRect.width / 2;
      const cy = boardRect.height / 2;
      this.spawnConfetti(cx, cy, 100);
      this.vibrate([100, 50, 100]);
      
      setTimeout(() => el.remove(), 3000);
    }

    showNewHighScore() {
      const overlay = document.getElementById('highscore-overlay');
      if (overlay) {
        overlay.innerHTML = '';
        const newEl = document.createElement('div');
        newEl.className = 'highscore-text';
        newEl.innerHTML = 'NEW<br>HIGH SCORE!';
        overlay.appendChild(newEl);
        setTimeout(() => newEl.remove(), 2500);
      }
      
      const boardRect = this.boardEl.getBoundingClientRect();
      const cx = boardRect.width / 2;
      const cy = boardRect.height / 2;
      this.spawnConfetti(cx, cy, 100);
      
      this.scoreBox.classList.remove('flash');
      void this.scoreBox.offsetWidth;
      this.scoreBox.classList.add('flash');
      
      this.audio.play('confirmation');
      setTimeout(() => this.audio.play('bong'), 500);
    }

    // ===================== INPUT HANDLING =====================
    inBounds(r, c) {
      return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
    }

    emptyCells() {
      const cells = [];
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (!this.grid[r][c]) cells.push({ row: r, col: c });
      return cells;
    }

    cloneGrid() {
      return this.grid.map(row => row.map(t => t ? { ...t } : null));
    }

    // ===================== SPAWN TILE =====================

    emptyCells() {
      const empty = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!this.grid[r][c]) empty.push({ row: r, col: c });
        }
      }
      return empty;
    }

    spawn() {
      console.log('SPAWN CALLED');
      const cells = this.emptyCells();
      if (cells.length === 0) return null;

      const cell = cells[Math.floor(Math.random() * cells.length)];
      let value = 2;
      let type = 'number';
      let bombTimer = 0;
      let frozenTimer = 0;

      const r = Math.random();
      if (r < 0.03) {
        type = 'bomb';
        bombTimer = 5;
      } else if (r < 0.08) {
        type = 'multiplier';
      } else if (r < 0.13) {
        type = 'frozen';
        value = Math.random() < 0.9 ? 2 : 4;
        frozenTimer = 1 + Math.floor(Math.random() * 4); // 1–4 turns
      } else {
        value = Math.random() < 0.9 ? 2 : 4;
      }

      const tile = { id: ++this.tileId, value: Number(value), type, bombTimer, frozenTimer, hasMergedThisTurn: false, consumed: false };
      this.grid[cell.row][cell.col] = tile;
      return { ...tile, row: cell.row, col: cell.col };
    }

    getMergeDecision(a, b) {
      if (!a || !b) {
        return { canMerge: false, reason: 'missing source or target tile' };
      }

if (a.type === 'multiplier' && b.type === 'number') return { canMerge: true, reason: 'source is multiplier' };
      if (b.type === 'multiplier' && a.type === 'number') return { canMerge: true, reason: 'target is multiplier' };

      if (a.type === 'number' && b.type === 'number' && a.value === b.value) {
        return { canMerge: true, reason: 'same numbered value' };
      }

      return {
        canMerge: false,
        reason: `types/values do not match: ${a.type}:${a.value} vs ${b.type}:${b.value}`
      };
    }

    canMerge(a, b) {
      return this.getMergeDecision(a, b).canMerge;
    }

    mergeValue(a, b) {
      if (a.type === 'multiplier') {
        const numbered = this.getNumberedMergeTile(a, b);
        if (!numbered) { console.error('[mergeValue] No numbered tile for multiplier merge'); return 4; }
        return Number(numbered.value) * 2;
      }
      if (b.type === 'multiplier') {
        const numbered = this.getNumberedMergeTile(a, b);
        if (!numbered) { console.error('[mergeValue] No numbered tile for multiplier merge'); return 4; }
        return Number(numbered.value) * 2;
      }
      return Number(a.value) * 2;
    }

    getNumberedMergeTile(a, b) {
      if (a && a.type === 'number') return a;
      if (b && b.type === 'number') return b;
      return null;
    }

    createMergedTile(a, b) {
      const resultValue = this.mergeValue(a, b);


      const newId = ++this.tileId;
      const tile = {
        id: newId,
        value: Number(resultValue),
        type: 'number',
        bombTimer: 0,
        frozenTimer: 0,
        hasMergedThisTurn: true,
        consumed: false
      };

      return {
        tile,
        newId,
        newVal: resultValue,
        score: resultValue,
      };
    }

    getMoveLines(dir) {
      const lines = [];
      if (dir === 0) {
        for (let c = 0; c < SIZE; c++) lines.push([0, 1, 2, 3].map(r => ({ r, c })));
      } else if (dir === 1) {
        for (let r = 0; r < SIZE; r++) lines.push([3, 2, 1, 0].map(c => ({ r, c })));
      } else if (dir === 2) {
        for (let c = 0; c < SIZE; c++) lines.push([3, 2, 1, 0].map(r => ({ r, c })));
      } else if (dir === 3) {
        for (let r = 0; r < SIZE; r++) lines.push([0, 1, 2, 3].map(c => ({ r, c })));
      }
      return lines;
    }

    isFrozenBlocker(tile) {
      return tile && tile.type === 'frozen' && tile.frozenTimer > 0;
    }

    processMoveSegment(segment, oldGrid, newGrid, movements, merges) {
      const tiles = [];
      for (const pos of segment) {
        const tile = oldGrid[pos.r][pos.c];
        if (tile) tiles.push({ tile, fromR: pos.r, fromC: pos.c });
      }

      let writeIndex = 0;
      let scoreGain = 0;

      for (let i = 0; i < tiles.length; i++) {
        const current = tiles[i];
        const next = tiles[i + 1];
        const dest = segment[writeIndex];
        const decision = next
          ? this.getMergeDecision(current.tile, next.tile)
          : { canMerge: false, reason: 'no target tile after compression' };

        if (next && decision.canMerge) {
          current.tile.consumed = true;
          next.tile.consumed = true;

          const mergeResult = this.createMergedTile(current.tile, next.tile);
          const moving = next;
          const stationary = current;

          movements.push({ id: moving.tile.id, toR: dest.r, toC: dest.c });
          if (stationary.fromR !== dest.r || stationary.fromC !== dest.c) {
            movements.push({ id: stationary.tile.id, toR: dest.r, toC: dest.c });
          }

          merges.push({
            movId: moving.tile.id,
            statId: stationary.tile.id,
            toR: dest.r,
            toC: dest.c,
            newVal: mergeResult.newVal,
            newId: mergeResult.newId,
            resultCreated: !!mergeResult.tile,
          });

          if (mergeResult.tile) {
            newGrid[dest.r][dest.c] = mergeResult.tile;
            scoreGain += mergeResult.score;
          }

          i++;
        } else {
          newGrid[dest.r][dest.c] = current.tile;
          current.tile.hasMergedThisTurn = false;
          current.tile.consumed = false;
          if (current.fromR !== dest.r || current.fromC !== dest.c) {
            movements.push({ id: current.tile.id, toR: dest.r, toC: dest.c });
          }
        }

        writeIndex++;
      }

      return scoreGain;
    }

    buildMovedGrid(dir, movements, merges) {
      const oldGrid = this.grid;
      const newGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      let scoreGain = 0;

      for (const line of this.getMoveLines(dir)) {
        let segment = [];

        const flushSegment = () => {
          if (segment.length) {
            scoreGain += this.processMoveSegment(segment, oldGrid, newGrid, movements, merges);
            segment = [];
          }
        };

        for (const pos of line) {
          const tile = oldGrid[pos.r][pos.c];
          if (this.isFrozenBlocker(tile)) {
            flushSegment();
            tile.hasMergedThisTurn = false;
            tile.consumed = false;
            newGrid[pos.r][pos.c] = tile;
          } else {
            segment.push(pos);
          }
        }

        flushSegment();
      }

      const moved = JSON.stringify(oldGrid.map(row => row.map(t => t ? t.id : null))) !==
        JSON.stringify(newGrid.map(row => row.map(t => t ? t.id : null)));

      return { newGrid, scoreGain, moved: moved || merges.length > 0 };
    }

    debugBoardState(label) {
      const board = this.grid.map(row => row.map(tile => {
        if (!tile) return null;
        return { id: tile.id, type: tile.type, value: tile.value };
      }));
      console.log(`[Move Debug] ${label}`, board);
    }

    move(dir) {
      if (this.animating || this.gameOver) return false;
      if (this.swapMode) { this.cancelSwap(); return false; }

      this.debugBoardState(`before swipe dir=${dir}`);

      // Clear merge flags at start of move
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (this.grid[r][c]) {
            this.grid[r][c].hasMergedThisTurn = false;
            this.grid[r][c].consumed = false;
          }
        }
      }

      // Save state for undo before modifying the grid
      const savedGrid = this.cloneGrid();
      const savedScore = this.score;
      const savedMoves = this.moveCount;
      const savedSwap = this.swapCharges;
      const savedShuf = this.shuffleCharges;
      const savedBomb = this.bombCharges;
      const savedDouble = this.doubleCharges;
      const savedThreshold = this.lastShuffleThreshold;
      const savedHighestTile = this.highestTile;
      const savedMilestones = new Set(this.milestones);

      const movements = [];   // {id, toR, toC}
      const merges = [];      // {movId, statId, toR, toC, newVal, newId}
      const moveResult = this.buildMovedGrid(dir, movements, merges);
      let scoreGain = moveResult.scoreGain;
      const hasMoved = moveResult.moved;

      if (!hasMoved) return false;
      this.grid = moveResult.newGrid;

      // Update timers for special tiles
      const explosions = [];
      const unfreezes = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (t) {
            if (t.type === 'frozen' && t.frozenTimer > 0) {
              t.frozenTimer--;
              if (t.frozenTimer === 0) {
                t.type = 'number';
                unfreezes.push(t);
              }
            }
            if (t.type === 'bomb' && t.bombTimer > 0) {
              t.bombTimer--;
              if (t.bombTimer === 0) {
                explosions.push({ r, c });
              }
            }
          }
        }
      }

      // Combo System
      let comboMultiplier = 1;
      if (merges.length >= 2) {
        comboMultiplier = 1 + (merges.length - 1) * 0.1;
      }
      scoreGain = Math.floor(scoreGain * comboMultiplier);

      // Commit undo state
      this.prevState = {
        grid: savedGrid, score: savedScore, moveCount: savedMoves,
        swapCharges: savedSwap, shuffleCharges: savedShuf,
        bombCharges: savedBomb, doubleCharges: savedDouble,
        lastShuffleThreshold: savedThreshold, highestTile: savedHighestTile, milestones: new Set(savedMilestones), highestTile: this.highestTile, milestones: new Set(this.milestones),
      };
      this.undoUsed = false;
      this.undoBtn.disabled = false;

      this.moveCount++;
      this.score += scoreGain;
      if (HighScoreManager.updateHighScore(this.score)) {
        this.bestScore = this.score;
        if (!this.highScoreBeatenThisGame && this.score > 0) {
          this.highScoreBeatenThisGame = true;
          if (this.showNewHighScore) this.showNewHighScore();
          this.audio.duckMusic(0.1, 0.8); // Duck for high score
        }
      }

      // Check power-up earnings
      if (this.moveCount % SWAP_EARN_EVERY === 0) {
        this.swapCharges++;
      }
      const shuffleLevel = Math.floor(this.score / SHUFFLE_EARN_SCORE);
      if (shuffleLevel > this.lastShuffleThreshold) {
        const earned = shuffleLevel - this.lastShuffleThreshold;
        this.shuffleCharges += earned;
        this.swapCharges += earned;
        this.bombCharges += earned;
        this.doubleCharges += earned;
        this.lastShuffleThreshold = shuffleLevel;
      }

      // Animate
      this.animating = true;

      // 1. Slide tiles
      let didSlide = false;
      for (const m of movements) {
        const el = this.tileEls[m.id];
        if (el) {
          this.posTile(el, m.toR, m.toC);
          didSlide = true;
        }
      }
      if (didSlide) {
        this.audio.play('move');
      }

      // 2. After slide, handle merges & spawn
      setTimeout(() => {
        try {
          // Process merges visually
          let newHighest = this.highestTile;
          for (const mg of merges) {
            this.removeTileEl(mg.movId);
            this.removeTileEl(mg.statId);
const newTileObj = this.grid[mg.toR][mg.toC];
            this.createTileEl(newTileObj, mg.toR, mg.toC, false, true);

            if (mg.newVal > newHighest) newHighest = mg.newVal;

            // Score popup
            this.showPopup(mg.newVal, mg.toR, mg.toC);

            this.audio.play('merge', { val: mg.newVal });
            const {x, y} = this.getCellCenter(mg.toR, mg.toC);
            this.spawnConfetti(x, y, 10);
          }

          if (newHighest > this.highestTile) {
            this.highestTile = newHighest;
            if ([512, 1024, 2048, 4096, 8192].includes(newHighest) && !this.milestones.has(newHighest)) {
              this.milestones.add(newHighest);
              this.showMilestone(newHighest);
            }
          }

          // Handle explosions
          let exploded = false;
          for (const exp of explosions) {
            this.explodeAt(exp.r, exp.c);
            exploded = true;
          }

          if (exploded) {
            this.vibrate([50, 30, 50]);
          }

          // Handle unfreezes (visual update + thaw animation)
          for (const u of unfreezes) {
            if (this.tileEls[u.id]) {
              const thawEl = this.tileEls[u.id];
              this.setTileAppearance(thawEl, u);
              thawEl.classList.add('tile-thaw');
              thawEl.addEventListener('animationend', () => thawEl.classList.remove('tile-thaw'), { once: true });
            }
          }

          // Spawn new tile
          const spawned = this.spawn();
          if (spawned) {
            this.createTileEl(spawned, spawned.row, spawned.col, true, false);
            this.audio.play('spawn');
          }

          // Combo
          if (merges.length >= 2) {
            this.showCombo(merges.length);
            this.audio.play('combo', { val: merges.length });
          }

          if (merges.length > 0) {
            this.vibrate(merges.length >= 2 ? [40, 20, 40] : [25]);
          }

          // Score flash
          if (scoreGain > 0) {
            this.scoreEl.classList.remove('bump');
            void this.scoreEl.offsetWidth;
            this.scoreEl.classList.add('bump');
            this.scoreBox.classList.remove('flash');
            void this.scoreBox.offsetWidth;
            this.scoreBox.classList.add('flash');
          }

          this.updateUI();
          this.checkState();
          setTimeout(() => {
            this.validateBoard('MOVE');
          }, 50);
        } finally {
          this.animating = false;
        }
      }, ANIM_SLIDE + ANIM_POST);

      return true;
    }

    // ===================== STATE CHECK =====================
    checkState() {
      // Win?
      if (!this.hasWon && !this.keepPlaying) {
        for (let r = 0; r < SIZE; r++)
          for (let c = 0; c < SIZE; c++) {
            const t = this.grid[r][c];
            if (t && t.type === 'number' && t.value >= WIN_VALUE) {
              this.hasWon = true;
              this.showWin();
              const boardRect = this.boardEl.getBoundingClientRect();
              this.spawnConfetti(boardRect.width / 2, boardRect.height / 2, 100);
              this.vibrate([50, 30, 50, 30, 80]);
              return;
            }
          }
      }

      // Game over?
      if (this.emptyCells().length > 0) return;
      if (this.movesAvailable()) return;
      this.gameOver = true;
      this.showGameOver();
      this.vibrate([80, 40, 80]);
    }

    movesAvailable() {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (!t) return true;
          // Check right and down neighbours
          if (c + 1 < SIZE && this.canMerge(t, this.grid[r][c + 1])) return true;
          if (r + 1 < SIZE && this.canMerge(t, this.grid[r + 1][c])) return true;
        }
      }
      return false;
    }

    continuePlay() {
      this.keepPlaying = true;
      this.hideOverlays();
    }

    validateBoard(context = '') {
      const seenIds = new Set();
      let tileCount = 0;
      let errors = 0;

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (!t) continue;
          tileCount++;

          if (seenIds.has(t.id)) {
            console.error(`[Validate] Duplicate tile ID ${t.id} at [${r},${c}]`);
            errors++;
          }
          seenIds.add(t.id);

          if (t.consumed) {
            console.error(`[Validate] Consumed tile in grid at [${r},${c}] ID:${t.id}`);
            this.grid[r][c] = null;
            errors++;
          }

          if (typeof t.value !== 'number' || isNaN(t.value)) {
            console.error(`[Validate] Non-numeric tile value "${t.value}" at [${r},${c}]`);
            t.value = 2;
            errors++;
          }
        }
      }

      // Check DOM vs grid
      const gridIds = new Set();
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (this.grid[r][c]) gridIds.add(String(this.grid[r][c].id));

      for (const id in this.tileEls) {
        if (!gridIds.has(String(id))) {
          console.error(`[Validate] Orphaned DOM tile ID:${id} — removing`);
          this.tileEls[id].remove();
          delete this.tileEls[id];
          errors++;
        }
      }

      for (const id of gridIds) {
        if (!this.tileEls[id]) {
          console.error(`[Validate] Invisible tile ID:${id} — no DOM element`);
          // Find tile and re-render it
          for (let r = 0; r < SIZE; r++)
            for (let c = 0; c < SIZE; c++) {
              const t = this.grid[r][c];
              if (t && String(t.id) === String(id)) {
                this.createTileEl(t, r, c, false, false);
              }
            }
          errors++;
        }
      }

      if (errors === 0) {
        console.log(`[Validate] OK context=${context} tiles=${tileCount}`);
      } else {
        console.warn(`[Validate] ${errors} errors in context=${context}`);
      }

      // Auto-rescue empty board
      if (!this.gameOver && !this.isStarting && tileCount === 0) {
        console.error('[Validate] CRITICAL: board empty — spawning rescue tiles');
        for (let i = 0; i < 2; i++) {
          const t = this.spawn();
          if (t) this.createTileEl(t, t.row, t.col, true, false);
        }
      }
    }

    // ===================== UNDO =====================
    undo() {
      console.log("Undo Clicked. Animating:", this.animating, "UndoUsed:", this.undoUsed, "PrevState:", !!this.prevState);
      if (!this.prevState || this.undoUsed || this.animating) return;
      
      console.log("Before Undo Grid:", JSON.parse(JSON.stringify(this.grid)));
      console.log("PrevState Grid:", JSON.parse(JSON.stringify(this.prevState.grid)));
      console.log("Are grids exactly equal by value?", JSON.stringify(this.grid) === JSON.stringify(this.prevState.grid));
      
      this.grid = this.cloneGrid.call({ grid: this.prevState.grid }); // Ensure deep clone when restoring
      this.score = this.prevState.score;
      this.moveCount = this.prevState.moveCount;
      this.swapCharges = this.prevState.swapCharges;
      this.shuffleCharges = this.prevState.shuffleCharges;
      this.bombCharges = this.prevState.bombCharges;
      this.doubleCharges = this.prevState.doubleCharges;
      this.lastShuffleThreshold = this.prevState.lastShuffleThreshold;
      this.undoUsed = true;
      this.gameOver = false;
      this.highestTile = this.prevState ? this.prevState.highestTile : 0;
      this.milestones = this.prevState.milestones ? new Set(this.prevState.milestones) : new Set();

      this.undoBtn.disabled = true;
      this.hideOverlays();
      this.renderFull();
      this.updateUI();
      this.audio.play('undo');
      this.vibrate([15]);
      setTimeout(() => this.validateBoard('UNDO'), 50);
    }

    // ===================== SWAP POWER-UP =====================
    toggleSwap() {
      if (this.animating) return;
      if (this.swapMode) { this.cancelSwap(); return; }
      if (this.swapCharges <= 0) return;
      this.swapMode = true;
      this.swapFirst = null;
      this.swapBtn.classList.add('active');

      // Show hint
      this.swapHintEl = document.createElement('div');
      this.swapHintEl.className = 'swap-hint';
      this.swapHintEl.textContent = 'Tap two tiles to swap';
      this.swapBtn.appendChild(this.swapHintEl);
    }

    cancelSwap() {
      this.swapMode = false;
      this.swapFirst = null;
      this.swapBtn.classList.remove('active');
      if (this.swapHintEl) { this.swapHintEl.remove(); this.swapHintEl = null; }
      // Remove highlights
      for (const id in this.tileEls) {
        this.tileEls[id].classList.remove('highlighted');
      }
    }

    // ===================== BOMB POWER-UP =====================
    toggleBombMode() {
      if (this.animating) return;
      if (this.bombMode) { this.cancelBomb(); return; }
      if (this.bombCharges <= 0) return;
      
      this.cancelSwap();
      this.cancelDouble();
      this.bombMode = true;
      this.bombBtn.classList.add('active');

      this.bombHintEl = document.createElement('div');
      this.bombHintEl.className = 'swap-hint';
      this.bombHintEl.textContent = 'Tap a tile to destroy';
      this.bombBtn.appendChild(this.bombHintEl);
    }

    cancelBomb() {
      this.bombMode = false;
      this.bombBtn.classList.remove('active');
      if (this.bombHintEl) { this.bombHintEl.remove(); this.bombHintEl = null; }
    }

    // ===================== DOUBLE POWER-UP =====================
    toggleDoubleMode() {
      if (this.animating) return;
      if (this.doubleMode) { this.cancelDouble(); return; }
      if (this.doubleCharges <= 0) return;
      
      this.cancelSwap();
      this.cancelBomb();
      this.doubleMode = true;
      this.doubleBtn.classList.add('active');

      this.doubleHintEl = document.createElement('div');
      this.doubleHintEl.className = 'swap-hint';
      this.doubleHintEl.textContent = 'Tap a number tile to double';
      this.doubleBtn.appendChild(this.doubleHintEl);
    }

    cancelDouble() {
      this.doubleMode = false;
      this.doubleBtn.classList.remove('active');
      if (this.doubleHintEl) { this.doubleHintEl.remove(); this.doubleHintEl = null; }
    }

    handleBoardTap(clientX, clientY) {
      if (!this.swapMode && !this.bombMode && !this.doubleMode) return;

      const cell = this.getCellFromPoint(clientX, clientY);
      if (!cell) return;
      const tile = this.grid[cell.row][cell.col];
      if (!tile) return;

      if (this.swapMode) {
        if (!this.swapFirst) {
          this.swapFirst = cell;
          const el = this.tileEls[tile.id];
          if (el) el.classList.add('highlighted');
          if (this.swapHintEl) this.swapHintEl.textContent = 'Tap another tile';
        } else {
          if (this.swapFirst.row === cell.row && this.swapFirst.col === cell.col) {
            // Deselect
            const el = this.tileEls[tile.id];
            if (el) el.classList.remove('highlighted');
            this.swapFirst = null;
            if (this.swapHintEl) this.swapHintEl.textContent = 'Tap two tiles to swap';
            return;
          }
          this.doSwap(this.swapFirst, cell);
        }
      } else if (this.bombMode) {
        this.doBomb(cell);
      } else if (this.doubleMode) {
        if (tile.type === 'number') {
          this.doDouble(cell);
        } else {
          // Can only double normal tiles
          this.vibrate([10, 10, 10]);
        }
      }
    }

    doSwap(a, b) {
      // Save state
      this.prevState = {
        grid: this.cloneGrid(), score: this.score, moveCount: this.moveCount,
        swapCharges: this.swapCharges, shuffleCharges: this.shuffleCharges,
        bombCharges: this.bombCharges, doubleCharges: this.doubleCharges,
        lastShuffleThreshold: this.lastShuffleThreshold, highestTile: this.highestTile, milestones: new Set(this.milestones),
      };
      this.undoUsed = false;
      this.undoBtn.disabled = false;

      const tA = this.grid[a.row][a.col];
      const tB = this.grid[b.row][b.col];

      this.grid[a.row][a.col] = tB;
      this.grid[b.row][b.col] = tA;

      // Animate
      if (tA && this.tileEls[tA.id]) this.posTile(this.tileEls[tA.id], b.row, b.col);
      if (tB && this.tileEls[tB.id]) this.posTile(this.tileEls[tB.id], a.row, a.col);

      this.swapCharges--;
      this.cancelSwap();
      this.updateUI();
      this.audio.play('swap');
      this.vibrate([20, 10, 20]);
      setTimeout(() => this.validateBoard('SWAP'), 50);
    }

    doBomb(cell) {
      this.prevState = {
        grid: this.cloneGrid(), score: this.score, moveCount: this.moveCount,
        swapCharges: this.swapCharges, shuffleCharges: this.shuffleCharges,
        bombCharges: this.bombCharges, doubleCharges: this.doubleCharges,
        lastShuffleThreshold: this.lastShuffleThreshold, highestTile: this.highestTile, milestones: new Set(this.milestones),
      };
      this.undoUsed = false;
      this.undoBtn.disabled = false;

      this.explodeAt(cell.row, cell.col);
      
      this.bombCharges--;
      this.cancelBomb();
      this.updateUI();
      this.vibrate([40, 20, 40]);
      setTimeout(() => this.validateBoard('BOMB'), 50);
    }

    doDouble(cell) {
      this.prevState = {
        grid: this.cloneGrid(), score: this.score, moveCount: this.moveCount,
        swapCharges: this.swapCharges, shuffleCharges: this.shuffleCharges,
        bombCharges: this.bombCharges, doubleCharges: this.doubleCharges,
        lastShuffleThreshold: this.lastShuffleThreshold, highestTile: this.highestTile, milestones: new Set(this.milestones),
      };
      this.undoUsed = false;
      this.undoBtn.disabled = false;

      const tile = this.grid[cell.row][cell.col];
      tile.value *= 2;
      this.setTileAppearance(this.tileEls[tile.id], tile);
      this.showPopup(tile.value, cell.row, cell.col);

      if (tile.value > this.highestTile) {
        this.highestTile = tile.value;
        if ([512, 1024, 2048, 4096, 8192].includes(tile.value) && !this.milestones.has(tile.value)) {
          this.milestones.add(tile.value);
          if (typeof this.showMilestone === 'function') this.showMilestone(tile.value);
          this.audio.play('milestone');
        }
      }
      
      this.doubleCharges--;
      this.cancelDouble();
      this.updateUI();
      this.audio.play('double');
      this.vibrate([30, 10, 30]);
      setTimeout(() => this.validateBoard('DOUBLE'), 50);
    }

    // ===================== SHUFFLE POWER-UP =====================
    shuffle() {
      if (this.animating || this.shuffleCharges <= 0 || this.gameOver) return;

      // Save state
      this.prevState = {
        grid: this.cloneGrid(), score: this.score, moveCount: this.moveCount,
        swapCharges: this.swapCharges, shuffleCharges: this.shuffleCharges,
        bombCharges: this.bombCharges, doubleCharges: this.doubleCharges,
        lastShuffleThreshold: this.lastShuffleThreshold, highestTile: this.highestTile, milestones: new Set(this.milestones),
      };
      this.undoUsed = false;
      this.undoBtn.disabled = false;

      // Gather tiles
      const tiles = [];
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (this.grid[r][c]) tiles.push(this.grid[r][c]);

      // Shuffle array
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }

      // Clear and re-place
      this.grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      const allCells = [];
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          allCells.push({ row: r, col: c });

      // Shuffle cells too for random placement
      for (let i = allCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
      }

      tiles.forEach((tile, i) => {
        const cell = allCells[i];
        this.grid[cell.row][cell.col] = tile;
      });

      this.shuffleCharges--;
      this.renderFull();
      this.updateUI();
      this.audio.play('shuffle');
      this.vibrate([30, 15, 30]);
      setTimeout(() => this.validateBoard('SHUFFLE'), 50);
    }

    // ===================== TILE DOM MANAGEMENT =====================
    createTileEl(tile, row, col, isNew = false, isMerged = false, isStartSequence = false) {
      const el = document.createElement('div');
      el.className = 'tile';
      this.setTileAppearance(el, tile);
      
      // Prevent transition from 0,0 default position
      if (isNew || isMerged) {
        el.style.transition = 'none';
      }

      this.posTile(el, row, col);
      this.tileBox.appendChild(el);
      this.tileEls[tile.id] = el;

      if (isStartSequence) {
        const boardRect = this.boardEl.getBoundingClientRect();
        const {x: cx, y: cy} = this.getCellCenter(row, col);
        const startX = boardRect.width / 2;
        const startY = boardRect.height / 2;
        const dx = startX - cx;
        const dy = startY - cy;

        el.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(0) rotate(-180deg)`, opacity: 0 },
            { transform: `translate(0, 0) scale(1.2) rotate(10deg)`, opacity: 1, offset: 0.6 },
            { transform: `translate(0, 0) scale(0.9) rotate(-5deg)`, offset: 0.8 },
            { transform: `translate(0, 0) scale(1) rotate(0deg)` }
        ], {
            duration: 500,
            easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            fill: 'forwards',
            composite: 'add'
        });
        
        setTimeout(() => {
            this.spawnConfetti(cx, cy, 10);
            this.vibrate([15]);
        }, 300);
      } else if (isNew) {
        // Force reflow so the browser commits the transform position instantly before we re-enable transitions
        void el.offsetHeight;
        
        requestAnimationFrame(() => {
          el.style.transition = '';
          el.classList.add('tile-new');
          el.addEventListener('animationend', () => el.classList.remove('tile-new'), { once: true });
        });
      }
    }

    setTileAppearance(el, tile) {
      // CRITICAL: clear all previous children to prevent DOM stacking / value concatenation
      el.innerHTML = '';
      el.className = 'tile';
      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      let contentHtml = '';

      if (tile.type === 'bomb') {
        el.classList.add('tile-bomb');
        el.dataset.value = 'bomb';
        inner.innerHTML = `<span class="bomb-icon">🧨</span><span class="bomb-timer">${tile.bombTimer}</span>`;
        el.appendChild(inner);
      } else if (tile.type === 'multiplier') {
        el.classList.add('tile-multiplier');
        el.dataset.value = 'multiplier';
        inner.textContent = '×2';
        el.appendChild(inner);
      } else if (tile.type === 'frozen') {
        el.classList.add('tile-frozen');
        el.dataset.value = Number(tile.value);
        el.dataset.digits = tile.value.toString().length;
        inner.innerHTML = `<span class="frozen-num">${tile.value}</span><div class="frost-overlay"></div>`;
        el.appendChild(inner);
        // Badge rendered OUTSIDE inner so it's never covered by frost overlay
        const badge = document.createElement('div');
        badge.className = 'frozen-badge';
        badge.textContent = `\u2745${tile.frozenTimer}`;
        el.appendChild(badge);
      } else {
        // Normal number tile
        el.dataset.value = Number(tile.value);
        el.dataset.digits = tile.value.toString().length;
        inner.textContent = String(tile.value);
        el.appendChild(inner);
      }



      // Super tiles (beyond 8192)
      if (tile.value > 8192) {
        el.classList.add('super');
      } else {
        el.classList.remove('super');
      }
    }

    posTile(el, row, col) {
      const pos = `translate(calc(${col} * (var(--cell-size) + var(--cell-gap))), calc(${row} * (var(--cell-size) + var(--cell-gap))))`;
      el.style.setProperty('--pos', pos);
      el.style.transform = pos;
    }


    explodeAt(r, c) {
      console.log(`BOMB explodeAt [${r},${c}]`);
      const tile = this.grid[r][c];
      if (!tile) return;
      // Remove from grid
      this.grid[r][c] = null;
      // Remove DOM element
      if (this.tileEls[tile.id]) {
        const el = this.tileEls[tile.id];
        el.classList.add('tile-explode');
        el.addEventListener('animationend', () => el.remove(), { once: true });
        // Fallback remove in case animationend doesn't fire
        setTimeout(() => { if (el.parentNode) el.remove(); }, 500);
        delete this.tileEls[tile.id];
      }
      // Spawn particles
      const { x, y } = this.getCellCenter(r, c);
      this.spawnExplosionParticles(x, y);
      this.audio.play('bomb');
    }

    removeTileEl(id) {
      const el = this.tileEls[id];
      if (el) {
        el.style.animation = 'tile-disappear 0.2s forwards';
        el.addEventListener('animationend', () => el.remove(), { once: true });
        delete this.tileEls[id];
      }
    }

    renderFull() {
      this.tileBox.innerHTML = '';
      this.tileEls = {};
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++) {
          const t = this.grid[r][c];
          if (t) this.createTileEl(t, r, c, false, false);
        }
    }

    // ===================== UI UPDATES =====================
    updateUI() {
      this.scoreEl.textContent = this.score;
      this.bestEl.textContent = this.bestScore;
      this.moveEl.textContent = this.moveCount;
      this.swapBadge.textContent = this.swapCharges;
      this.swapBtn.disabled = this.swapCharges <= 0;
      this.shuffBadge.textContent = this.shuffleCharges;
      this.shuffBtn.disabled = this.shuffleCharges <= 0;
      this.bombBadge.textContent = this.bombCharges;
      this.bombBtn.disabled = this.bombCharges <= 0;
      this.doubleBadge.textContent = this.doubleCharges;
      this.doubleBtn.disabled = this.doubleCharges <= 0;
      
      this.swapBadge.classList.toggle('empty', this.swapCharges <= 0);
      this.shuffBadge.classList.toggle('empty', this.shuffleCharges <= 0);
      this.bombBadge.classList.toggle('empty', this.bombCharges <= 0);
      this.doubleBadge.classList.toggle('empty', this.doubleCharges <= 0);
      
      this.swapBtn.disabled = this.swapCharges <= 0 && !this.swapMode;
      this.shuffBtn.disabled = this.shuffleCharges <= 0;
      this.bombBtn.disabled = this.bombCharges <= 0 && !this.bombMode;
      this.doubleBtn.disabled = this.doubleCharges <= 0 && !this.doubleMode;
      
      // Power-up earning is handled in move() — no duplicate logic here
    }

    showPopup(value, row, col) {
      const popup = document.createElement('div');
      
      // Determine level based on value
      let levelClass = 'score-val-2';
      let particles = 0;
      let shake = null;

      if (value <= 2) {
        levelClass = 'score-val-2';
      } else if (value <= 4) {
        levelClass = 'score-val-4';
        particles = 5;
      } else if (value <= 6) {
        levelClass = 'score-val-6';
        particles = 8;
      } else if (value <= 8) {
        levelClass = 'score-val-8';
        particles = 12;
        shake = 'shake-light';
      } else if (value < 20) {
        levelClass = 'score-val-10';
        particles = 20;
        shake = 'shake-light';
      } else {
        levelClass = 'score-val-20';
        particles = 30;
        shake = 'shake-heavy';
      }

      popup.className = `score-popup ${levelClass}`;
      popup.textContent = `+${value}`;
      
      // Random rotation between -8deg and +8deg for organic feel
      const rot = (Math.random() - 0.5) * 16;
      popup.style.setProperty('--rot', `${rot}deg`);

      // Position relative to board
      const {x, y} = this.getCellCenter(row, col);

      popup.style.left = `${x}px`;
      popup.style.top = `${y}px`;
      
      this.popupBox.appendChild(popup);

      // Effects
      if (particles > 0) {
        this.spawnConfetti(x, y, particles);
      }
      
      if (shake) {
        const appContainer = document.getElementById('app');
        appContainer.classList.remove('shake-light', 'shake-heavy');
        void appContainer.offsetWidth;
        appContainer.classList.add(shake);
        setTimeout(() => appContainer.classList.remove(shake), 400);
      }

      requestAnimationFrame(() => {
        popup.classList.add('animate');
      });
      setTimeout(() => popup.remove(), 1200);
    }

    showCombo(count) {
      this.audio.duckMusic(0.1, 0.5); // Duck for combo
      this.comboEl.innerHTML = `<span>${count}× COMBO!</span>`;
      
      // Reset classes
      this.comboEl.className = 'combo-display';
      
      // Determine level
      let level = count;
      if (level > 5) level = 5;
      this.comboEl.classList.add(`combo-${level}`);
      
      // Trigger reflow to restart animation
      void this.comboEl.offsetWidth;
      this.comboEl.classList.add('show');
      
      // Screen shake and particles based on level
      const appContainer = document.getElementById('app');
      appContainer.classList.remove('shake-light', 'shake-heavy');
      void appContainer.offsetWidth;

      const boardRect = this.boardEl.getBoundingClientRect();
      const cx = boardRect.width / 2;
      const cy = boardRect.height / 2;

      if (level === 2) {
        this.spawnConfetti(cx, cy, 15);
      } else if (level === 3) {
        appContainer.classList.add('shake-light');
        this.spawnConfetti(cx, cy, 30);
      } else if (level === 4) {
        appContainer.classList.add('shake-heavy');
        this.spawnConfetti(cx, cy, 50);
      } else if (level >= 5) {
        appContainer.classList.add('shake-heavy');
        this.spawnConfetti(cx, cy, 80);
      }

      setTimeout(() => {
        this.comboEl.classList.remove('show');
        appContainer.classList.remove('shake-light', 'shake-heavy');
      }, 1500);
    }

    showWin() {
      this.audio.play('milestone');
      this.winOv.classList.remove('hidden');
    }

    showGameOver() {
      this.audio.play('gameOver');
      this.audio.stopMusic();
      this.finalEl.textContent = this.score.toLocaleString();
      this.overOv.classList.remove('hidden');
    }

    hideOverlays() {
      this.winOv.classList.add('hidden');
      this.overOv.classList.add('hidden');
    }

    // ===================== CELL FROM POINT =====================
    getCellFromPoint(x, y) {
      const rect = this.tileBox.getBoundingClientRect();
      const lx = x - rect.left;
      const ly = y - rect.top;
      const cw = rect.width / SIZE;
      const ch = rect.height / SIZE;
      const col = Math.floor(lx / cw);
      const row = Math.floor(ly / ch);
      if (row >= 0 && row < SIZE && col >= 0 && col < SIZE) return { row, col };
      return null;
    }

    getCellCenter(row, col) {
      const rect = this.tileBox.getBoundingClientRect();
      const boardRect = this.boardEl.getBoundingClientRect();
      const cw = rect.width / SIZE;
      const ch = rect.height / SIZE;
      const x = (rect.left - boardRect.left) + col * cw + cw / 2;
      const y = (rect.top - boardRect.top) + row * ch + ch / 2;
      return {x, y};
    }

    // ===================== PARTICLES & EFFECTS =====================
    spawnAmbientParticles() {
      if (!this.ambientBg) return;
      this.ambientBg.innerHTML = '';
      for (let i = 0; i < 20; i++) {
        const p = document.createElement('div');
        p.className = 'ambient-particle';
        const size = 15 + Math.random() * 40;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.left = `${Math.random() * 100}vw`;
        p.style.animationDuration = `${12 + Math.random() * 20}s`;
        p.style.animationDelay = `-${Math.random() * 20}s`;
        this.ambientBg.appendChild(p);
      }
    }

    spawnConfetti(x, y, amount) {
      if (!this.particlesContainer) return;
      const colors = ['#FF5DAE', '#4FC3F7', '#66BB6A', '#FFA726', '#FFD54F', '#AB47BC', '#FFF'];
      for (let i = 0; i < amount; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        const size = 8 + Math.random() * 10;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        
        const angle = Math.random() * Math.PI * 2;
        const velocity = 30 + Math.random() * 80;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity - 40; // slight upward bias
        const rot = Math.random() * 360;

        p.animate([
          { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0) rotate(${rot}deg)`, opacity: 0 }
        ], {
          duration: 600 + Math.random() * 400,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'forwards'
        });

        this.particlesContainer.appendChild(p);
        setTimeout(() => p.remove(), 1200);
      }
    }

    spawnExplosionParticles(x, y) {
      if (!this.particlesContainer) return;
      const colors = ['#FF5DAE', '#AB47BC', '#4FC3F7', '#FFD54F', '#FFA726', '#ef4444'];
      for (let i = 0; i < 12; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        const size = 8 + Math.random() * 10;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        p.style.left = `${x}px`;
        p.style.top = `${y}px`;
        
        const angle = Math.random() * Math.PI * 2;
        const velocity = 60 + Math.random() * 80;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity;
        const rot = Math.random() * 360;

        p.animate([
          { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
          { transform: `translate(calc(-50% + ${tx * 0.6}px), calc(-50% + ${ty * 0.6 - 30}px)) scale(1) rotate(${rot/2}deg)`, opacity: 1, offset: 0.4 },
          { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty + 50}px)) scale(0) rotate(${rot}deg)`, opacity: 0, offset: 1 }
        ], {
          duration: 400 + Math.random() * 200,
          easing: 'ease-in-out',
          fill: 'forwards'
        });

        this.particlesContainer.appendChild(p);
        setTimeout(() => p.remove(), 600);
      }
    }

    // ===================== TOUCH HANDLING =====================
    onTouchStart(e) {
      if (this.paused || e.touches.length > 1 || this.animating || this.isStarting) return;
      e.preventDefault();
      const t = e.touches[0];
      this.touchSX = t.clientX;
      this.touchSY = t.clientY;
      this.touchTime = Date.now();
    }

    onTouchMove(e) {
      e.preventDefault();
    }

    onTouchEnd(e) {
      e.preventDefault();
      if (!this.touchTime) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - this.touchSX;
      const dy = t.clientY - this.touchSY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      this.touchTime = 0;

      if (dist < SWIPE_THRESHOLD) {
        // Tap
        if (this.swapMode || this.bombMode || this.doubleMode) {
          this.handleBoardTap(t.clientX, t.clientY);
        }
        return;
      }

      // Swipe
      if (this.swapMode) { this.cancelSwap(); }
      if (this.bombMode) { this.cancelBomb(); }
      if (this.doubleMode) { this.cancelDouble(); }
      if (Math.abs(dx) > Math.abs(dy)) {
        this.move(dx > 0 ? 1 : 3);
      } else {
        this.move(dy > 0 ? 2 : 0);
      }
    }

    // ===================== MOUSE HANDLING (desktop fallback) =====================
    onMouseDown(e) {
      if (this.paused) return;
      e.preventDefault();
      this.mouseDown = true;
      this.touchSX = e.clientX;
      this.touchSY = e.clientY;
      this.touchTime = Date.now();
    }

    onMouseMove(e) {
      // nothing needed
    }

    onMouseUp(e) {
      if (!this.mouseDown) return;
      this.mouseDown = false;
      const dx = e.clientX - this.touchSX;
      const dy = e.clientY - this.touchSY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < SWIPE_THRESHOLD) {
        if (this.swapMode || this.bombMode || this.doubleMode) {
          this.handleBoardTap(e.clientX, e.clientY);
        }
        return;
      }

      if (this.swapMode) { this.cancelSwap(); }
      if (this.bombMode) { this.cancelBomb(); }
      if (this.doubleMode) { this.cancelDouble(); }
      if (Math.abs(dx) > Math.abs(dy)) {
        this.move(dx > 0 ? 1 : 3);
      } else {
        this.move(dy > 0 ? 2 : 0);
      }
    }

    // ===================== KEYBOARD HANDLING =====================
    onKeyDown(e) {
      if (this.paused || this.animating || this.isStarting) return;

      const keys = {
        'ArrowUp': 0, 'w': 0, 'W': 0,
        'ArrowRight': 1, 'd': 1, 'D': 1,
        'ArrowDown': 2, 's': 2, 'S': 2,
        'ArrowLeft': 3, 'a': 3, 'A': 3
      };
      if (e.key in keys) {
        e.preventDefault();
        if (this.swapMode) { this.cancelSwap(); }
        if (this.bombMode) { this.cancelBomb(); }
        if (this.doubleMode) { this.cancelDouble(); }
        this.move(keys[e.key]);
      }
      if (e.key === 'z' || e.key === 'Z') {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          this.undo();
        }
      }
    }

    // ===================== HAPTIC =====================
    vibrate(pattern) {
      try {
        if (navigator.vibrate) navigator.vibrate(pattern);
      } catch (_) { /* unsupported, ignore */ }
    }
  }

  // ===================== INIT =====================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.game = new Game();
    });
  } else {
    window.game = new Game();
  }
})();
