/* GameWorld: static collision world (triangles in a uniform XZ grid).
 * Metres, y up. Box worlds and mesh worlds share one engine.
 *
 * Character = upright cylinder. On the ground the lowest STEP metres of the
 * cylinder ignore obstacles (they become steps); feet height comes from a
 * support probe. Every accepted position is penetration free, and a substep is
 * much shorter than the radius, so the axis can never cross a wall.
 */
(function (root) {
  'use strict';

  var STEP = 0.455;        // 0.45 + tolerance (18 GoldSrc units = 0.45 m)
  var AIR_LIP = 0.05;      // airborne feet may clear a lip this much higher
  var WALK_NY = 0.7;       // cos(45.57deg)
  var FLAT_NY = 0.995;     // flat enough to be supported by the whole disc
  var SUP_INSET = 0.02;    // support disc is a bit smaller than the body
  var PEN_EPS = 0.004;     // penetration tolerated as "touching"
  var SKIN = 0.001;
  var MAX_SUB = 0.1;       // max horizontal metres per substep
  var MAX_SUB_Y = 0.2;

  function World(tris, kinds, solids, bounds) {
    var n = Math.floor(tris.length / 9), i, k, m = 0;
    var T = new Float64Array(n * 9);       // ax ay az, e1, e2
    var N = new Float64Array(n * 3);       // geometric normal (by winding)
    var yLo = new Float64Array(n), yHi = new Float64Array(n);
    var K = new Array(n);
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (i = 0; i < n; i++) {
      var o = i * 9;
      var ax = tris[o], ay = tris[o + 1], az = tris[o + 2];
      var ux = tris[o + 3] - ax, uy = tris[o + 4] - ay, uz = tris[o + 5] - az;
      var vx = tris[o + 6] - ax, vy = tris[o + 7] - ay, vz = tris[o + 8] - az;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (!(l > 1e-7)) continue;           // degenerate or NaN
      var q = m * 9;
      T[q] = ax; T[q + 1] = ay; T[q + 2] = az;
      T[q + 3] = ux; T[q + 4] = uy; T[q + 5] = uz;
      T[q + 6] = vx; T[q + 7] = vy; T[q + 8] = vz;
      N[m * 3] = nx / l; N[m * 3 + 1] = ny / l; N[m * 3 + 2] = nz / l;
      yLo[m] = Math.min(ay, ay + uy, ay + vy); yHi[m] = Math.max(ay, ay + uy, ay + vy);
      K[m] = kinds && kinds[i] !== undefined ? kinds[i] : (Math.abs(ny / l) > WALK_NY ? 'ground' : 'wall');
      minX = Math.min(minX, ax, ax + ux, ax + vx); maxX = Math.max(maxX, ax, ax + ux, ax + vx);
      minZ = Math.min(minZ, az, az + uz, az + vz); maxZ = Math.max(maxZ, az, az + uz, az + vz);
      minY = Math.min(minY, yLo[m]); maxY = Math.max(maxY, yHi[m]);
      m++;
    }
    this.count = m; this.T = T; this.N = N; this.yLo = yLo; this.yHi = yHi; this.kinds = K;
    this.solids = solids || null;
    this.bounds = { minX: minX, maxX: maxX, minY: minY, maxY: maxY, minZ: minZ, maxZ: maxZ };
    if (bounds) for (k in bounds) if (typeof bounds[k] === 'number') this.bounds[k] = bounds[k];

    // ---- grid (CSR layout) ----
    var cs = Math.max(1, Math.sqrt((maxX - minX) * (maxZ - minZ) / 8000));
    this.cs = cs; this.gx = minX - 0.01; this.gz = minZ - 0.01;
    var W = this.gw = Math.max(1, Math.ceil((maxX - this.gx + 0.01) / cs));
    var H = this.gh = Math.max(1, Math.ceil((maxZ - this.gz + 0.01) / cs));
    var cnt = new Int32Array(W * H + 1), self = this;
    function each(fn) {
      for (var t = 0; t < m; t++) {
        var p = t * 9, x0 = T[p], z0 = T[p + 2], x1 = x0 + T[p + 3], z1 = z0 + T[p + 5], x2 = x0 + T[p + 6], z2 = z0 + T[p + 8];
        var ca = Math.floor((Math.min(x0, x1, x2) - 1e-4 - self.gx) / cs), cb = Math.floor((Math.max(x0, x1, x2) + 1e-4 - self.gx) / cs);
        var ra = Math.floor((Math.min(z0, z1, z2) - 1e-4 - self.gz) / cs), rb = Math.floor((Math.max(z0, z1, z2) + 1e-4 - self.gz) / cs);
        ca = Math.max(0, ca); ra = Math.max(0, ra); cb = Math.min(W - 1, cb); rb = Math.min(H - 1, rb);
        for (var r = ra; r <= rb; r++) for (var c = ca; c <= cb; c++) {
          if ((cb > ca && rb > ra) && !triCell(x0, z0, x1, z1, x2, z2, self.gx + (c + 0.5) * cs, self.gz + (r + 0.5) * cs, cs * 0.5 + 1e-3)) continue;
          fn(r * W + c, t);
        }
      }
    }
    each(function (c) { cnt[c + 1]++; });
    for (i = 0; i < W * H; i++) cnt[i + 1] += cnt[i];
    var items = new Int32Array(cnt[W * H]), fill = cnt.slice();
    each(function (c, t) { items[fill[c]++] = t; });
    this.start = cnt; this.items = items;
    this.stamp = new Int32Array(m); this.tick = 0;
    this.cand = new Int32Array(m); this.nc = 0;
    // scratch
    this.poly = new Float64Array(32); this.poly2 = new Float64Array(32); this.pc = 0;
    this.cx = 0; this.cz = 0;            // closest point result
    this.px = 0; this.pz = 0;            // resolve() result
    this.cnx = new Float64Array(16); this.cnz = new Float64Array(16); this.ncon = 0;
    this._hit = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, kind: null };
  }

  // 2D separating axis test between a triangle and a square cell
  function triCell(x0, z0, x1, z1, x2, z2, cx, cz, h) {
    x0 -= cx; x1 -= cx; x2 -= cx; z0 -= cz; z1 -= cz; z2 -= cz;
    return !(edgeSep(x0, z0, x1, z1, x2, z2, h) || edgeSep(x1, z1, x2, z2, x0, z0, h) || edgeSep(x2, z2, x0, z0, x1, z1, h));
  }
  function edgeSep(ax, az, bx, bz, cx, cz, h) {
    var nx = bz - az, nz = ax - bx, d = nx * ax + nz * az, e = nx * cx + nz * cz;
    var r = h * (Math.abs(nx) + Math.abs(nz));
    return Math.min(d, e) > r || Math.max(d, e) < -r;
  }

  var P = World.prototype;

  // ------------------------------------------------------------------ rays
  // Returns nearest triangle index (or any with anyHit), distance in this._t
  P._cast = function (ox, oy, oz, dx, dy, dz, maxD, anyHit) {
    var cs = this.cs, W = this.gw, H = this.gh, T = this.T, start = this.start, items = this.items, stamp = this.stamp;
    var tk = ++this.tick, best = maxD, bi = -1;
    var x1 = this.gx + W * cs, z1 = this.gz + H * cs, t0 = 0, tEnd = maxD, a, b, s;
    if (dx > 1e-12 || dx < -1e-12) { a = (this.gx - ox) / dx; b = (x1 - ox) / dx; if (a > b) { s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < tEnd) tEnd = b; }
    else if (ox < this.gx || ox > x1) return -1;
    if (dz > 1e-12 || dz < -1e-12) { a = (this.gz - oz) / dz; b = (z1 - oz) / dz; if (a > b) { s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < tEnd) tEnd = b; }
    else if (oz < this.gz || oz > z1) return -1;
    if (!(t0 <= tEnd)) return -1;
    var c = Math.floor((ox + dx * t0 - this.gx) / cs), r = Math.floor((oz + dz * t0 - this.gz) / cs);
    if (c < 0) c = 0; else if (c >= W) c = W - 1;
    if (r < 0) r = 0; else if (r >= H) r = H - 1;
    var sc = dx > 0 ? 1 : -1, sr = dz > 0 ? 1 : -1;
    var ddx = Math.abs(dx) > 1e-12 ? cs / Math.abs(dx) : Infinity, ddz = Math.abs(dz) > 1e-12 ? cs / Math.abs(dz) : Infinity;
    var tx = ddx === Infinity ? Infinity : (this.gx + (c + (sc > 0 ? 1 : 0)) * cs - ox) / dx;
    var tz = ddz === Infinity ? Infinity : (this.gz + (r + (sr > 0 ? 1 : 0)) * cs - oz) / dz;
    for (;;) {
      var cell = r * W + c;
      for (var i = start[cell], e = start[cell + 1]; i < e; i++) {
        var t = items[i];
        if (stamp[t] === tk) continue;
        stamp[t] = tk;
        var o = t * 9;
        var e1x = T[o + 3], e1y = T[o + 4], e1z = T[o + 5], e2x = T[o + 6], e2y = T[o + 7], e2z = T[o + 8];
        var hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
        var det = e1x * hx + e1y * hy + e1z * hz;
        if (det < 1e-12 && det > -1e-12) continue;
        var f = 1 / det, sx = ox - T[o], sy = oy - T[o + 1], sz = oz - T[o + 2];
        var u = f * (sx * hx + sy * hy + sz * hz);
        if (u < -1e-6 || u > 1.000001) continue;
        var qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        var v = f * (dx * qx + dy * qy + dz * qz);
        if (v < -1e-6 || u + v > 1.000001) continue;
        var d = f * (e2x * qx + e2y * qy + e2z * qz);
        if (d >= 0 && d < best) { best = d; bi = t; if (anyHit) { this._t = d; return t; } }
      }
      var next = tx < tz ? tx : tz;
      if (next > best || next > tEnd) break;
      if (tx < tz) { c += sc; tx += ddx; if (c < 0 || c >= W) break; }
      else { r += sr; tz += ddz; if (r < 0 || r >= H) break; }
    }
    this._t = best;
    return bi;
  };

  P.raycast = function (ox, oy, oz, dx, dy, dz, maxDist, out) {
    var t = this._cast(ox, oy, oz, dx, dy, dz, maxDist, false);
    if (t < 0) return false;
    if (out) {
      var d = this._t, nx = this.N[t * 3], ny = this.N[t * 3 + 1], nz = this.N[t * 3 + 2];
      if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; }
      out.dist = d; out.x = ox + dx * d; out.y = oy + dy * d; out.z = oz + dz * d;
      out.nx = nx; out.ny = ny; out.nz = nz; out.kind = this.kinds[t];
    }
    return true;
  };

  P.blocked = function (ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l < 1e-6) return false;
    return this._cast(ax, ay, az, dx / l, dy / l, dz / l, l - 1e-4, true) >= 0;
  };

  P.raycastAll = function (ox, oy, oz, dx, dy, dz, maxDist) {
    var res = [], i, out = [];
    if (this.solids) {
      for (i = 0; i < this.solids.length; i++) solidInterval(this.solids[i], ox, oy, oz, dx, dy, dz, maxDist, res);
      res.sort(function (a, b) { return a.enter - b.enter; });
      var end = -1;
      for (i = 0; i < res.length; i++) {       // make intervals disjoint
        if (res[i].enter < end) res[i].enter = end;
        if (res[i].exit - res[i].enter < 1e-6) continue;
        end = res[i].exit; out.push(res[i]);
      }
      return out;
    }
    // Mesh: walk forward from surface to surface. The exit is the last back
    // surface seen by a ray fired backwards from just before the next entry.
    var pos = 0, h = this._hit, guard = 0;
    while (pos < maxDist && guard++ < 24) {
      var t = this._cast(ox + dx * pos, oy + dy * pos, oz + dz * pos, dx, dy, dz, maxDist - pos, false);
      if (t < 0) break;
      var enter = pos + this._t, facing = this._dot(t, dx, dy, dz), exit = maxDist, p = enter + 0.002;
      if (facing > 0) {                        // leaving a solid whose entry has no face
        out.push({ enter: pos, exit: enter, kind: this.kinds[t] });
        pos = enter + 0.002; continue;
      }
      for (var g = 0; g < 8; g++) {
        var t2 = this._cast(ox + dx * p, oy + dy * p, oz + dz * p, dx, dy, dz, maxDist - p, false);
        if (t2 < 0) break;
        p += this._t;
        if (this._dot(t2, dx, dy, dz) > 0) { exit = p; break; }
        p += 0.002;                            // nested entry (overlapping brush)
      }
      out.push({ enter: enter, exit: exit, kind: this.kinds[t] });
      pos = exit + 0.002;
    }
    return out;
  };
  P._dot = function (t, dx, dy, dz) { return this.N[t * 3] * dx + this.N[t * 3 + 1] * dy + this.N[t * 3 + 2] * dz; };

  // convex solid = list of planes [nx,ny,nz,d] with inside: n.p <= d
  function solidInterval(s, ox, oy, oz, dx, dy, dz, maxD, res) {
    var a = 0, b = maxD, pl = s.planes;
    for (var i = 0; i < pl.length; i += 4) {
      var dn = pl[i] * dx + pl[i + 1] * dy + pl[i + 2] * dz, ds = pl[i + 3] - (pl[i] * ox + pl[i + 1] * oy + pl[i + 2] * oz);
      if (dn < 1e-12 && dn > -1e-12) { if (ds < 0) return; }
      else { var t = ds / dn; if (dn < 0) { if (t > a) a = t; } else if (t < b) b = t; if (a >= b) return; }
    }
    res.push({ enter: a, exit: b, kind: s.kind });
  }
  P._inSolid = function (x, y, z) {
    if (!this.solids) return false;
    for (var i = 0; i < this.solids.length; i++) {
      var pl = this.solids[i].planes, j = 0;
      for (; j < pl.length; j += 4) if (pl[j] * x + pl[j + 1] * y + pl[j + 2] * z > pl[j + 3] - 1e-3) break;
      if (j >= pl.length) return true;
    }
    return false;
  };

  // --------------------------------------------------------------- gather
  P._gather = function (x, z, r, y0, y1) {
    var cs = this.cs, W = this.gw, H = this.gh, n = 0, tk = ++this.tick, T = this.T;
    var ca = Math.max(0, Math.floor((x - r - this.gx) / cs)), cb = Math.min(W - 1, Math.floor((x + r - this.gx) / cs));
    var ra = Math.max(0, Math.floor((z - r - this.gz) / cs)), rb = Math.min(H - 1, Math.floor((z + r - this.gz) / cs));
    for (var q = ra; q <= rb; q++) for (var c = ca; c <= cb; c++) {
      var cell = q * W + c;
      for (var i = this.start[cell], e = this.start[cell + 1]; i < e; i++) {
        var t = this.items[i];
        if (this.stamp[t] === tk) continue;
        this.stamp[t] = tk;
        if (this.yHi[t] < y0 || this.yLo[t] > y1) continue;
        var o = t * 9, ax = T[o] - x, az = T[o + 2] - z, bx = ax + T[o + 3], bz = az + T[o + 5], dx = ax + T[o + 6], dz = az + T[o + 8];
        if ((ax > r && bx > r && dx > r) || (ax < -r && bx < -r && dx < -r) || (az > r && bz > r && dz > r) || (az < -r && bz < -r && dz < -r)) continue;
        this.cand[n++] = t;
      }
    }
    this.nc = n;
  };

  // --------------------------------------------------- triangle vs cylinder
  // Clip triangle to y in [lo,hi], then squared 2D distance of (x,z) to its
  // XZ projection; closest point in cx,cz. Infinity when outside the band.
  P._bandDist = function (t, x, z, lo, hi) {
    if (this.yHi[t] <= lo || this.yLo[t] >= hi) return Infinity;
    var T = this.T, o = t * 9, a = this.poly, b = this.poly2, n = 3;
    a[0] = T[o]; a[1] = T[o + 1]; a[2] = T[o + 2];
    a[3] = a[0] + T[o + 3]; a[4] = a[1] + T[o + 4]; a[5] = a[2] + T[o + 5];
    a[6] = a[0] + T[o + 6]; a[7] = a[1] + T[o + 7]; a[8] = a[2] + T[o + 8];
    var s;
    if (this.yLo[t] < lo) { n = clipY(a, n, b, lo, 1); s = a; a = b; b = s; }
    if (n && this.yHi[t] > hi) { n = clipY(a, n, b, hi, -1); s = a; a = b; b = s; }
    if (!n) return Infinity;
    return this._polyDist(a, n, x, z);
  };
  function clipY(a, n, b, y, sgn) {
    var m = 0;
    for (var i = 0; i < n; i++) {
      var p = i * 3, q = ((i + 1) % n) * 3, d0 = (a[p + 1] - y) * sgn, d1 = (a[q + 1] - y) * sgn;
      if (d0 >= 0) { b[m * 3] = a[p]; b[m * 3 + 1] = a[p + 1]; b[m * 3 + 2] = a[p + 2]; m++; }
      if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) {
        var f = d0 / (d0 - d1);
        b[m * 3] = a[p] + (a[q] - a[p]) * f; b[m * 3 + 1] = y; b[m * 3 + 2] = a[p + 2] + (a[q + 2] - a[p + 2]) * f; m++;
      }
    }
    return m;
  }
  P._polyDist = function (a, n, x, z) {
    var best = Infinity, pos = true, neg = true, area = 0;
    for (var i = 0; i < n; i++) {
      var p = i * 3, q = ((i + 1) % n) * 3, ex = a[q] - a[p], ez = a[q + 2] - a[p + 2], wx = x - a[p], wz = z - a[p + 2];
      var cr = ex * wz - ez * wx;
      if (cr > 1e-9) neg = false; else if (cr < -1e-9) pos = false;
      area += a[p] * a[q + 2] - a[q] * a[p + 2];
      var l = ex * ex + ez * ez, f = l > 1e-14 ? (wx * ex + wz * ez) / l : 0;
      if (f < 0) f = 0; else if (f > 1) f = 1;
      var px = a[p] + ex * f, pz = a[p + 2] + ez * f, d = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d < best) { best = d; this.cx = px; this.cz = pz; }
    }
    if ((pos || neg) && (area > 1e-6 || area < -1e-6)) { this.cx = x; this.cz = z; return 0; }
    return best;
  };

  // Deepest-first push-out. Obstacles: steep tris in [y+low, top], walkable-ish
  // tris in [y+STEP, top]. Contact normals are appended to cnx/cnz.
  // Returns the remaining penetration; position in px,pz.
  P._resolve = function (x, z, y, height, r, low, maxIter) {
    var top = y + height, it = 0, pen, N = this.N;
    for (;;) {
      pen = 0; var bt = -1, bx = 0, bz = 0, bd = 0;
      for (var i = 0; i < this.nc; i++) {
        var t = this.cand[i], ny = N[t * 3 + 1];
        var lo = (ny > WALK_NY || ny < -WALK_NY) ? y + STEP + 0.005 : y + low;
        var d = this._bandDist(t, x, z, lo, top);
        if (d < r * r) {
          d = Math.sqrt(d);
          if (r - d > pen) { pen = r - d; bt = t; bx = this.cx; bz = this.cz; bd = d; }
        }
      }
      if (pen <= PEN_EPS || it++ >= maxIter) break;
      var nx, nz;
      if (bd > 1e-6) { nx = (x - bx) / bd; nz = (z - bz) / bd; }
      else {
        nx = N[bt * 3]; nz = N[bt * 3 + 2];
        var l = Math.sqrt(nx * nx + nz * nz);
        if (l < 0.3) break;                    // squarely under/over a flat surface
        nx /= l; nz /= l;
        if (nx * (this.refX - x) + nz * (this.refZ - z) < 0) { nx = -nx; nz = -nz; }
      }
      x += nx * (pen + SKIN); z += nz * (pen + SKIN);
      if (this.ncon < 16) { this.cnx[this.ncon] = nx; this.cnz[this.ncon] = nz; this.ncon++; }
    }
    this.px = x; this.pz = z;
    return pen;
  };

  // Highest support among gathered tris with loY <= y <= hiY, or -Infinity.
  // Flat tris support the whole disc, sloped ones only the centre; sloped
  // edges are used only if nothing else holds the body.
  P._support = function (x, z, r, loY, hiY, slopeHi) {
    var best = -Infinity, edge = -Infinity, T = this.T, N = this.N, a = this.poly, r2 = r * r;
    for (var i = 0; i < this.nc; i++) {
      var t = this.cand[i], ny = N[t * 3 + 1], any = ny < 0 ? -ny : ny;
      if (any < WALK_NY || this.yHi[t] < loY || this.yLo[t] > Math.max(hiY, slopeHi)) continue;
      var o = t * 9;
      a[0] = T[o]; a[2] = T[o + 2]; a[3] = a[0] + T[o + 3]; a[5] = a[2] + T[o + 5]; a[6] = a[0] + T[o + 6]; a[8] = a[2] + T[o + 8];
      var d = this._polyDist(a, 3, x, z);
      if (d > r2) continue;
      var y = T[o + 1] - (N[t * 3] * (this.cx - T[o]) + N[t * 3 + 2] * (this.cz - T[o + 2])) / ny;
      if (y < loY) continue;
      if (any >= FLAT_NY) { if (y <= hiY && y > best) best = y; }
      else if (d < 1e-6) { if (y <= slopeHi && y > best) best = y; }
      else if (y <= hiY && y > edge) edge = y;
    }
    this.edge = edge;
    return best > -Infinity ? best : edge;
  };

  // ------------------------------------------------------------------ move
  P._clip = function (s) {
    // remove the velocity component into each contact; in a crease keep none
    var i, d;
    for (var pass = 0; pass < 2; pass++)
      for (i = 0; i < this.ncon; i++) {
        d = s.vx * this.cnx[i] + s.vz * this.cnz[i];
        if (d < 0) { s.vx -= d * this.cnx[i]; s.vz -= d * this.cnz[i]; }
      }
    for (i = 0; i < this.ncon; i++)
      if (s.vx * this.cnx[i] + s.vz * this.cnz[i] < -0.02) { s.vx = 0; s.vz = 0; break; }
  };

  P.move = function (s, dt) {
    s.landedSpeed = 0;
    if (!(dt > 0)) return s;
    if (!isFinite(s.vx + s.vy + s.vz)) { s.vx = s.vy = s.vz = 0; }
    var r = s.radius || 0.4, height = s.height || 1.8, sr = r - SUP_INSET;
    var sp = Math.sqrt(s.vx * s.vx + s.vz * s.vz);
    var n = Math.max(1, Math.ceil(sp * dt / MAX_SUB), Math.ceil(Math.abs(s.vy) * dt / MAX_SUB_Y));
    if (n > 64) n = 64;
    var h = dt / n, reach = sp * dt + r + 0.3, dyAll = Math.abs(s.vy) * dt;
    this._gather(s.x, s.z, reach, s.y - dyAll - 1, s.y + height + dyAll + 1);
    var ground = !!s.onGround && s.vy <= 0.01;
    this.refX = s.x; this.refZ = s.z; this.ncon = 0;
    // starting penetration (bad spawn, stood up under a roof...) is tolerated but may only shrink
    var tol = Math.max(PEN_EPS, this._resolve(s.x, s.z, s.y, height, r, ground ? STEP : AIR_LIP, 0));
    if (tol > PEN_EPS) {
      this._unstick(s, r, height, ground);
      tol = Math.max(PEN_EPS, this._resolve(s.x, s.z, s.y, height, r, ground ? STEP : AIR_LIP, 0));
    }

    for (var k = 0; k < n; k++) {
      var x0 = s.x, y0 = s.y, z0 = s.z, vx = s.vx, vz = s.vz, lim = Math.sqrt(vx * vx + vz * vz) * h * 1.6 + 0.06, sup, pen, ok;
      this.refX = x0; this.refZ = z0;
      if (ground) {
        ok = false;
        for (var mode = 0; mode < 2 && !ok; mode++) {   // 0: stepping allowed, 1: low obstacles are walls
          this.ncon = 0;
          // Foot of a sloped surface with a front lip (stair banisters): its
          // side blocks us at this height but not once we stand on its edge.
          if (!mode && this._resolve(x0 + vx * h, z0 + vz * h, y0, height, r, STEP, 0) > PEN_EPS) {
            sup = this._support(x0 + vx * h, z0 + vz * h, sr, y0 - STEP, y0 + STEP, y0 + STEP);
            if (this.edge > sup && this._resolve(x0 + vx * h, z0 + vz * h, this.edge, height, r, STEP, 0) <= PEN_EPS) {
              ok = true; s.x = x0 + vx * h; s.z = z0 + vz * h; s.y = this.edge; break;
            }
          }
          pen = this._resolve(x0 + vx * h, z0 + vz * h, y0, height, r, mode ? AIR_LIP : STEP, 8);
          if (pen > tol || Math.abs(this.px - x0) > lim || Math.abs(this.pz - z0) > lim) continue;
          var hx = this.px, hz = this.pz;
          sup = this._support(hx, hz, sr, y0 - STEP, y0 + (mode ? AIR_LIP : STEP), y0 + (mode ? 0.15 : STEP));
          if (sup === -Infinity) { ok = true; ground = false; s.x = hx; s.z = hz; break; }
          if (this.edge > sup && this.edge <= y0 + AIR_LIP && this._resolve(hx, hz, sup, height, r, STEP, 0) > PEN_EPS) sup = this.edge;
          pen = this._resolve(hx, hz, sup, height, r, STEP, sup > y0 ? 0 : 4);
          if (pen > tol || Math.abs(this.px - x0) > lim || Math.abs(this.pz - z0) > lim) continue;
          ok = true; s.x = this.px; s.z = this.pz; s.y = sup;
        }
        if (this.ncon) this._clip(s);
        if (ground) { s.vy = 0; continue; }
        if (!ok) continue;
        // walked off an edge: fall from here during the rest of this substep
      } else {
        this.ncon = 0;
        pen = this._resolve(x0 + vx * h, z0 + vz * h, y0, height, r, AIR_LIP, 8);
        if (pen <= tol && Math.abs(this.px - x0) <= lim && Math.abs(this.pz - z0) <= lim) { s.x = this.px; s.z = this.pz; }
        if (this.ncon) this._clip(s);
      }
      // ---- vertical ----
      var y1 = s.y + s.vy * h;
      if (s.vy > 0) {
        var c = this._ceil(s.x, s.z, sr, s.y + height - 0.05, y1 + height);
        if (c < y1 + height) { y1 = Math.max(s.y, c - height - 0.002); s.vy = 0; }
        // a slope rising faster than we do
        sup = this._support(s.x, s.z, 0.001, y1, y1, y1 + 0.2);
        if (sup > y1 && this._resolve(s.x, s.z, sup, height, r, STEP, 0) <= tol) { s.y = sup; s.vy = 0; ground = true; continue; }
        if (this._place(s, y1, height, r, tol)) s.y = y1; else s.vy = 0;
      } else {
        sup = this._support(s.x, s.z, sr, y1, s.y + AIR_LIP, s.y + 0.15);
        if (sup > -Infinity) {
          pen = this._resolve(s.x, s.z, sup, height, r, STEP, 3);
          if (pen <= tol) {
            s.landedSpeed = Math.max(s.landedSpeed, -s.vy);
            s.x = this.px; s.z = this.pz; s.y = sup; s.vy = 0; ground = true; continue;
          }
        }
        if (this._place(s, y1, height, r, tol)) s.y = y1;
        else {                                 // wedged between steep faces: rest here
          s.landedSpeed = Math.max(s.landedSpeed, -s.vy); s.vy = 0; ground = true;
        }
      }
    }
    s.onGround = ground;
    return s;
  };

  // body at height y with small lateral corrections allowed
  P._place = function (s, y, height, r, tol) {
    this.ncon = 0;
    var pen = this._resolve(s.x, s.z, y, height, r, AIR_LIP, 6);
    if (pen > tol) return false;
    var dx = this.px - s.x, dz = this.pz - s.z;
    if (dx * dx + dz * dz > 0.09) return false;
    s.x = this.px; s.z = this.pz;
    if (this.ncon) this._clip(s);
    return true;
  };

  P._ceil = function (x, z, r, lo, hi) {
    var best = Infinity, T = this.T, N = this.N, a = this.poly;
    for (var i = 0; i < this.nc; i++) {
      var t = this.cand[i], ny = N[t * 3 + 1];
      if ((ny < WALK_NY && ny > -WALK_NY) || this.yHi[t] < lo || this.yLo[t] > hi) continue;
      var o = t * 9;
      a[0] = T[o]; a[2] = T[o + 2]; a[3] = a[0] + T[o + 3]; a[5] = a[2] + T[o + 5]; a[6] = a[0] + T[o + 6]; a[8] = a[2] + T[o + 8];
      if (this._polyDist(a, 3, x, z) > r * r) continue;
      var y = T[o + 1] - (N[t * 3] * (this.cx - T[o]) + N[t * 3 + 2] * (this.cz - T[o + 2])) / ny;
      if (y >= lo && y < best) best = y;
    }
    return best;
  };

  // started inside something: hop to the nearest free spot not behind a wall
  P._unstick = function (s, r, height, ground) {
    for (var ring = 1; ring <= 8; ring++) for (var a = 0; a < 12; a++) {
      var x = s.x + Math.cos(a * Math.PI / 6) * ring * 0.1, z = s.z + Math.sin(a * Math.PI / 6) * ring * 0.1;
      this._gather(x, z, r + 0.05, s.y - 1, s.y + height + 1);
      if (this._resolve(x, z, s.y, height, r, ground ? STEP : AIR_LIP, 0) > PEN_EPS) continue;
      if (this._inSolid(x, s.y + 0.6, z) || this.blocked(s.x, s.y + height * 0.6, s.z, x, s.y + height * 0.6, z)) continue;
      s.x = x; s.z = z; ring = 99; break;
    }
    var sp = Math.sqrt(s.vx * s.vx + s.vz * s.vz) / 16 + r + 0.3;
    this._gather(s.x, s.z, sp, s.y - 2, s.y + height + 2);
  };

  // --------------------------------------------------------------- queries
  P.supportY = function (x, z, fromY) {
    this._gather(x, z, 0.4, -Infinity, fromY + STEP);
    var y = this._support(x, z, 0.38, -Infinity, fromY + STEP, fromY + STEP);
    return y === -Infinity || this._inSolid(x, y + 0.02, z) ? null : y;
  };
  P.canStand = function (x, y, z, height, radius) {
    var r = radius || 0.4;
    this._gather(x, z, r, y, y + height);
    if (this._resolve(x, z, y, height, r, STEP, 0) > PEN_EPS) return false;
    return !this._inSolid(x, y + STEP + 0.02, z);
  };
  // body at y (feet) with nothing touching above y+lip: used for jump/drop links
  P.fits = function (x, y, z, height, radius, lip) {
    var r = radius || 0.4;
    this._gather(x, z, r, y, y + height);
    return this._resolve(x, z, y, height, r, lip || AIR_LIP, 0) <= PEN_EPS && !this._inSolid(x, y + STEP + 0.02, z);
  };
  // walkable surface heights exactly at (x,z), highest first (allocates)
  P.layersAt = function (x, z) {
    var out = [], T = this.T, N = this.N, a = this.poly;
    this._gather(x, z, 0.01, -Infinity, Infinity);
    for (var i = 0; i < this.nc; i++) {
      var t = this.cand[i], ny = N[t * 3 + 1], o = t * 9;
      if (ny < WALK_NY && ny > -WALK_NY) continue;
      a[0] = T[o]; a[2] = T[o + 2]; a[3] = a[0] + T[o + 3]; a[5] = a[2] + T[o + 5]; a[6] = a[0] + T[o + 6]; a[8] = a[2] + T[o + 8];
      if (this._polyDist(a, 3, x, z) > 1e-8) continue;
      out.push(T[o + 1] - (N[t * 3] * (x - T[o]) + N[t * 3 + 2] * (z - T[o + 2])) / ny);
    }
    return out.sort(function (p, q) { return q - p; });
  };

  // ---------------------------------------------------------- constructors
  function quad(out, kinds, kind, a, b, c, d) {
    out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    kinds.push(kind, kind);
  }
  function hexa(out, kinds, kind, x0, x1, z0, z1, yb, y00, y11) {
    // bottom yb, top y00 at z0 and y11 at z1; faces wound outwards
    var A = [x0, yb, z0], B = [x1, yb, z0], C = [x1, yb, z1], D = [x0, yb, z1];
    var E = [x0, y00, z0], F = [x1, y00, z0], G = [x1, y11, z1], H = [x0, y11, z1];
    quad(out, kinds, kind, E, H, G, F); quad(out, kinds, kind, A, B, C, D);
    quad(out, kinds, kind, A, E, F, B); quad(out, kinds, kind, D, C, G, H);
    quad(out, kinds, kind, A, D, H, E); quad(out, kinds, kind, B, F, G, C);
  }

  function createBoxWorld(boxes, ramps, bounds) {
    var out = [], kinds = [], solids = [], i, b = bounds || {};
    var x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (i = 0; i < boxes.length; i++) {
      var q = boxes[i], k = q.kind || 'wall';
      hexa(out, kinds, k, q.minX, q.maxX, q.minZ, q.maxZ, q.minY, q.maxY, q.maxY);
      solids.push({ kind: k, planes: [1, 0, 0, q.maxX, -1, 0, 0, -q.minX, 0, 1, 0, q.maxY, 0, -1, 0, -q.minY, 0, 0, 1, q.maxZ, 0, 0, -1, -q.minZ] });
      x0 = Math.min(x0, q.minX); x1 = Math.max(x1, q.maxX); z0 = Math.min(z0, q.minZ); z1 = Math.max(z1, q.maxZ);
    }
    for (i = 0; ramps && i < ramps.length; i++) {
      var r = ramps[i], g = (r.yBack - r.yFront) / (r.maxZ - r.minZ), rk = r.kind || 'ramp';
      hexa(out, kinds, rk, r.minX, r.maxX, r.minZ, r.maxZ, 0, r.yBack, r.yFront);
      // top: y + g*z <= yBack + g*minZ
      solids.push({ kind: rk, planes: [1, 0, 0, r.maxX, -1, 0, 0, -r.minX, 0, 1, g, r.yBack + g * r.minZ, 0, -1, 0, 0, 0, 0, 1, r.maxZ, 0, 0, -1, -r.minZ] });
      x0 = Math.min(x0, r.minX); x1 = Math.max(x1, r.maxX); z0 = Math.min(z0, r.minZ); z1 = Math.max(z1, r.maxZ);
    }
    if (b.minX !== undefined) { x0 = Math.min(x0, b.minX); x1 = Math.max(x1, b.maxX); z0 = Math.min(z0, b.minZ); z1 = Math.max(z1, b.maxZ); }
    if (!(x0 < x1)) { x0 = z0 = -50; x1 = z1 = 50; }
    quad(out, kinds, 'ground', [x0 - 2, 0, z0 - 2], [x0 - 2, 0, z1 + 2], [x1 + 2, 0, z1 + 2], [x1 + 2, 0, z0 - 2]);
    solids.push({ kind: 'ground', planes: [0, 1, 0, 0] });
    return new World(Float64Array.from(out), kinds, solids, bounds);
  }
  function createMeshWorld(tris, kinds, bounds) { return new World(tris, kinds, null, bounds); }

  var api = { createBoxWorld: createBoxWorld, createMeshWorld: createMeshWorld, STEP_HEIGHT: 0.45, version: 1 };
  root.GameWorld = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
