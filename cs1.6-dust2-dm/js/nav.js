/* BotNav: layered grid navigation built from a GameWorld world. */
(function (root) {
  'use strict';

  var STEP = 0.45, DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];

  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  function Nav(world, bounds, o) {
    o = o || {};
    this.world = world;
    this.cs = o.cellSize || 0.6;
    this.radius = o.radius || 0.4;
    this.height = o.height || 1.8;
    this.maxJump = o.maxJump === undefined ? 1.1 : o.maxJump;
    this.maxDrop = o.maxDrop === undefined ? 2.0 : o.maxDrop;
    this.maxY = o.maxY === undefined ? Infinity : o.maxY;    // ignore surfaces above this
    this.seed = o.seed || null;
    this.x0 = bounds.minX; this.z0 = bounds.minZ;
    this.w = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / this.cs));
    this.h = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / this.cs));
    this._p = { from: 0, to: 0 };
  }

  // Generator-like build: returns a function step() -> true when finished
  function builder(nav) {
    var W = nav.w, H = nav.h, cs = nav.cs, wd = nav.world, R = nav.radius, HT = nav.height;
    var X = [], Y = [], Z = [], C = [], cellStart = new Int32Array(W * H + 1);
    var phase = 0, cell = 0, node = 0, n = 0;
    var ef = [], et = [], ek = [];           // edge from/to/kind(0 walk,1 jump,2 drop)
    // sub-cell offsets so that narrow doorways still get a node
    var q = cs * 0.25, OFF = [0, 0, q, 0, -q, 0, 0, q, 0, -q, q, q, -q, -q, q, -q, -q, q];

    function sample(c) {
      cellStart[c] = X.length;
      var cx = nav.x0 + (c % W + 0.5) * cs, cz = nav.z0 + (Math.floor(c / W) + 0.5) * cs, first = X.length;
      for (var o = 0; o < 18; o += 2) {
        var x = cx + OFF[o], z = cz + OFF[o + 1], ys = wd.layersAt(x, z);
        for (var i = 0; i < ys.length; i++) {
          if (ys[i] > nav.maxY) continue;
          var dup = false, y;
          y = wd.supportY(x, z, ys[i] - 0.25);          // where move() would rest the feet
          if (y === null || y < ys[i] - 0.05) y = ys[i];
          for (var k = first; k < X.length; k++) if (Math.abs(Y[k] - y) < 0.9) { dup = true; break; }
          if (dup || !wd.canStand(x, y, z, HT, R + 0.01)) continue;
          X.push(x); Y.push(y); Z.push(z); C.push(c);
        }
      }
    }
    function link(a) {
      var c = C[a], cx = c % W, cz = (c - cx) / W;
      for (var d = 0; d < 8; d++) {
        var walked = false;
        for (var k = 1; k <= 3 && !walked; k++) {
          if (k === 3 && (d & 1)) break;
          var nx = cx + DX[d] * k, nz = cz + DZ[d] * k;
          if (nx < 0 || nz < 0 || nx >= W || nz >= H) break;
          var c2 = nz * W + nx;
          for (var b = cellStart[c2]; b < cellStart[c2 + 1]; b++) {
            var dy = Y[b] - Y[a];
            if (k === 1 && Math.abs(dy) <= cs * 1.6 && nav._walk(X[a], Y[a], Z[a], X[b], Y[b], Z[b])) { ef.push(a); et.push(b); ek.push(0); walked = true; }
            else if (dy > 0.2 && dy <= nav.maxJump && hop(b, a)) { ef.push(a); et.push(b); ek.push(1); }
            else if (dy < -0.2 && dy >= -nav.maxDrop && hop(a, b)) { ef.push(a); et.push(b); ek.push(2); }
          }
        }
      }
    }
    // straight flight at the height of the upper node, vertical above the lower one
    function hop(hi, lo) {
      var y = Y[hi], dx = X[lo] - X[hi], dz = Z[lo] - Z[hi], m = Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.2);
      for (var i = 0; i <= m; i++) if (!wd.fits(X[hi] + dx * i / m, y, Z[hi] + dz * i / m, HT, R, 0.06)) return false;
      if (Y[hi] - Y[lo] > 0.9 && !wd.fits(X[lo], (Y[hi] + Y[lo]) / 2, Z[lo], HT, R, 0.06)) return false;
      return true;
    }

    return function step(budget) {
      var t0 = now();
      while (true) {
        for (var it = 0; it < 4; it++) {
          if (phase === 0) {
            if (cell < W * H) sample(cell++);
            else {
              cellStart[W * H] = X.length; n = X.length; phase = 1;
              nav.walkableSampled = n;
            }
          } else if (phase === 1) { if (node < n) link(node++); else phase = 2; }
          else if (phase === 2) { scc(); phase = 3; }
          else if (phase === 3) { compact(); phase = 4; }
          else if (phase === 4) { clearance(); return true; }
        }
        if (budget && now() - t0 > budget) return false;
      }
    };

    var comp, keep;
    function csr(from, to, m) {
      var st = new Int32Array(n + 1), adj = new Int32Array(m), i;
      for (i = 0; i < m; i++) st[from[i] + 1]++;
      for (i = 0; i < n; i++) st[i + 1] += st[i];
      var f = st.slice();
      for (i = 0; i < m; i++) adj[f[from[i]]++] = to[i];
      return { st: st, adj: adj };
    }
    function scc() {                               // iterative Kosaraju
      var m = ef.length, g = csr(ef, et, m), rg = csr(et, ef, m), i;
      var seen = new Uint8Array(n), order = new Int32Array(n), on = 0, stack = new Int32Array(n), ptr = new Int32Array(n);
      for (i = 0; i < n; i++) ptr[i] = g.st[i];
      for (i = 0; i < n; i++) {
        if (seen[i]) continue;
        var sp = 0; stack[sp++] = i; seen[i] = 1;
        while (sp) {
          var v = stack[sp - 1];
          if (ptr[v] < g.st[v + 1]) { var u = g.adj[ptr[v]++]; if (!seen[u]) { seen[u] = 1; stack[sp++] = u; } }
          else { order[on++] = v; sp--; }
        }
      }
      comp = new Int32Array(n).fill(-1);
      var nc = 0, best = -1, bestSize = 0, size;
      for (i = n - 1; i >= 0; i--) {
        var r = order[i];
        if (comp[r] >= 0) continue;
        size = 0; sp = 0; stack[sp++] = r; comp[r] = nc;
        while (sp) {
          v = stack[--sp]; size++;
          for (var e = rg.st[v]; e < rg.st[v + 1]; e++) { u = rg.adj[e]; if (comp[u] < 0) { comp[u] = nc; stack[sp++] = u; } }
        }
        if (size > bestSize) { bestSize = size; best = nc; }
        nc++;
      }
      if (nav.seed) {
        var bd = Infinity;
        for (i = 0; i < n; i++) {
          var dx = X[i] - nav.seed.x, dy = ((nav.seed.y === undefined ? Y[i] : nav.seed.y) - Y[i]) * 2, dz = Z[i] - nav.seed.z, d = dx * dx + dy * dy + dz * dz;
          if (d < bd) { bd = d; best = comp[i]; }
        }
      }
      keep = best;
    }
    function compact() {
      var map = new Int32Array(n).fill(-1), k = 0, i, c;
      for (i = 0; i < n; i++) if (comp[i] === keep) map[i] = k++;
      nav.n = k;
      nav.x = new Float32Array(k); nav.y = new Float32Array(k); nav.z = new Float32Array(k); nav.cell = new Int32Array(k);
      for (i = 0; i < n; i++) if (map[i] >= 0) { nav.x[map[i]] = X[i]; nav.y[map[i]] = Y[i]; nav.z[map[i]] = Z[i]; nav.cell[map[i]] = C[i]; }
      nav.cellStart = new Int32Array(W * H + 1);
      for (i = 0; i < k; i++) nav.cellStart[nav.cell[i] + 1]++;
      for (c = 0; c < W * H; c++) nav.cellStart[c + 1] += nav.cellStart[c];
      var st = nav.eStart = new Int32Array(k + 1), m = 0;
      for (i = 0; i < ef.length; i++) if (map[ef[i]] >= 0 && map[et[i]] >= 0) { st[map[ef[i]] + 1]++; m++; }
      for (i = 0; i < k; i++) st[i + 1] += st[i];
      var f = st.slice(); nav.eTo = new Int32Array(m); nav.eKind = new Uint8Array(m); nav.eLen = new Float32Array(m);
      for (i = 0; i < ef.length; i++) {
        var a = map[ef[i]], b = map[et[i]];
        if (a < 0 || b < 0) continue;
        var e = f[a]++, dx = nav.x[a] - nav.x[b], dy = nav.y[a] - nav.y[b], dz = nav.z[a] - nav.z[b];
        nav.eTo[e] = b; nav.eKind[e] = ek[i];
        nav.eLen[e] = Math.sqrt(dx * dx + dy * dy + dz * dz) + (ek[i] === 1 ? 3 : ek[i] === 2 ? 1 : 0);
      }
      nav.edges = m; X = Y = Z = C = ef = et = ek = comp = null;
    }
    function clearance() {                         // BFS distance (cells) to a wall or ledge
      var k = nav.n, d = nav.clear = new Uint8Array(k).fill(255), qu = new Int32Array(k), a = 0, b = 0, i, e;
      for (i = 0; i < k; i++) {
        var w = 0;
        for (e = nav.eStart[i]; e < nav.eStart[i + 1]; e++) if (nav.eKind[e] === 0) w++;
        if (w < 8) { d[i] = 0; qu[b++] = i; }
      }
      while (a < b) { i = qu[a++]; for (e = nav.eStart[i]; e < nav.eStart[i + 1]; e++) if (d[nav.eTo[e]] === 255) { d[nav.eTo[e]] = d[i] + 1; qu[b++] = nav.eTo[e]; } }
      nav.pen = new Float32Array(k);
      for (i = 0; i < k; i++) nav.pen[i] = d[i] === 0 ? 1.0 : d[i] === 1 ? 0.35 : d[i] === 2 ? 0.1 : 0;
      nav.g = new Float32Array(k); nav.fs = new Float32Array(k); nav.par = new Int32Array(k); nav.parE = new Int32Array(k);
      nav.mark = new Int32Array(k); nav.closed = new Int32Array(k); nav.tick = 0;
      nav.heap = new Int32Array(k + 1); nav.hpos = new Int32Array(k); nav.dang = new Float32Array(k);
      nav.stats = { nodes: k, sampled: nav.walkableSampled, edges: nav.edges, area: k * cs * cs };
      delete nav._p;
    }
  }

  var P = Nav.prototype;

  // Can a body walk the straight line a->b with steps only?
  P._walk = function (ax, ay, az, bx, by, bz) {
    var wd = this.world, dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz), m = Math.max(1, Math.ceil(l / 0.2)), y = ay;
    for (var i = 1; i <= m; i++) {
      var x = ax + dx * i / m, z = az + dz * i / m, s = wd.supportY(x, z, y);
      if (s === null || s < y - STEP - 0.01 || !wd.canStand(x, s, z, this.height, this.radius)) return false;
      y = s;
    }
    return Math.abs(y - by) < 0.25;
  };

  P._nearestNode = function (x, y, z, maxD) {
    var cs = this.cs, cx = Math.floor((x - this.x0) / cs), cz = Math.floor((z - this.z0) / cs), best = -1, bd = maxD * maxD;
    var R = Math.min(Math.ceil(maxD / cs) + 1, this.w + this.h);
    for (var r = 0; r <= R; r++) {
      if (best >= 0 && (r - 1) * cs > Math.sqrt(bd)) break;
      for (var j = -r; j <= r; j++) {
        var zz = cz + j; if (zz < 0 || zz >= this.h) continue;
        var st = (j === -r || j === r) ? 1 : 2 * r;
        for (var i = -r; i <= r; i += st || 1) {
          var xx = cx + i; if (xx < 0 || xx >= this.w) continue;
          var c = zz * this.w + xx;
          for (var n = this.cellStart[c]; n < this.cellStart[c + 1]; n++) {
            var dx = this.x[n] - x, dy = (this.y[n] - y) * 1.5, dz = this.z[n] - z, d = dx * dx + dy * dy + dz * dz;
            if (d < bd) { bd = d; best = n; }
          }
        }
      }
    }
    return best;
  };
  P._pt = function (n, jump) { return { x: this.x[n], y: this.y[n], z: this.z[n], jump: !!jump }; };

  P.nearest = function (p, maxDist) {
    var n = this._nearestNode(p.x, p.y || 0, p.z, maxDist === undefined ? 5 : maxDist);
    return n < 0 ? null : { x: this.x[n], y: this.y[n], z: this.z[n] };
  };
  // every kept node reaches every other, so reachable = both snap to the net
  P.reachable = function (a, b) { return this._nearestNode(a.x, a.y || 0, a.z, 1.5) >= 0 && this._nearestNode(b.x, b.y || 0, b.z, 1.5) >= 0; };

  P.randomPoint = function (rng) {
    rng = rng || Math.random;
    var n = 0;
    for (var i = 0; i < 12; i++) { n = Math.min(this.n - 1, Math.floor(rng() * this.n)); if (this.clear[n] > 0) break; }
    return { x: this.x[n], y: this.y[n], z: this.z[n] };
  };

  // well separated points (greedy farthest-point); fewer than n if they do not fit
  P.spawnPoints = function (n, minSep, rng) {
    var out = [], sep = (minSep || 0) * (minSep || 0), d = new Float32Array(this.n).fill(1e9), i, last;
    if (!this.n) return out;
    last = this._nearestNode(this.randomPoint(rng).x, 0, this.randomPoint(rng).z, 1e4);
    for (i = 0; i < 20 && this.clear[last] < 2; i++) last = Math.floor((rng || Math.random)() * this.n);
    while (out.length < n) {
      out.push({ x: this.x[last], y: this.y[last], z: this.z[last] });
      var best = -1, bd = 0;
      for (i = 0; i < this.n; i++) {
        var dx = this.x[i] - this.x[last], dz = this.z[i] - this.z[last], q = dx * dx + dz * dz;
        if (q < d[i]) d[i] = q;
        if (this.clear[i] >= 2 && d[i] > bd) { bd = d[i]; best = i; }
      }
      if (best < 0 || bd < sep) break;
      last = best;
    }
    return out;
  };

  // nearest (by distance, then farther from the threat) node whose body is hidden
  P.coverNear = function (pos, threat, world, maxDist) {
    world = world || this.world; maxDist = maxDist || 12;
    var cs = this.cs, R = Math.ceil(maxDist / cs), cx = Math.floor((pos.x - this.x0) / cs), cz = Math.floor((pos.z - this.z0) / cs);
    var ty = (threat.eyeY !== undefined ? threat.eyeY : (threat.y || 0) + 1.6), best = -1, tests = 0;
    for (var r = 1; r <= R && best < 0 && tests < 400; r++) {
      var bs = -Infinity;
      for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i += (j === -r || j === r) ? 1 : 2 * r) {
        var xx = cx + i, zz = cz + j;
        if (xx < 0 || zz < 0 || xx >= this.w || zz >= this.h) continue;
        for (var n = this.cellStart[zz * this.w + xx]; n < this.cellStart[zz * this.w + xx + 1]; n++) {
          var x = this.x[n], y = this.y[n], z = this.z[n], dx = x - threat.x, dz = z - threat.z, d = dx * dx + dz * dz;
          if (Math.abs(y - pos.y) > 3 || d < 4) continue;
          tests++;
          if (!world.blocked(threat.x, ty, threat.z, x, y + 1.6, z) || !world.blocked(threat.x, ty, threat.z, x, y + 0.8, z)) continue;
          var l = Math.sqrt(d) || 1, px = -dz / l * 0.35, pz = dx / l * 0.35;    // shoulders too
          if (!world.blocked(threat.x, ty, threat.z, x + px, y + 1.3, z + pz) || !world.blocked(threat.x, ty, threat.z, x - px, y + 1.3, z - pz)) continue;
          if (d > bs) { bs = d; best = n; }
        }
      }
    }
    return best < 0 ? null : { x: this.x[best], y: this.y[best], z: this.z[best] };
  };

  // ------------------------------------------------------------------- A*
  P._astar = function (s, t, danger, noise) {
    var g = this.g, f = this.fs, par = this.par, parE = this.parE, mark = this.mark, closed = this.closed, heap = this.heap, hpos = this.hpos;
    var X = this.x, Y = this.y, Z = this.z, tk = ++this.tick, hn = 0, tx = X[t], ty = Y[t], tz = Z[t], salt = noise ? Math.floor(Math.random() * 1e9) : 0;
    function up(i) { var v = heap[i], fv = f[v]; while (i > 0) { var p = (i - 1) >> 1; if (f[heap[p]] <= fv) break; heap[i] = heap[p]; hpos[heap[i]] = i; i = p; } heap[i] = v; hpos[v] = i; }
    function down(i) {
      var v = heap[i], fv = f[v];
      for (;;) { var c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= fv) break; heap[i] = heap[c]; hpos[heap[i]] = i; i = c; }
      heap[i] = v; hpos[v] = i;
    }
    mark[s] = tk; g[s] = 0; f[s] = 0; par[s] = -1; heap[hn] = s; hpos[s] = hn; hn++;
    while (hn) {
      var u = heap[0]; hn--; if (hn) { heap[0] = heap[hn]; down(0); }
      if (u === t) return true;
      closed[u] = tk;
      for (var e = this.eStart[u], en = this.eStart[u + 1]; e < en; e++) {
        var v = this.eTo[e];
        if (closed[v] === tk) continue;
        var fresh = mark[v] !== tk, w = 1 + this.pen[v];
        if (danger || noise) {
          if (fresh) {
            var extra = danger ? Math.max(0, +danger(X[v], Z[v]) || 0) : 0;
            if (noise) {                      // coherent noise over ~5 m patches
              var h = Math.imul(Math.floor(X[v] / 5) * 73856093 ^ Math.floor(Z[v] / 5) * 19349663 ^ salt, 0x5bd1e995);
              extra += noise * (((h ^ (h >>> 15)) >>> 0) % 1024) / 1024;
            }
            this.dang[v] = extra;
          }
          w += this.dang[v];
        }
        var ng = g[u] + this.eLen[e] * w;
        if (!fresh && ng >= g[v]) continue;
        g[v] = ng; par[v] = u; parE[v] = e;
        var dx = X[v] - tx, dy = Y[v] - ty, dz = Z[v] - tz;
        f[v] = ng + Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (fresh) { mark[v] = tk; heap[hn] = v; hpos[v] = hn; hn++; }
        up(hpos[v]);
      }
    }
    return false;
  };

  // Straight line over the grid: true if every touched cell has a continuous
  // node with clearance >= need (cheap); otherwise fall back to a body sweep.
  P._line = function (a, b, need) {
    var X = this.x, Y = this.y, Z = this.z, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.sqrt(dx * dx + dz * dz);
    var m = Math.max(1, Math.ceil(l / (this.cs * 0.45))), y = Y[a], minC = 255, last = -1;
    for (var i = 1; i <= m; i++) {
      var c = Math.floor((Z[a] + dz * i / m - this.z0) / this.cs) * this.w + Math.floor((X[a] + dx * i / m - this.x0) / this.cs);
      if (c === last) continue;
      last = c;
      var ok = -1;
      for (var n = this.cellStart[c]; n < this.cellStart[c + 1]; n++) if (Math.abs(this.y[n] - y) < 0.75) { ok = n; break; }
      if (ok < 0) return false;
      if (this.clear[ok] < minC) minC = this.clear[ok];
      y = this.y[ok];
    }
    if (Math.abs(y - Y[b]) > 0.3) return false;
    if (minC < need) return false;
    return minC >= 1 || (l < 14 && this._walk(X[a], Y[a], Z[a], X[b], Y[b], Z[b]));
  };

  P.findPath = function (from, to, opts) {
    opts = opts || {};
    var s = this._nearestNode(from.x, from.y || 0, from.z, 6), t = this._nearestNode(to.x, to.y || 0, to.z, 6);
    if (s < 0 || t < 0) return null;
    if (!this._astar(s, t, opts.dangerFn, opts.randomness || 0)) return null;
    var ids = [], kinds = [], n = t;
    while (n >= 0) { ids.push(n); kinds.push(this.par[n] >= 0 ? this.eKind[this.parE[n]] : 0); n = this.par[n]; }
    ids.reverse(); kinds.reverse();
    var out = [], i = 0, N = ids.length;
    out.push(this._pt(s));
    while (i < N - 1) {
      if (kinds[i + 1] !== 0) { i++; out.push(this._pt(ids[i], kinds[i] === 1)); continue; }
      // furthest visible node inside this walking run
      var lim = i + 1; while (lim + 1 < N && kinds[lim + 1] === 0) lim++;
      var good = i + 1, stepN = 2, mc = this.clear[ids[i + 1]], upto = i + 1;
      while (good < lim) {
        var j = Math.min(lim, good + stepN);
        while (upto < j) { upto++; if (this.clear[ids[upto]] < mc) mc = this.clear[ids[upto]]; }
        if (this._line(ids[i], ids[j], opts.dangerFn ? Math.max(mc, 1) : Math.min(mc, 2))) { good = j; stepN = Math.min(16, stepN * 2); }
        else if (stepN > 1) { stepN = stepN >> 1; }
        else break;
      }
      i = good; out.push(this._pt(ids[i]));
    }
    return out;
  };

  function build(world, bounds, opts) { var nav = new Nav(world, bounds, opts), st = builder(nav); while (!st(0)) { } return nav; }
  function buildAsync(world, bounds, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = null; }
    var nav = new Nav(world, bounds, opts), st = builder(nav), cancelled = false;
    (function tick() {
      if (cancelled) return;
      var done;
      try { done = st(6); } catch (e) { if (cb) cb(null, e); return; }
      if (done) { if (cb) cb(nav); } else setTimeout(tick, 0);
    })();
    return { cancel: function () { cancelled = true; } };
  }

  var api = { build: build, buildAsync: buildAsync, version: 1 };
  root.BotNav = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
