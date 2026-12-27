/* GameAudio - fully procedural audio engine (Web Audio, no samples, no dependencies).
 * Every sound is synthesised in small steps into Float32Arrays, then played through a
 * light voice graph:  source(s) -> gain -> [lowpass] -> [pan] -> bus -> compressor -> soft clip -> volume
 */
(function (root) {
  'use strict';

  var SR = 44100;            // synthesis rate (the context resamples when it differs)
  var CHUNK = 16384;         // max samples touched by one synthesis step
  var SLICE_MS = 5;          // background synthesis budget per timer slice
  var MAX_VOICES = 40;
  var SPEED_OF_SOUND = 343;
  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ */
  /* Synthesis toolkit                                                    */
  /* ------------------------------------------------------------------ */

  function hash(str) {
    var h = 2166136261, i;
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) || 1;
  }

  // A sound under construction: a list of short closures that fill `ch`.
  function Snd(name, dur, channels) {
    this.n = Math.ceil(dur * SR);
    this.ch = [];
    for (var c = 0; c < (channels || 1); c++) this.ch.push(new Float32Array(this.n));
    this.steps = [];
    this.pos = 0;
    this.seed = hash(name);
    this.c = 0;              // channel that layers are written to
  }
  Snd.prototype = {
    rnd: function () {
      var s = this.seed;
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      this.seed = s >>> 0;
      return this.seed / 4294967296;
    },
    // random factor 1 +- amount
    j: function (amount) { return 1 + (this.rnd() * 2 - 1) * amount; },

    // Run fn(out, from, to, startSample) in chunks
    layer: function (t, len, fn) {
      var self = this, out = this.ch[this.c];
      var a = Math.max(0, Math.round(t * SR)), b = Math.min(this.n, a + Math.ceil(len * SR));
      function push(from, to) { self.steps.push(function () { fn(out, from, to, a); }); }
      for (var i = a; i < b; i += CHUNK) push(i, Math.min(b, i + CHUNK));
      return this;
    },

    /* Filtered noise burst. p: t start, a amp, att, dec (exp time constant),
       dec2/mix2 second slower decay, mode lp|bp|hp, f0 -> f1 cutoff glide with
       time constant fd, q, rough (slow random amplitude modulation), len */
    noise: function (p) {
      var dec = p.dec, dec2 = p.dec2 || 0, mix2 = dec2 ? (p.mix2 || 0.3) : 0;
      var att = Math.max(0.0002, p.att || 0.0004), q = p.q || 0.7, k = 1 / q;
      var f0 = p.f0, f1 = p.f1 || p.f0, fd = p.fd || 0.03, mode = p.mode || 'lp';
      var len = p.len || att + Math.max(dec, dec2) * 8;
      var bw = mode === 'bp' ? f0 / q * 1.57 : mode === 'lp' ? f0 : SR / 2 - f0;
      var amp = p.a * Math.sqrt((SR / 2) / Math.max(60, Math.min(SR / 2, bw)));
      if (amp > p.a * 9) amp = p.a * 9;
      var seed = Math.floor(this.rnd() * 4294967295) || 7;
      var ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0, env = 0, envStep = 0;
      var rough = p.rough || 0, r = 1, rT = 1, lastEnv = 0;
      function envAt(t) {
        if (t < att) return t / att;
        t -= att;
        return (1 - mix2) * Math.exp(-t / dec) + (mix2 ? mix2 * Math.exp(-t / dec2) : 0);
      }
      return this.layer(p.t || 0, len, function (o, from, to, start) {
        for (var i = from; i < to; i++) {
          var rel = i - start;
          if ((rel & 15) === 0) {
            var t = rel / SR;
            var fc = f1 + (f0 - f1) * Math.exp(-t / fd);
            if (fc > SR * 0.45) fc = SR * 0.45;
            var g = Math.tan(Math.PI * fc / SR);
            a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
            if (rough) { if ((rel & 511) === 0) rT = 1 - rough * ((seed >>> 8) & 255) / 255; r += (rT - r) * 0.06; }
            env = lastEnv;
            lastEnv = envAt((rel + 16) / SR) * r;
            envStep = (lastEnv - env) / 16;
          }
          seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
          var x = seed / 2147483648;
          var v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
          ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
          o[i] += amp * env * (mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : x - k * v1 - v2);
          env += envStep;
        }
      });
    },

    // Sine with an exponential pitch drop (body thumps)
    thump: function (p) {
      var ph = p.ph || 0, att = p.att || 0.0015, dec = p.dec, f0 = p.f0, f1 = p.f1 || p.f0, fd = p.fd || 0.03;
      return this.layer(p.t || 0, p.len || att + dec * 8, function (o, from, to, start) {
        for (var i = from; i < to; i++) {
          var t = (i - start) / SR;
          ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / fd)) / SR;
          o[i] += p.a * Math.sin(ph) * (t < att ? t / att : Math.exp(-(t - att) / dec));
        }
      });
    },

    // Pressure pulse: instant rise, exponential fall through a negative phase
    blast: function (t, a, T) {
      return this.layer(t, T * 7, function (o, from, to, start) {
        for (var i = from; i < to; i++) {
          var x = (i - start) / SR / T;
          o[i] += a * (1 - x) * Math.exp(-x) * Math.min(1, (i - start + 1) / 3);
        }
      });
    },

    // Struck object: inharmonic damped partials [[freq, decay, amp], ...]
    modes: function (t, a, list) {
      var self = this;
      list.forEach(function (m) {
        var f = m[0] * self.j(0.025), dec = m[1] * self.j(0.12), amp = a * m[2], ph = self.rnd() * TAU;
        self.layer(t, dec * 7, function (o, from, to, start) {
          var w = TAU * f / SR, d = Math.exp(-1 / (dec * SR));
          var e = Math.exp(-(from - start) / (dec * SR));
          for (var i = from; i < to; i++) {
            var n = i - start;
            o[i] += amp * e * Math.sin(ph + w * n) * (n < 12 ? n / 12 : 1);
            e *= d;
          }
        });
      });
      return this;
    },

    // Small steel-on-steel contact, the building block of weapon handling
    clack: function (t, a, f, dec) {
      dec = dec || 0.012;
      t = Math.max(0, t);
      this.noise({ t: t, a: a * 0.9, dec: dec * 0.35, mode: 'bp', f0: f * 1.5 * this.j(0.08), q: 0.8 });
      this.noise({ t: t, a: a * 0.5, dec: dec * 0.8, mode: 'lp', f0: 900, f1: 500 });
      return this.modes(t, a * 0.42, [[f * 0.52, dec * 1.5, 0.7], [f, dec, 1], [f * 1.73, dec * 0.8, 0.7], [f * 2.61, dec * 0.55, 0.45]]);
    },

    // Sliding / cloth / scrape movement
    scrape: function (t, len, a, f0, f1, q) {
      return this.noise({ t: t, a: a, att: len * 0.45, dec: len * 0.22, len: len * 1.8, mode: 'bp', f0: f0, f1: f1, fd: len * 0.6, q: q || 1.2, rough: 0.7 });
    },

    // Additive tone. harm = number of harmonics, bright = rolloff exponent
    tone: function (p) {
      var att = p.att || 0.004, hold = p.hold || 0, dec = p.dec || 0.1, H = p.harm || 1, br = p.bright || 1.4;
      var len = p.len || att + hold + dec * 7;
      for (var h = 1; h <= H; h++) (function (self, h) {
        var ph = self.rnd() * TAU, w = TAU * p.f * h * (1 + (h > 1 ? (self.rnd() - 0.5) * 0.002 : 0)) / SR;
        var amp = p.a / Math.pow(h, br), hd = dec / (1 + (h - 1) * 0.18);
        self.layer(p.t || 0, len, function (o, from, to, start) {
          for (var i = from; i < to; i++) {
            var t = (i - start) / SR;
            var e = t < att ? t / att : t < att + hold ? 1 : Math.exp(-(t - att - hold) / hd);
            o[i] += amp * e * Math.sin(ph + w * (i - start));
          }
        });
      })(this, h);
      return this;
    },

    // Saturate, remove DC / rumble, fade the end, normalise
    // snap: extra gain on the first few ms so the transient leads the sound
    finish: function (drive, peak, hpHz, snap) {
      var self = this, n = this.n, max = 1e-9, fade = Math.min(n, Math.round(n * 0.18));
      var c = Math.exp(-TAU * (hpHz || 24) / SR);
      peak = peak || 0.95;
      this.ch.forEach(function (o) {
        var x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        self.c = 0;
        function pass(from, to) {
          self.steps.push(function () {
            for (var i = from; i < to; i++) {
              var x = o[i];
              if (drive) x = Math.tanh(x * drive);
              if (snap && i < 3000) x *= 1 + snap * Math.exp(-i / 260);
              y1 = c * (y1 + x - x1); x1 = x;
              y2 = c * (y2 + y1 - x2); x2 = y1;
              var y = y2, left = n - 1 - i;
              if (left < fade) { left /= fade; y *= left * left * (3 - 2 * left); }
              o[i] = y;
              if (y > max) max = y; else if (-y > max) max = -y;
            }
          });
        }
        for (var i = 0; i < n; i += CHUNK) pass(i, Math.min(n, i + CHUNK));
      });
      this.steps.push(function () {
        var g = peak / max;
        self.ch.forEach(function (o) { for (var i = 0; i < n; i++) o[i] *= g; });
      });
      return this;
    },
    done: function () { return this.pos >= this.steps.length; },
    step: function () { if (!this.done()) this.steps[this.pos++](); },
    run: function () { while (!this.done()) this.step(); return this; }
  };

  /* ------------------------------------------------------------------ */
  /* Firearms                                                             */
  /* ------------------------------------------------------------------ */
  /* crack: [amp, ms]  body: noise [amp, f0, f1, glide, dec, dec2, mix2]
     bark: resonant mids [[freq, q, amp, dec], ...]   thump: [amp, f0, f1, glide, dec]
     mech: action clicks [[time, amp, freq], ...]     tail: [level, decay s, cutoff Hz]
     own / world: playback level, d0: distance (m) at which the level has halved */
  var GUNS = {
    ak47:   { dur: 0.50, crack: [1.5, 0.55], body: [1.25, 7600, 850, 0.030, 0.034, 0.105, 0.30], bark: [[430, 1.1, 0.75, 0.045], [1150, 1.3, 0.6, 0.026]],
              thump: [1.25, 165, 50, 0.030, 0.075], mech: [[0.034, 0.16, 2100], [0.071, 0.13, 2700]], drive: 1.9, tail: [0.42, 0.34, 2600], own: 0.92, world: 1.0, d0: 13 },
    m4a1:   { dur: 0.34, crack: [0.45, 0.25], body: [0.70, 5200, 1500, 0.018, 0.017, 0.050, 0.22], bark: [[2300, 0.9, 0.50, 0.020], [720, 1.1, 0.45, 0.024]],
              thump: [0.65, 150, 66, 0.020, 0.034], mech: [[0.026, 0.24, 2900], [0.058, 0.20, 3500]], drive: 1.3, tail: [0.13, 0.17, 2400], own: 0.56, world: 0.50, d0: 9 },
    famas:  { dur: 0.42, crack: [1.7, 0.32], body: [1.20, 12500, 1700, 0.022, 0.025, 0.080, 0.24], bark: [[820, 1.1, 0.55, 0.030], [2500, 1.0, 0.65, 0.018]],
              thump: [0.95, 185, 68, 0.022, 0.050], mech: [[0.025, 0.14, 3200], [0.052, 0.12, 3900]], drive: 1.8, tail: [0.34, 0.29, 3400], own: 0.84, world: 0.95, d0: 12 },
    awp:    { dur: 0.95, crack: [2.1, 0.90], body: [1.60, 9000, 420, 0.055, 0.070, 0.230, 0.38], bark: [[260, 0.9, 0.95, 0.090], [900, 1.0, 0.65, 0.050]],
              thump: [1.75, 135, 33, 0.055, 0.170], mech: [], drive: 2.5, tail: [0.62, 0.62, 1900], own: 1.12, world: 1.45, d0: 18 },
    scout:  { dur: 0.62, crack: [2.0, 0.40], body: [1.15, 12000, 1100, 0.028, 0.034, 0.120, 0.26], bark: [[620, 1.0, 0.55, 0.045], [1900, 1.0, 0.60, 0.028]],
              thump: [1.10, 160, 50, 0.032, 0.085], mech: [], drive: 1.9, tail: [0.50, 0.46, 2800], own: 0.94, world: 1.10, d0: 14 },
    mp5:    { dur: 0.32, crack: [0.95, 0.35], body: [0.95, 6200, 1300, 0.017, 0.018, 0.055, 0.22], bark: [[950, 1.4, 0.70, 0.022], [1800, 1.3, 0.35, 0.014]],
              thump: [0.85, 200, 82, 0.018, 0.036], mech: [[0.030, 0.17, 2500], [0.056, 0.13, 3000]], drive: 1.5, tail: [0.23, 0.21, 2700], own: 0.66, world: 0.72, d0: 10 },
    p90:    { dur: 0.29, crack: [1.2, 0.22], body: [0.95, 11500, 2500, 0.013, 0.014, 0.045, 0.20], bark: [[1500, 1.3, 0.60, 0.016], [3300, 1.1, 0.50, 0.012]],
              thump: [0.70, 230, 95, 0.015, 0.028], mech: [[0.024, 0.15, 3600], [0.044, 0.12, 4300]], drive: 1.5, tail: [0.22, 0.20, 3600], own: 0.62, world: 0.70, d0: 10 },
    deagle: { dur: 0.60, crack: [1.8, 0.65], body: [1.40, 8200, 600, 0.036, 0.042, 0.125, 0.32], bark: [[340, 1.0, 0.95, 0.055], [1350, 1.4, 0.60, 0.028]],
              thump: [1.50, 155, 42, 0.036, 0.100], mech: [[0.050, 0.20, 1700], [0.104, 0.22, 2200]], drive: 2.2, tail: [0.44, 0.36, 2300], own: 0.98, world: 1.05, d0: 13 },
    usps:   { dur: 0.30, crack: [0.22, 0.45], body: [0.60, 2600, 620, 0.020, 0.018, 0.050, 0.22], bark: [[1050, 0.9, 0.42, 0.018], [480, 1.0, 0.45, 0.026]],
              thump: [0.75, 135, 58, 0.022, 0.036], mech: [[0.030, 0.24, 2000], [0.068, 0.24, 2500]], drive: 1.2, tail: [0.09, 0.14, 1700], own: 0.50, world: 0.42, d0: 8 },
    glock:  { dur: 0.33, crack: [1.35, 0.28], body: [1.00, 9500, 1700, 0.016, 0.018, 0.055, 0.22], bark: [[1250, 1.5, 0.75, 0.020], [2700, 1.2, 0.45, 0.013]],
              thump: [0.85, 220, 88, 0.017, 0.034], mech: [[0.028, 0.18, 2900], [0.062, 0.17, 3400]], drive: 1.6, tail: [0.26, 0.23, 3100], own: 0.68, world: 0.76, d0: 10 }
  };
  var SHOT_VARS = 4, TAIL_VARS = 2;

  function synthShot(name, id) {
    var g = GUNS[id], s = new Snd(name, g.dur), b = g.body, th = g.thump;
    s.blast(0, g.crack[0] * s.j(0.08), g.crack[1] / 1000 * s.j(0.12));
    s.noise({ a: g.crack[0] * 0.55, dec: 0.0022, mode: 'hp', f0: 3200 * s.j(0.1), att: 0.0002 });
    s.noise({ a: b[0] * 1.35 * s.j(0.06), f0: b[1] * s.j(0.09), f1: b[2] * s.j(0.09), fd: b[3], dec: b[4] * s.j(0.08), dec2: b[5] * s.j(0.08), mix2: b[6], att: 0.0006 });
    g.bark.forEach(function (k) {
      s.noise({ t: 0.0008, a: k[2] * 1.25 * s.j(0.12), mode: 'bp', f0: k[0] * s.j(0.07), q: k[1], dec: k[3] * s.j(0.08), att: 0.001 });
    });
    s.thump({ a: th[0] * 0.58 * s.j(0.06), f0: th[1] * s.j(0.05), f1: th[2] * s.j(0.05), fd: th[3], dec: th[4], att: 0.0012 });
    g.mech.forEach(function (m) { s.clack(m[0] * s.j(0.07), m[1] * s.j(0.2), m[2] * s.j(0.05), 0.010); });
    // first ground reflection glues the layers together
    s.noise({ t: 0.0075 * s.j(0.25), a: b[0] * 0.28, f0: b[1] * 0.45, f1: b[2], fd: 0.02, dec: b[4] * 0.8 });
    return s.finish(g.drive, 0.95, 26, 0.75);
  }

  // Open-air report: wall slapbacks + diffuse decay, decorrelated in stereo
  function synthTail(name, id) {
    var g = GUNS[id], t = g.tail, dec = t[1], fc = t[2], s = new Snd(name, 0.12 + dec * 3.4, 2);
    var slaps = [0.043, 0.079, 0.128, 0.197, 0.290], base = slaps.map(function (x) { return x * s.j(0.12); });
    for (var c = 0; c < 2; c++) {
      s.c = c;
      s.noise({ t: 0.012, a: 0.62, att: 0.030, dec: dec * 0.32, dec2: dec, mix2: 0.42, f0: fc, f1: fc * 0.22, fd: dec * 0.55, rough: 0.45, len: dec * 3.3 });
      s.noise({ t: 0.016, a: 0.40, att: 0.040, dec: dec * 0.6, f0: 260, f1: 110, fd: dec * 0.6, len: dec * 3.2 });
      base.forEach(function (x, i) {
        var fall = Math.pow(0.66, i) * s.j(0.3);
        s.noise({ t: x * s.j(0.05), a: 0.75 * fall, att: 0.0015 + i * 0.001, dec: 0.016 + i * 0.006, f0: fc * 1.5 / (1 + i * 0.3), f1: fc * 0.4, fd: 0.03 });
      });
      s.thump({ t: base[0], a: 0.35, f0: g.thump[1] * 0.8, f1: g.thump[2], fd: 0.05, dec: Math.min(0.12, g.thump[4]), att: 0.006 });
    }
    return s.finish(1.1, 0.9, 30);
  }

  /* ------------------------------------------------------------------ */
  /* Everything else                                                      */
  /* ------------------------------------------------------------------ */

  // weapon handling classes: base contact frequency and weight
  var CLASS = { ak47: 'rifle', m4a1: 'rifle', famas: 'rifle', awp: 'sniper', scout: 'sniper', mp5: 'smg', p90: 'smg', deagle: 'pistol', usps: 'pistol', glock: 'pistol' };
  var HAND = { rifle: [1700, 1], sniper: [1350, 1.15], smg: [2100, 0.85], pistol: [2600, 0.75] };
  // per-gun playback rate so guns of one class still differ
  var RATE = { ak47: 0.93, m4a1: 1.05, famas: 1.1, awp: 0.94, scout: 1.08, mp5: 0.97, p90: 1.08, deagle: 0.85, usps: 0.98, glock: 1.1 };

  function stepSound(s, surface) {
    if (surface === 'wood') {
      s.thump({ a: 0.45, f0: 160, f1: 100, dec: 0.026 }).modes(0, 0.45, [[185, 0.035, 1], [330, 0.026, 0.8], [590, 0.016, 0.5]]);
      s.noise({ a: 0.5, f0: 2400, f1: 700, dec: 0.012 }).scrape(0.03, 0.05, 0.10, 1500, 1000);
    } else if (surface === 'metal') {
      s.thump({ a: 0.5, f0: 170, f1: 105, dec: 0.022 }).modes(0, 0.22, [[410, 0.07, 1], [735, 0.055, 0.8], [1290, 0.04, 0.6], [2240, 0.025, 0.4]]);
      s.noise({ a: 0.4, mode: 'bp', f0: 2600, q: 0.8, dec: 0.008 });
    } else if (surface === 'sand') {
      s.thump({ a: 0.5, f0: 110, f1: 65, dec: 0.026, att: 0.004 }).noise({ a: 0.55, att: 0.009, dec: 0.030, f0: 2600, f1: 1100, rough: 0.6 });
      s.scrape(0.045, 0.06, 0.28, 2600, 1700, 0.8);
    } else {
      s.thump({ a: 0.5, f0: 145, f1: 80, dec: 0.020 }).noise({ a: 0.7, mode: 'bp', f0: 1500 * s.j(0.15), q: 0.8, dec: 0.012 });
      s.noise({ t: 0.004, a: 0.25, mode: 'hp', f0: 4200, dec: 0.007 });
      s.noise({ t: 0.038 * s.j(0.25), a: 0.30, mode: 'bp', f0: 2300 * s.j(0.15), q: 0.8, att: 0.006, dec: 0.015, rough: 0.6 });
    }
  }

  // name -> [duration, builder(s, arg), drive, peak, channels]
  var FX = {
    dry: [0.10, function (s) { s.clack(0, 0.9, 3100, 0.007).clack(0.021, 0.3, 4200, 0.005); }],
    jump: [0.28, function (s) { s.scrape(0, 0.11, 0.5, 700, 1300, 0.7).noise({ a: 0.5, dec: 0.014, f0: 1500, f1: 500 }).thump({ a: 0.4, f0: 120, f1: 80, dec: 0.02 }); }],
    land: [0.36, function (s) {
      s.thump({ a: 1.1, f0: 120, f1: 48, dec: 0.050 }).noise({ a: 0.7, f0: 1900, f1: 450, fd: 0.02, dec: 0.026 });
      s.noise({ t: 0.028, a: 0.5, mode: 'bp', f0: 1500, q: 0.7, dec: 0.022 }).scrape(0.05, 0.10, 0.22, 1700, 900);
    }, 1.3],
    shell: [0.55, function (s) {
      var t = 0, a = 0.8, f = 4300 * s.j(0.12);
      for (var i = 0; i < 4; i++) {
        s.modes(t, a, [[f, 0.022, 1], [f * 1.52, 0.017, 0.7], [f * 2.29, 0.010, 0.45]]).noise({ t: t, a: a * 0.35, mode: 'hp', f0: 5000, dec: 0.002 });
        t += (0.13 - i * 0.032) * s.j(0.25); a *= 0.5;
      }
    }],
    whiz: [0.34, function (s) {
      s.blast(0, 1.1, 0.00016).noise({ a: 0.9, mode: 'hp', f0: 2600, dec: 0.0035 });
      s.noise({ a: 0.35, mode: 'bp', f0: 4600 * s.j(0.1), f1: 1300, fd: 0.045, q: 3, att: 0.004, dec: 0.050 });
      s.noise({ t: 0.004, a: 0.22, f0: 3800, f1: 1200, dec: 0.030 });
    }, 1.3],

    knife_swing: [0.30, function (s) {
      s.noise({ a: 0.7, att: 0.060, dec: 0.040, mode: 'bp', f0: 700, f1: 2700, fd: 0.06, q: 1.5 }).noise({ t: 0.02, a: 0.25, att: 0.05, dec: 0.03, mode: 'bp', f0: 5200, q: 1.2 });
    }],
    knife_hitWall: [0.42, function (s) {
      s.noise({ a: 0.8, dec: 0.006, mode: 'bp', f0: 3600, q: 0.7 }).modes(0, 0.5, [[2350, 0.060, 1], [3710, 0.045, 0.8], [5460, 0.030, 0.6], [1240, 0.03, 0.4]]);
      s.thump({ a: 0.4, f0: 230, f1: 130, dec: 0.018 }).scrape(0.012, 0.07, 0.35, 4200, 2600);
    }],
    knife_hitBody: [0.32, function (s) {
      s.thump({ a: 1, f0: 150, f1: 62, dec: 0.034 }).noise({ a: 0.7, f0: 1700, f1: 380, fd: 0.02, dec: 0.026 });
      s.noise({ t: 0.004, a: 0.5, mode: 'bp', f0: 2900, f1: 900, fd: 0.03, q: 1.4, att: 0.008, dec: 0.026, rough: 0.7 });
    }, 1.4],

    hit_body: [0.20, function (s) {
      s.thump({ a: 1, f0: 185, f1: 78, fd: 0.014, dec: 0.026 }).noise({ a: 0.65, f0: 1500, f1: 420, fd: 0.012, dec: 0.016 });
      s.noise({ a: 0.25, mode: 'bp', f0: 2300, q: 1, dec: 0.006 });
    }, 1.4],
    hit_head: [0.30, function (s) {
      s.blast(0, 0.9, 0.0005).noise({ a: 0.9, mode: 'bp', f0: 1900, f1: 900, fd: 0.02, q: 1.1, dec: 0.013 });
      s.modes(0, 0.35, [[760, 0.016, 1], [1330, 0.012, 0.8]]);
      for (var i = 0; i < 6; i++) s.noise({ t: 0.008 + i * 0.011 * s.j(0.5), a: 0.5 * Math.pow(0.78, i), mode: 'bp', f0: 2600 * s.j(0.4), q: 1.8, dec: 0.004 });
      s.noise({ t: 0.012, a: 0.45, att: 0.012, dec: 0.036, mode: 'bp', f0: 1200, f1: 480, fd: 0.05, q: 1.8, rough: 0.8 });
      s.thump({ a: 0.7, f0: 210, f1: 85, dec: 0.026 });
    }, 1.5],
    hit_helmet: [0.46, function (s) {
      s.noise({ a: 0.7, mode: 'bp', f0: 4200, q: 0.8, dec: 0.003 });
      s.modes(0, 0.5, [[1870, 0.075, 1], [2930, 0.060, 0.85], [4410, 0.038, 0.6], [6250, 0.020, 0.4]]).thump({ a: 0.4, f0: 260, f1: 130, dec: 0.016 });
    }],
    hurt: [0.34, function (s) {
      s.thump({ a: 1.1, f0: 140, f1: 52, dec: 0.050 }).noise({ a: 0.8, f0: 1100, f1: 260, fd: 0.025, dec: 0.034 });
      s.noise({ t: 0.006, a: 0.35, mode: 'bp', f0: 2100, q: 1, dec: 0.012 });
    }, 1.4],
    kill: [0.42, function (s) {
      s.thump({ a: 0.9, f0: 160, f1: 58, dec: 0.040 }).noise({ a: 0.4, f0: 1800, f1: 500, dec: 0.012 });
      s.tone({ t: 0.03, a: 0.30, f: 620, harm: 3, dec: 0.045 }).tone({ t: 0.085, a: 0.30, f: 930, harm: 3, dec: 0.055 });
    }],

    impact_stone: [0.36, function (s) {
      s.blast(0, 0.8, 0.0003).noise({ a: 0.9, mode: 'bp', f0: 2700 * s.j(0.2), f1: 1300, fd: 0.015, q: 0.7, dec: 0.012 });
      s.thump({ a: 0.5, f0: 260, f1: 120, dec: 0.014 });
      for (var i = 0; i < 6; i++) s.noise({ t: 0.03 + s.rnd() * 0.17, a: 0.16 * s.j(0.6), mode: 'bp', f0: 3400 * s.j(0.4), q: 2, dec: 0.003 });
      s.noise({ t: 0.008, a: 0.16, att: 0.015, dec: 0.045, f0: 4200, f1: 1800, rough: 0.6 });
    }, 1.3],
    impact_wood: [0.28, function (s) {
      s.blast(0, 0.6, 0.0006).modes(0, 0.55, [[310, 0.024, 1], [540, 0.019, 0.9], [910, 0.013, 0.6], [1480, 0.008, 0.4]]);
      s.noise({ a: 0.6, f0: 3200, f1: 900, fd: 0.01, dec: 0.011 });
      for (var i = 0; i < 3; i++) s.noise({ t: 0.012 + s.rnd() * 0.05, a: 0.22, mode: 'bp', f0: 2200 * s.j(0.3), q: 2, dec: 0.003 });
    }, 1.3],
    impact_metal: [0.60, function (s) {
      var f = 1500 * s.j(0.22);
      s.blast(0, 0.7, 0.00025).noise({ a: 0.7, mode: 'hp', f0: 3000, dec: 0.004 });
      s.modes(0, 0.42, [[f, 0.085, 1], [f * 1.47, 0.070, 0.8], [f * 2.18, 0.050, 0.7], [f * 3.13, 0.030, 0.5], [f * 0.41, 0.040, 0.5]]);
      s.noise({ t: 0.004, a: 0.16, mode: 'bp', f0: 5200, f1: 2100, fd: 0.09, q: 7, att: 0.01, dec: 0.075 });
    }, 1.2],

    bomb_plant: [1.05, function (s) {
      [0, 0.13, 0.27, 0.40, 0.55].forEach(function (t) { s.clack(t, 0.25, 2300, 0.006).tone({ t: t + 0.006, a: 0.30, f: 1480, harm: 2, hold: 0.045, dec: 0.006 }); });
      s.clack(0.74, 0.8, 1300, 0.018).thump({ t: 0.74, a: 0.6, f0: 150, f1: 70, dec: 0.03 }).tone({ t: 0.80, a: 0.35, f: 1975, harm: 2, hold: 0.10, dec: 0.015 });
    }],
    bomb_beep: [0.24, function (s) { s.tone({ a: 0.7, f: 2150, harm: 3, bright: 1.8, att: 0.002, hold: 0.085, dec: 0.012 }).clack(0, 0.08, 3000, 0.004); }],
    bomb_defuse: [0.80, function (s) {
      s.clack(0, 0.6, 1900, 0.012).scrape(0.05, 0.16, 0.35, 1700, 2600);
      s.clack(0.27, 0.45, 2900, 0.008).clack(0.36, 0.35, 3300, 0.007).scrape(0.42, 0.13, 0.30, 2600, 1800).clack(0.60, 0.5, 2300, 0.010);
    }],
    bomb_defused: [0.80, function (s) {
      s.clack(0, 0.7, 2400, 0.010);
      s.tone({ t: 0.05, a: 0.4, f: 1568, harm: 2, hold: 0.06, dec: 0.02 }).tone({ t: 0.17, a: 0.4, f: 1175, harm: 2, hold: 0.06, dec: 0.02 }).tone({ t: 0.29, a: 0.4, f: 784, harm: 3, hold: 0.12, dec: 0.06 });
    }],
    bomb_explode: [3.4, function (s) {
      for (var c = 0; c < 2; c++) {
        s.c = c;
        s.blast(0, 2.2, 0.004).noise({ a: 1.7, f0: 9000, f1: 380, fd: 0.09, dec: 0.16, dec2: 0.75, mix2: 0.42, rough: 0.35, len: 3.3 });
        s.noise({ t: 0.05, a: 0.9, f0: 210, f1: 75, fd: 0.7, att: 0.05, dec: 0.70, len: 3.2, rough: 0.4 });
        for (var i = 0; i < 18; i++) s.noise({ t: 0.35 + s.rnd() * 1.9, a: 0.20 * s.rnd(), mode: 'bp', f0: 1300 * s.j(0.6), q: 1.5, dec: 0.012 });
        [0.11, 0.24, 0.43].forEach(function (t, k) { s.noise({ t: t * s.j(0.15), a: 0.8 * Math.pow(0.7, k), att: 0.006, dec: 0.07, f0: 1500, f1: 300, fd: 0.06 }); });
        s.thump({ a: 1.9, f0: 95, f1: 27, fd: 0.12, dec: 0.36, att: 0.003 });
      }
    }, 1.9, 0.97, 2],

    round_start: [0.95, function (s) {
      s.noise({ a: 0.35, mode: 'bp', f0: 2100, q: 0.9, att: 0.01, dec: 0.045 }).clack(0, 0.35, 2400, 0.008);
      s.tone({ t: 0.10, a: 0.35, f: 440, harm: 5, hold: 0.09, dec: 0.03 }).tone({ t: 0.27, a: 0.42, f: 659.3, harm: 5, hold: 0.18, dec: 0.08 });
      s.thump({ t: 0.27, a: 0.5, f0: 110, f1: 62, dec: 0.08 });
    }],
    round_win: [2.3, function (s) {
      [[0, 293.7], [0.16, 370], [0.32, 440], [0.48, 587.3]].forEach(function (n) { s.tone({ t: n[0], a: 0.30, f: n[1], harm: 6, att: 0.012, hold: 0.07, dec: 0.12 }); });
      [146.8, 293.7, 370, 440].forEach(function (f) { s.tone({ t: 0.64, a: 0.22, f: f, harm: 6, att: 0.03, hold: 0.35, dec: 0.28 }); });
      s.thump({ a: 0.6, f0: 120, f1: 58, dec: 0.12 }).thump({ t: 0.64, a: 0.8, f0: 120, f1: 50, dec: 0.18 });
    }],
    round_lose: [2.3, function (s) {
      [[0, 349.2], [0.22, 311.1], [0.44, 261.6]].forEach(function (n) { s.tone({ t: n[0], a: 0.30, f: n[1], harm: 5, att: 0.015, hold: 0.10, dec: 0.13 }); });
      [98, 196, 233.1, 293.7].forEach(function (f) { s.tone({ t: 0.70, a: 0.22, f: f, harm: 5, att: 0.04, hold: 0.30, dec: 0.32 }); });
      s.thump({ t: 0.70, a: 0.9, f0: 90, f1: 41, dec: 0.25 });
    }],

    ui_click: [0.07, function (s) { s.clack(0, 0.6, 2700, 0.005); }],
    ui_buy: [0.42, function (s) { s.scrape(0, 0.09, 0.4, 1200, 2300).clack(0.09, 0.8, 1800, 0.014).clack(0.175, 0.55, 2700, 0.010).thump({ t: 0.09, a: 0.4, f0: 170, f1: 90, dec: 0.02 }); }],
    ui_deny: [0.30, function (s) { s.tone({ a: 0.4, f: 174, harm: 7, bright: 1, hold: 0.06, dec: 0.012 }).tone({ t: 0.10, a: 0.4, f: 147, harm: 7, bright: 1, hold: 0.09, dec: 0.02 }); }]
  };

  Object.keys(HAND).forEach(function (cls) {
    var f = HAND[cls][0], w = HAND[cls][1], heavy = cls === 'pistol' ? 0.3 : 0.6 * w;
    FX['reload_out_' + cls] = [0.40, function (s) {
      s.clack(0, 0.7, f * 1.3, 0.009).scrape(0.02, 0.10, 0.45, f * 1.1, f * 0.7).clack(0.13, 0.45, f * 0.8, 0.014);
    }];
    FX['reload_in_' + cls] = [0.42, function (s) {
      s.scrape(0, 0.07, 0.35, f * 0.7, f * 1.2).clack(0.075, 1, f * 0.75, 0.017).clack(0.098, 0.5, f * 1.5, 0.008);
      s.thump({ t: 0.075, a: heavy, f0: 190, f1: 85, dec: 0.022 });
    }, 1.2];
    FX['reload_rack_' + cls] = [0.50, function (s) {
      s.clack(0, 0.6, f, 0.012).scrape(0.01, 0.08, 0.45, f, f * 1.5).clack(0.09, 0.6, f * 0.9, 0.013);
      s.clack(0.175, 1, f * 1.1, 0.017).thump({ t: 0.175, a: heavy, f0: 210, f1: 95, dec: 0.018 });
    }, 1.2];
    FX['draw_' + cls] = [0.44, function (s) {
      s.scrape(0, 0.15, 0.4, 800, 1700, 0.7).clack(0.13, 0.55, f * 0.9, 0.012).clack(0.21, 0.45, f * 1.25, 0.010);
    }];
  });
  FX.draw_knife = [0.38, function (s) { s.scrape(0, 0.14, 0.4, 2600, 5200, 1.5).modes(0.12, 0.22, [[3900, 0.06, 1], [5700, 0.045, 0.7]]); }];
  FX.bolt = [1.0, function (s) {
    s.clack(0, 0.7, 1500, 0.014).scrape(0.05, 0.15, 0.5, 1100, 2000).clack(0.215, 0.85, 1250, 0.018);
    s.scrape(0.40, 0.14, 0.5, 2000, 1150).clack(0.56, 1, 1400, 0.018).thump({ t: 0.56, a: 0.5, f0: 180, f1: 80, dec: 0.022 }).clack(0.67, 0.6, 1900, 0.011);
  }, 1.2];

  // how many variations each effect gets (default 1)
  var VARS = { shell: 3, whiz: 3, impact_stone: 4, impact_wood: 3, impact_metal: 3, hit_body: 3, hit_head: 3, hit_helmet: 2, hurt: 2, knife_swing: 2, land: 2 };
  ['stone', 'wood', 'metal', 'sand'].forEach(function (surf) {
    FX['step_' + surf] = [0.22, function (s) { stepSound(s, surf); }, 1.2];
    VARS['step_' + surf] = 4;
  });

  function varsOf(kind) { return kind.indexOf('shot_') === 0 ? SHOT_VARS : kind.indexOf('tail_') === 0 ? TAIL_VARS : VARS[kind] || 1; }

  // Create the (not yet run) synthesis job for "kind#variation"
  function makeJob(name) {
    var kind = name.split('#')[0], fx;
    if (kind.indexOf('shot_') === 0) return synthShot(name, kind.slice(5));
    if (kind.indexOf('tail_') === 0) return synthTail(name, kind.slice(5));
    fx = FX[kind];
    var s = new Snd(name, fx[0], fx[4] || 1);
    fx[1](s);
    return s.finish(fx[2] || 0, fx[3] || 0.9, 28);
  }

  function allNames() {
    var out = [], ids = Object.keys(GUNS), v;
    function each(prefix, k) { ids.forEach(function (id) { out.push(prefix + id + '#' + k); }); }
    each('shot_', 0); each('tail_', 0);
    Object.keys(FX).forEach(function (k) { if (k !== 'bomb_explode') out.push(k + '#0'); });
    for (v = 1; v < SHOT_VARS; v++) each('shot_', v);
    Object.keys(VARS).forEach(function (k) { for (var i = 1; i < VARS[k]; i++) out.push(k + '#' + i); });
    each('tail_', 1);
    out.push('bomb_explode#0');
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Buffer cache and background rendering                                */
  /* ------------------------------------------------------------------ */

  var ctx = null, bus = null, volNode = null, volume = 0.8, testMode = false;
  var buffers = {}, jobs = {}, queue = null, timer = 0, lastVar = {}, waiting = {}, initAt = -1e9;

  function now() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }

  function store(name, s) {
    var b = ctx.createBuffer(s.ch.length, s.n, SR);
    for (var c = 0; c < s.ch.length; c++) b.getChannelData(c).set(s.ch[c]);
    delete jobs[name];
    buffers[name] = b;
    var cbs = waiting[name];
    delete waiting[name];
    if (cbs) cbs.forEach(function (f) { try { f(); } catch (e) {} });
    return b;
  }

  function pump() {
    timer = 0;
    try {
      var end = now() + SLICE_MS;
      while (queue.length && now() < end) {
        var name = queue[0];
        if (buffers[name]) { queue.shift(); continue; }
        var s = jobs[name] || (jobs[name] = makeJob(name));
        if (s.done()) { store(name, s); queue.shift(); } else s.step();
      }
    } catch (e) { queue.shift(); }
    if (queue.length) timer = setTimeout(pump, 8);
  }

  // Move a pending sound to the head of the queue; cb runs once it is ready
  function promote(kind, cb) {
    var name = kind + '#0';
    if (!queue) queue = [];
    if (queue[0] !== name) queue.unshift(name);
    if (cb) (waiting[name] = waiting[name] || []).push(cb);
    if (!timer) timer = setTimeout(pump, 0);
  }
  function isReady(kind) {
    for (var i = 0; i < varsOf(kind); i++) if (buffers[kind + '#' + i]) return true;
    return false;
  }

  // Random ready variation (not the previous one); synthesised on the spot when none exists yet
  function pick(kind) {
    var n = varsOf(kind), ready = [], i, name;
    for (i = 0; i < n; i++) if (buffers[kind + '#' + i]) ready.push(i);
    if (!ready.length) { name = kind + '#0'; return store(name, (jobs[name] || makeJob(name)).run()); }
    if (ready.length > 1) ready = ready.filter(function (k) { return k !== lastVar[kind]; });
    i = ready[Math.floor(Math.random() * ready.length)];
    lastVar[kind] = i;
    return buffers[kind + '#' + i];
  }

  /* ------------------------------------------------------------------ */
  /* Output graph                                                         */
  /* ------------------------------------------------------------------ */

  function buildGraph(c) {
    ctx = c;
    bus = c.createGain(); bus.gain.value = 0.62;
    var comp = c.createDynamicsCompressor();
    comp.threshold.value = -11; comp.knee.value = 8; comp.ratio.value = 7;
    comp.attack.value = 0.002; comp.release.value = 0.14;
    // Final safety: linear to 0.6, then bends smoothly and can never exceed 0.97
    var pre = c.createGain(), clip = c.createWaveShaper(), N = 4097, curve = new Float32Array(N), R = 4;
    pre.gain.value = 1 / R;
    for (var i = 0; i < N; i++) {
      var x = (i / (N - 1) * 2 - 1) * R, a = Math.abs(x);
      curve[i] = (x < 0 ? -1 : 1) * (a < 0.6 ? a : 0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37));
    }
    clip.curve = curve;
    volNode = c.createGain(); volNode.gain.value = volume;
    bus.connect(comp); comp.connect(pre); pre.connect(clip); clip.connect(volNode); volNode.connect(c.destination);
  }

  function init() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      var c;
      try { c = new AC({ latencyHint: 'interactive' }); } catch (e) { c = new AC(); }
      buildGraph(c);
    }
    initAt = now();
    if (ctx.state !== 'running' && ctx.state !== 'closed' && ctx.resume) {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
    if (!queue) queue = allNames();
    if (queue.length && !timer) timer = setTimeout(pump, 0);
  }

  // Sounds fired while the context sleeps would all burst out on resume, so drop them
  // (except right after init(), where resume is still in flight).
  function awake() { return !!ctx && (testMode || ctx.state === 'running' || now() - initAt < 250); }

  /* ------------------------------------------------------------------ */
  /* Voices                                                               */
  /* ------------------------------------------------------------------ */

  var voices = [], ear = { x: 0, y: 0, z: 0, sin: 0, cos: 1 };

  function killVoice(v, fade, at) {
    var i = voices.indexOf(v), t = Math.max(ctx.currentTime, at || 0);
    if (i >= 0) voices.splice(i, 1);
    if (v.dead) return;
    v.dead = true;
    try {
      v.out.gain.setTargetAtTime(0, t, fade / 4);
      v.srcs.forEach(function (s) { s.stop(t + fade * 1.5); });
    } catch (e) { release(v); }
  }

  function release(v) {
    var i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    v.dead = true;
    v.nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
    v.nodes = [];
  }

  function score(v, t) { return (v.own ? 4 : 0) + v.gain * Math.max(0, Math.min(1, (v.end - t) / (v.end - v.start))); }

  function makePan(p) {
    var n;
    if (ctx.createStereoPanner) { n = ctx.createStereoPanner(); n.pan.value = p; return n; }
    n = ctx.createPanner(); n.panningModel = 'equalpower'; n.rolloffFactor = 0;
    n.setPosition(p, 0, -(1 - Math.abs(p)) - 0.01);
    return n;
  }

  /* parts: [[buffer, gain], ...] played in sync. o: gain, rate, delay, pan, lp, own */
  function play(parts, o) {
    var t = ctx.currentTime, delay = o.delay || 0, rate = o.rate || 1, gain = o.gain;
    if (!(gain > 0.0008)) return null;
    var v = { own: !!o.own, gain: gain, start: t + delay, end: t + delay, nodes: [], srcs: [], dead: false, out: null };
    if (voices.length >= MAX_VOICES) {
      var worst = null, low = Infinity;
      for (var i = 0; i < voices.length; i++) { var sc = score(voices[i], t); if (sc < low) { low = sc; worst = voices[i]; } }
      if (low > gain + (v.own ? 4 : 0)) return null;     // everything playing matters more
      killVoice(worst, 0.012);
    }
    var out = v.out = ctx.createGain(), head = out, tailNode = out, longest = null, longestDur = -1;
    out.gain.value = gain;
    // World sounds are points: fold to mono first, or a stereo part would make the panner sum L+R at the sides
    if (!v.own) { out.channelCount = 1; out.channelCountMode = 'explicit'; }
    v.nodes.push(out);
    if (o.lp && o.lp < 17000) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.3;
      tailNode.connect(f); tailNode = f; v.nodes.push(f);
    }
    if (o.pan) { var p = makePan(o.pan); tailNode.connect(p); tailNode = p; v.nodes.push(p); }
    tailNode.connect(bus);
    parts.forEach(function (part) {
      if (!part[0] || !(part[1] > 0.0008)) return;
      var s = ctx.createBufferSource(), g = head;
      s.buffer = part[0]; s.playbackRate.value = rate;
      if (part[1] !== 1) { g = ctx.createGain(); g.gain.value = part[1]; g.connect(head); v.nodes.push(g); }
      s.connect(g); v.nodes.push(s); v.srcs.push(s);
      var d = part[0].duration / rate;
      if (d > longestDur) { longestDur = d; longest = s; }
      s.start(t + delay);
    });
    if (!longest) { release(v); return null; }
    v.end = v.start + longestDur;
    longest.onended = function () { release(v); };
    voices.push(v);
    return v;
  }

  // Where a world position sits relative to the listener
  function locate(pos) {
    var dx = pos.x - ear.x, dy = (pos.y || 0) - ear.y, dz = pos.z - ear.z;
    var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!isFinite(d)) return null;
    var side = dx * ear.cos - dz * ear.sin, front = -dx * ear.sin - dz * ear.cos;
    var h = Math.sqrt(side * side + front * front) || 1;
    var near = Math.min(1, h / 2);                       // no hard pan for sounds at your feet
    var fc = 700 + 19000 * Math.exp(-d / 32);            // air absorption
    if (front < 0) fc *= 1 + 0.35 * (front / h) * near;  // slightly duller behind you
    return { d: d, pan: side / h * near * 0.85, lp: fc };
  }
  function fall(d, d0) { return 1 / (1 + d / d0); }

  // Fire-and-forget helper. pos null -> 2D. range -> audible limit in metres, d0 -> half distance
  function fx(kind, gain, pos, o) {
    if (!awake()) return;
    o = o || {};
    var opt = { gain: gain, rate: (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (o.vary === undefined ? 0.03 : o.vary)), delay: o.delay || 0, own: !pos };
    if (pos) {
      var L = locate(pos);
      if (!L || (o.range && L.d >= o.range)) return;
      opt.gain *= o.range ? Math.pow(1 - L.d / o.range, 1.5) : fall(L.d, o.d0 || 8);
      if (o.range && o.d0) opt.gain *= fall(L.d, o.d0);
      opt.pan = L.pan; opt.lp = L.lp;
      if (o.sonic) opt.delay += L.d / SPEED_OF_SOUND;
    }
    if (opt.gain <= 0.0008) return;
    // Long cues take 40+ ms to synthesise: during start-up render them in slices and play a moment later
    if (/^(round_|bomb_explode|bomb_plant)/.test(kind) && !isReady(kind)) {
      promote(kind, function () { if (awake()) play([[pick(kind), 1]], opt); });
      return;
    }
    return play([[pick(kind), 1]], opt);
  }

  /* ------------------------------------------------------------------ */
  /* Gunfire                                                              */
  /* ------------------------------------------------------------------ */

  var recent = [];   // last voice of each nearby shooter, so rapid fire replaces its own ring-out

  function shot(id, pos, occluded) {
    if (!awake()) return;
    if (!GUNS.hasOwnProperty(id)) id = 'ak47';
    var g = GUNS[id], t = ctx.currentTime, rate = 1 + (Math.random() * 2 - 1) * 0.025, o, dry = 1, wet = g.tail[0];
    if (!pos) {
      o = { gain: g.own * (0.96 + Math.random() * 0.08), rate: rate, own: true };
    } else {
      var L = locate(pos);
      if (!L) return;
      o = { gain: g.world * 1.15 * fall(L.d, g.d0), rate: rate, pan: L.pan, lp: L.lp, delay: L.d / SPEED_OF_SOUND };
      wet *= 1 + L.d / 45;                               // far shots are mostly their echo
      if (occluded) { o.lp = Math.min(o.lp * 0.35, 1500); o.gain *= 0.62; o.pan *= 0.8; dry = 0.75; wet *= 1.25; }
    }
    var at = t + (o.delay || 0), i, r;
    for (i = recent.length - 1; i >= 0; i--) {
      r = recent[i];
      if (r.v.dead || at - r.at > 1.5) { recent.splice(i, 1); continue; }
      if (r.id !== id || !r.pos !== !pos) continue;
      if (pos && Math.abs(r.pos.x - pos.x) + Math.abs(r.pos.z - pos.z) > 1.5) continue;
      killVoice(r.v, 0.16, at);
      recent.splice(i, 1);
    }
    // The dry shot is always immediate; a tail that is still rendering is hurried up, not waited for
    var tail = null;
    if (isReady('tail_' + id)) tail = pick('tail_' + id); else promote('tail_' + id);
    var v = play([[pick('shot_' + id), dry], [tail, wet]], o);
    if (v) recent.push({ v: v, id: id, at: at, pos: pos ? { x: pos.x, z: pos.z } : null });
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                           */
  /* ------------------------------------------------------------------ */

  function surfaceName(s) {
    if (s === 'wood' || s === 'metal' || s === 'sand') return s;
    return s === 'dirt' || s === 'grass' ? 'sand' : 'stone';
  }
  function oneOf(v, list) { return list.indexOf(v) >= 0 ? v : list[0]; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function gunClass(id) { return CLASS.hasOwnProperty(id) ? CLASS[id] : 'rifle'; }
  function gunRate(id) { return RATE.hasOwnProperty(id) ? RATE[id] : 1; }

  var api = {
    init: init,
    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, num(v, volume)));
      if (volNode) volNode.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
    },
    setListener: function (x, y, z, yaw) {
      ear.x = num(x, ear.x); ear.y = num(y, ear.y); ear.z = num(z, ear.z);
      if (num(yaw, null) !== null) { ear.sin = Math.sin(yaw); ear.cos = Math.cos(yaw); }
    },
    shot: shot,
    dryFire: function () { fx('dry', 0.30); },
    reload: function (id, stage) { fx('reload_' + oneOf(stage, ['out', 'in', 'rack']) + '_' + gunClass(id), 0.34, null, { rate: gunRate(id) }); },
    bolt: function (id) { fx('bolt', 0.36, null, { rate: gunRate(id) }); },
    draw: function (id) { fx(id === 'knife' ? 'draw_knife' : 'draw_' + gunClass(id), 0.24, null, { rate: gunRate(id) }); },
    knife: function (kind) {
      kind = oneOf(kind, ['swing', 'hitWall', 'hitBody']);
      fx('knife_' + kind, kind === 'swing' ? 0.30 : 0.46, null, { vary: 0.05 });
    },
    hit: function (kind) {
      kind = oneOf(kind, ['body', 'head', 'helmet']);
      fx('hit_' + kind, kind === 'body' ? 0.42 : kind === 'head' ? 0.62 : 0.48, null, { vary: 0.04 });
    },
    hurt: function () { fx('hurt', 0.55, null, { vary: 0.05 }); },
    kill: function () { fx('kill', 0.36, null, { vary: 0 }); },
    impact: function (pos, surface) { fx('impact_' + oneOf(surfaceName(surface), ['stone', 'wood', 'metal']), 0.50, pos, { range: 45, d0: 7, vary: 0.10 }); },
    whiz: function (pos) { fx('whiz', 0.55, pos, { range: 30, d0: 6, vary: 0.10 }); },
    shellDrop: function () { fx('shell', 0.075, null, { vary: 0.08, delay: 0.32 + Math.random() * 0.12 }); },
    step: function (pos, vol, surface) {
      fx('step_' + surfaceName(surface), Math.max(0, Math.min(1.5, num(vol, 1))) * (pos ? 0.62 : 0.20), pos, { range: 22, d0: 14, vary: 0.07 });
    },
    land: function (vol) { fx('land', 0.42 * Math.max(0, Math.min(1.5, num(vol, 1))), null, { vary: 0.05 }); },
    jump: function () { fx('jump', 0.16, null, { vary: 0.05 }); },
    bomb: function (kind, pos) {
      kind = oneOf(kind, ['beep', 'plant', 'defuse', 'defused', 'explode']);
      if (kind === 'explode') fx('bomb_explode', pos ? 2.2 : 1.5, pos, { d0: 45, vary: 0.02, sonic: true });
      else fx('bomb_' + kind, kind === 'beep' ? 0.42 : 0.40, pos, kind === 'defuse' ? { range: 28, d0: 12, vary: 0.02 } : { range: 70, d0: 13, vary: 0 });
    },
    round: function (kind) { fx('round_' + oneOf(kind, ['start', 'win', 'lose']), 0.36, null, { vary: 0 }); },
    ui: function (kind) { fx('ui_' + oneOf(kind, ['click', 'buy', 'deny']), 0.26, null, { vary: 0 }); }
  };

  // Audio must never be able to break the game loop
  var pub = {};
  Object.keys(api).forEach(function (k) {
    pub[k] = function () { try { api[k].apply(null, arguments); } catch (e) { pub._lastError = e; } };
  });

  // Diagnostics / tests only
  pub._lastError = null;
  pub._names = allNames;
  pub._synth = function (name) { return makeJob(name); };
  pub._useContext = function (c) { testMode = true; voices = []; recent = []; buildGraph(c); };
  pub._stats = function () { return { voices: voices.length, ready: Object.keys(buffers).length, pending: queue ? queue.length : -1, state: ctx ? ctx.state : 'none' }; };

  root.GameAudio = pub;
})(typeof window !== 'undefined' ? window : globalThis);
