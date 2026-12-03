/* ============================================================
   BATTLE STONES - synthesized audio (WebAudio, no assets)
   ============================================================ */
window.BS = window.BS || {};
(function (BS) {
  'use strict';

  BS.Audio = function () {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.battle = null;
    this.drumT = 0;
    this.lastClang = 0;
  };

  BS.Audio.prototype.init = function () {
    if (this.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.noiseBuf = this.makeNoise();
  };

  BS.Audio.prototype.makeNoise = function () {
    var n = this.ctx.sampleRate * 0.5;
    var buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  BS.Audio.prototype.resume = function () {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  };

  BS.Audio.prototype.tone = function (freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime;
    var o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  };

  BS.Audio.prototype.noise = function (dur, vol, hp, lp) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime;
    var s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    var g = this.ctx.createGain();
    var f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = (hp + lp) / 2 || 1800;
    f.Q.value = 0.9;
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.02);
  };

  BS.Audio.prototype.clang = function () {
    if (!this.ctx || this.muted) return;
    var now = this.ctx.currentTime;
    if (now - this.lastClang < 0.05) return;
    this.lastClang = now;
    this.noise(0.09, 0.1, 2400, 4200);
    this.tone(1600 + Math.random() * 900, 0.07, 'square', 0.02);
  };

  BS.Audio.prototype.bow = function () {
    this.noise(0.12, 0.09, 900, 2600);
    this.tone(300, 0.08, 'triangle', 0.03, 180);
  };

  BS.Audio.prototype.drum = function (strong) {
    if (!this.ctx || this.muted) return;
    this.tone(strong ? 92 : 78, strong ? 0.22 : 0.14, 'sine', strong ? 0.26 : 0.13, 42);
    this.noise(0.06, strong ? 0.09 : 0.05, 200, 900);
  };

  BS.Audio.prototype.horn = function () {
    if (!this.ctx || this.muted) return;
    this.tone(196, 0.55, 'sawtooth', 0.1, 190);
    this.tone(294, 0.55, 'sawtooth', 0.06, 288);
  };

  BS.Audio.prototype.charge = function () {
    this.horn();
    for (var i = 0; i < 4; i++) setTimeout(this.drum.bind(this, i === 0), i * 90);
  };

  BS.Audio.prototype.panic = function () {
    if (!this.ctx || this.muted) return;
    this.tone(420, 0.5, 'sawtooth', 0.06, 210);
    this.noise(0.5, 0.07, 400, 1400);
  };

  BS.Audio.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, 0.35, 'triangle', 0.12); }, i * 130);
    });
  };

  BS.Audio.prototype.lose = function () {
    var self = this;
    [392, 330, 262, 196].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, 0.4, 'triangle', 0.11); }, i * 170);
    });
  };

  BS.Audio.prototype.click = function () {
    this.tone(760, 0.05, 'square', 0.03, 660);
  };

  BS.Audio.prototype.setMuted = function (m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  };

  /* background battle drum + ambience tick */
  BS.Audio.prototype.tick = function (dt, intensity) {
    if (!this.ctx || this.muted) return;
    this.drumT -= dt;
    if (this.drumT <= 0) {
      this.drumT = 0.62 - Math.min(0.3, intensity * 0.28);
      this.drum(Math.random() < 0.35);
    }
  };
})(window.BS);
