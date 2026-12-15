import { matToTRS, sampleVec, sampleQuat, compose, mulColInto } from "./math.js";
function qmul(q, r) {
  return [
    q[0] * r[0] - q[1] * r[1] - q[2] * r[2] - q[3] * r[3],
    q[0] * r[1] + q[1] * r[0] + q[2] * r[3] - q[3] * r[2],
    q[0] * r[2] - q[1] * r[3] + q[2] * r[0] + q[3] * r[1],
    q[0] * r[3] + q[1] * r[2] - q[2] * r[1] + q[3] * r[0]
  ];
}
function gridSample(c, g) {
  const cx = Math.max(0, Math.min(g.cols - 1, g.x)), cy = Math.max(0, Math.min(g.rows - 1, g.y));
  const x0 = Math.floor(cx), y0 = Math.floor(cy), x1 = Math.min(g.cols - 1, x0 + 1), y1 = Math.min(g.rows - 1, y0 + 1), fx = cx - x0, fy = cy - y0;
  const taps = [[y0 * g.cols + x0, (1 - fx) * (1 - fy)], [y0 * g.cols + x1, fx * (1 - fy)], [y1 * g.cols + x0, (1 - fx) * fy], [y1 * g.cols + x1, fx * fy]];
  let t = null, q = null;
  if (c.pos) {
    t = [0, 0, 0];
    for (const [f, w] of taps) {
      if (!w) continue;
      const v = sampleVec(c.pos, f);
      for (let k = 0; k < 3; k++) t[k] += w * v[k];
    }
  }
  if (c.rot) {
    q = [0, 0, 0, 0];
    let ref = null;
    for (const [f, w] of taps) {
      if (!w) continue;
      const v = sampleQuat(c.rot, f);
      if (!ref) ref = v;
      const sgn = ref[0] * v[0] + ref[1] * v[1] + ref[2] * v[2] + ref[3] * v[3] < 0 ? -w : w;
      for (let k = 0; k < 4; k++) q[k] += sgn * v[k];
    }
    const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    q = q.map((v) => v / n);
  }
  return { t, q };
}
class NodeSkeleton {
  n;
  nodes;
  parent;
  world;
  skin;
  worldV;
  skinV;
  rest;
  w64;
  tmp = new Float64Array(16);
  tmp2 = new Float64Array(16);
  constructor(nodes) {
    const n = this.n = nodes.length;
    this.nodes = nodes;
    this.parent = nodes.map((x) => x.helper ? -1 : x.parent);
    this.rest = nodes.map((nd) => matToTRS(nd.local));
    this.world = new Float32Array(16 * n);
    this.skin = new Float32Array(16 * n);
    const view = (a) => Array.from({ length: n }, (_, i) => a.subarray(16 * i, 16 * i + 16));
    this.worldV = view(this.world);
    this.skinV = view(this.skin);
    this.w64 = Array.from({ length: n }, () => new Float64Array(16));
  }
  pose(motion, time, loop) {
    const m = motion && motion.kind === "node" ? motion : null;
    const tickOf = (x) => {
      const d = x.duration, tt = loop ? d > 0 ? (time % d + d) % d : 0 : Math.min(Math.max(time, 0), d);
      return tt * x.tps;
    };
    const tick = m ? tickOf(m) : 0;
    const layers = m?.layers?.length ? m.layers.map((l) => ({ l, tick: l.frame ?? tickOf(l.motion) })) : null;
    let taps = null;
    if (m?.blend?.motions.length) {
      const b = m.blend, cx = Math.max(0, Math.min(b.cols - 1, b.x)), cy = Math.max(0, Math.min(b.rows - 1, b.y));
      const x0 = Math.floor(cx), y0 = Math.floor(cy), x1 = Math.min(b.cols - 1, x0 + 1), y1 = Math.min(b.rows - 1, y0 + 1), fx = cx - x0, fy = cy - y0;
      const d = m.duration, phase = d > 0 ? loop ? (time % d + d) % d / d : Math.min(Math.max(time / d, 0), 1) : 0;
      taps = [];
      for (const [i, w] of [[y0 * b.cols + x0, (1 - fx) * (1 - fy)], [y0 * b.cols + x1, fx * (1 - fy)], [y1 * b.cols + x0, (1 - fx) * fy], [y1 * b.cols + x1, fx * fy]]) {
        const mo = b.motions[i];
        if (!mo || w < 1e-6) continue;
        const prev = taps.find((x) => x.mo === mo);
        if (prev) prev.w += w;
        else taps.push({ mo, w, tick: phase * mo.duration * mo.tps });
      }
    }
    for (let i = 0; i < this.n; i++) {
      const nd = this.nodes[i], ch = m ? m.chan.get(i) : void 0, rest = this.rest[i];
      let L = nd.local;
      if (ch || layers || taps) {
        let t = ch?.pos ? sampleVec(ch.pos, tick) : rest.t, q = ch?.rot ? sampleQuat(ch.rot, tick) : rest.q;
        const s = ch?.scl ? sampleVec(ch.scl, tick) : rest.s;
        let touched = !!ch;
        if (taps) {
          const tt = [0, 0, 0], qq = [0, 0, 0, 0];
          let any = false, ref = null;
          for (const { mo, w, tick: bt } of taps) {
            const c = mo.chan.get(i);
            if (c) any = true;
            const p = c?.pos ? sampleVec(c.pos, bt) : rest.t, r = c?.rot ? sampleQuat(c.rot, bt) : rest.q;
            for (let k = 0; k < 3; k++) tt[k] += p[k] * w;
            ref ??= r;
            const sg = ref[0] * r[0] + ref[1] * r[1] + ref[2] * r[2] + ref[3] * r[3] < 0 ? -w : w;
            for (let k = 0; k < 4; k++) qq[k] += r[k] * sg;
          }
          if (any) {
            const n = Math.hypot(qq[0], qq[1], qq[2], qq[3]) || 1;
            t = tt;
            q = qq.map((v) => v / n);
            touched = true;
          }
        }
        if (layers) for (const { l, tick: lt } of layers) {
          const c = l.motion.chan.get(i);
          if (!c || l.mask && !l.mask.has(i) || l.fill && ch) continue;
          touched = true;
          if (l.grid && !c.add) {
            const g = gridSample(c, l.grid);
            if (g.t) t = g.t;
            if (g.q) q = g.q;
            continue;
          }
          if (c.add) {
            if (c.add.pos) {
              const d = sampleVec(c.add.pos, lt);
              t = [t[0] + d[0], t[1] + d[1], t[2] + d[2]];
            }
            if (c.add.rot) q = qmul(q, sampleQuat(c.add.rot, lt));
          } else {
            if (c.pos) t = sampleVec(c.pos, lt);
            if (c.rot) q = sampleQuat(c.rot, lt);
          }
        }
        if (touched) {
          compose(t, q, s, this.tmp);
          L = this.tmp;
        }
      }
      const W = this.w64[i];
      if (nd.parent < 0) W.set(L);
      else mulColInto(this.w64[nd.parent], L, W);
      this.worldV[i].set(W);
      if (nd.offset) {
        mulColInto(W, nd.offset, this.tmp2);
        this.skinV[i].set(this.tmp2);
      } else this.skinV[i].set(W);
    }
  }
}
export {
  NodeSkeleton
};
//# sourceMappingURL=skeleton.js.map
