/**
 * ATLAS 3D Model Logo Carousel & Interactive WebGL Sculpture Engine
 * Renders Astryv, Kerovi, Velqor, and Orvynt brand sculptures in real-time PBR 3D
 * with auto-cycling carousel, pointer light tracking, drag-to-orbit, and fallback mode.
 */
(function (window, document) {
  'use strict';

  const MODEL_IDS = ['atlas-astryv', 'atlas-kerovi', 'atlas-velqor', 'atlas-orvynt'];
  const CYCLE_DURATION_MS = 4800;

  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
  const COMPACT_QUERY = '(max-width: 767px), (pointer: coarse)';

  function getLocale() {
    const raw = (document.documentElement.lang || 'zh-CN').toLowerCase();
    if (raw.startsWith('zh-hk')) return 'zh-HK';
    if (raw.startsWith('zh-tw')) return 'zh-TW';
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('ja')) return 'ja';
    if (raw.startsWith('ko')) return 'ko';
    return 'zh-CN';
  }

  const I18N = {
    'zh-CN': {
      live: '3D 轮番展示中',
      paused: '3D 已暂停',
      hint: '移动鼠标追踪光影 · 拖拽 360° 旋转',
      prev: '上一个模型',
      next: '下一个模型',
      play: '开启自动轮番展示',
      pause: '暂停自动轮番展示'
    },
    'zh-HK': {
      live: '3D 輪番展示中',
      paused: '3D 已暫停',
      hint: '移動滑鼠追蹤光影 · 拖曳 360° 旋轉',
      prev: '上一個模型',
      next: '下一個模型',
      play: '開啟自動輪番展示',
      pause: '暫停自動輪番展示'
    },
    'zh-TW': {
      live: '3D 輪番展示中',
      paused: '3D 已暫停',
      hint: '移動滑鼠追蹤光影 · 拖曳 360° 旋轉',
      prev: '上一個模型',
      next: '下一個模型',
      play: '開啟自動輪番展示',
      pause: '暫停自動輪番展示'
    },
    en: {
      live: '3D Carousel Live',
      paused: '3D Paused',
      hint: 'Pointer tracks light · Drag to orbit 360°',
      prev: 'Previous model',
      next: 'Next model',
      play: 'Resume 3D auto-cycle',
      pause: 'Pause 3D auto-cycle'
    },
    ja: {
      live: '3D 自動切替中',
      paused: '3D 一時停止',
      hint: 'ポインター連動光影 · ドラッグで 360° 回転',
      prev: '前のモデル',
      next: '次のモデル',
      play: '自動切替を再開',
      pause: '自動切替を停止'
    },
    ko: {
      live: '3D 자동 순환 중',
      paused: '3D 일시정지',
      hint: '포인터 광원 추적 · 드래그하여 360° 회전',
      prev: '이전 모델',
      next: '다음 모델',
      play: '자동 순환 재생',
      pause: '자동 순환 정지'
    }
  };

  /* ------------------------------------------------------------------------
   * Minimal Column-Major Mat4 & Vector Math
   * ------------------------------------------------------------------------ */
  function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vAdd(a, b, s = 1) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
  function vCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function vNorm(a) {
    const len = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / len, a[1] / len, a[2] / len];
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c += 1) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4RotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  }
  function mat4RotY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  }
  function mat4RotZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }
  function mat4Scale(s) {
    return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
  }
  function mat4Translate(x, y, z) {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  }
  function mat4Perspective(fovDeg, aspect, near, far) {
    const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
    const nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }

  /* ------------------------------------------------------------------------
   * Procedural Sculpted Mesh Builders (Stride = 10 floats: pos3, norm3, mat4)
   * ------------------------------------------------------------------------ */
  function createMeshBuilder() {
    const verts = [];
    const idx = [];
    let count = 0;

    function push(px, py, pz, nx, ny, nz, matId, aux1, aux2, aux3) {
      verts.push(px, py, pz, nx, ny, nz, matId, aux1 || 0, aux2 || 0, aux3 || 0);
      const id = count;
      count += 1;
      return id;
    }

    function addQuad(a, b, c, d) {
      idx.push(a, b, c, a, c, d);
    }

    function addTri(a, b, c) {
      idx.push(a, b, c);
    }

    function addTube(pts, rxFn, ryFn, radialSegs, closed, matId, twistRate = 0, partId = 0) {
      const n = pts.length;
      if (n < 3) return;
      const ringSize = radialSegs + 1;
      const startIndex = count;

      // Compute smooth tangents across all vertices
      const tangents = [];
      for (let i = 0; i < n; i += 1) {
        const prev = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
        const next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
        tangents.push(vNorm(vSub(next, prev)));
      }

      // Parallel Transport (Bishop Frame) eliminates axis-flip seams on closed 3D loops
      const t0 = tangents[0];
      const seed = Math.abs(t0[2]) < 0.85 ? [0, 0, 1] : [0, 1, 0];
      let bVec = vNorm(vCross(t0, seed));
      let nVec = vNorm(vCross(bVec, t0));

      const frames = [{ T: t0, N: nVec, B: bVec }];
      for (let i = 1; i < n; i += 1) {
        const prevT = tangents[i - 1];
        const curT = tangents[i];
        const dot = Math.max(-1, Math.min(1, prevT[0] * curT[0] + prevT[1] * curT[1] + prevT[2] * curT[2]));
        const angle = Math.acos(dot);
        if (angle > 1e-5) {
          const axis = vCross(prevT, curT);
          const axisLen = Math.hypot(axis[0], axis[1], axis[2]);
          if (axisLen > 1e-6) {
            const ax = [axis[0] / axisLen, axis[1] / axisLen, axis[2] / axisLen];
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            const rotVec = (v) => {
              const d = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2];
              const cr = vCross(ax, v);
              return [
                v[0] * c + cr[0] * s + ax[0] * d * (1 - c),
                v[1] * c + cr[1] * s + ax[1] * d * (1 - c),
                v[2] * c + cr[2] * s + ax[2] * d * (1 - c)
              ];
            };
            nVec = vNorm(rotVec(nVec));
          }
        }
        bVec = vNorm(vCross(curT, nVec));
        nVec = vNorm(vCross(bVec, curT));
        frames.push({ T: curT, N: nVec, B: bVec });
      }

      // For closed loops, distribute any holonomy twist evenly so first & last ring align 100%
      let holonomy = 0;
      if (closed) {
        const f0 = frames[0];
        const fLast = frames[n - 1];
        const cosH = f0.N[0] * fLast.N[0] + f0.N[1] * fLast.N[1] + f0.N[2] * fLast.N[2];
        const sinH = f0.B[0] * fLast.N[0] + f0.B[1] * fLast.N[1] + f0.B[2] * fLast.N[2];
        holonomy = Math.atan2(sinH, cosH);
      }

      for (let i = 0; i < n; i += 1) {
        const p = pts[i];
        const u = i / (closed ? n : n - 1);
        const tw = u * twistRate - u * holonomy;
        const cTw = Math.cos(tw), sTw = Math.sin(tw);
        const f = frames[i];
        const N = [
          f.N[0] * cTw + f.B[0] * sTw,
          f.N[1] * cTw + f.B[1] * sTw,
          f.N[2] * cTw + f.B[2] * sTw
        ];
        const B = [
          -f.N[0] * sTw + f.B[0] * cTw,
          -f.N[1] * sTw + f.B[1] * cTw,
          -f.N[2] * sTw + f.B[2] * cTw
        ];

        const rx = typeof rxFn === 'function' ? rxFn(u) : rxFn;
        const ry = typeof ryFn === 'function' ? ryFn(u) : ryFn;

        for (let j = 0; j < ringSize; j += 1) {
          const phi = (j / radialSegs) * Math.PI * 2;
          const cp = Math.cos(phi);
          const sp = Math.sin(phi);
          const pos = vAdd(vAdd(p, N, rx * cp), B, ry * sp);
          const normFull = vNorm([
            N[0] * (cp / Math.max(rx, 0.01)) + B[0] * (sp / Math.max(ry, 0.01)),
            N[1] * (cp / Math.max(rx, 0.01)) + B[1] * (sp / Math.max(ry, 0.01)),
            N[2] * (cp / Math.max(rx, 0.01)) + B[2] * (sp / Math.max(ry, 0.01))
          ]);
          push(pos[0], pos[1], pos[2], normFull[0], normFull[1], normFull[2], matId, u, j / radialSegs, partId);
        }
      }

      const ringCount = closed ? n : n - 1;
      for (let i = 0; i < ringCount; i += 1) {
        const nextRow = (i + 1) % n;
        for (let j = 0; j < radialSegs; j += 1) {
          const a = startIndex + i * ringSize + j;
          const b = startIndex + i * ringSize + j + 1;
          const c = startIndex + nextRow * ringSize + j + 1;
          const d = startIndex + nextRow * ringSize + j;
          addQuad(a, d, c, b);
        }
      }

      if (!closed) {
        // Hemisphere-rounded caps for open sculpted ribbons
        const cap0T = vNorm(vSub(pts[1], pts[0]));
        const c0 = push(pts[0][0] - cap0T[0] * 0.06, pts[0][1] - cap0T[1] * 0.06, pts[0][2] - cap0T[2] * 0.06, -cap0T[0], -cap0T[1], -cap0T[2], matId, 0, 0, partId);
        for (let j = 0; j < radialSegs; j += 1) {
          addTri(c0, startIndex + j + 1, startIndex + j);
        }
        const lastRow = startIndex + (n - 1) * ringSize;
        const cap1T = vNorm(vSub(pts[n - 1], pts[n - 2]));
        const c1 = push(pts[n - 1][0] + cap1T[0] * 0.06, pts[n - 1][1] + cap1T[1] * 0.06, pts[n - 1][2] + cap1T[2] * 0.06, cap1T[0], cap1T[1], cap1T[2], matId, 1, 0, partId);
        for (let j = 0; j < radialSegs; j += 1) {
          addTri(c1, lastRow + j, lastRow + j + 1);
        }
      }
    }

    function addSphere(cx, cy, cz, radius, rings, sectors, matId, partId = 0) {
      const startIndex = count;
      for (let r = 0; r <= rings; r += 1) {
        const theta = (r / rings) * Math.PI;
        const st = Math.sin(theta);
        const ct = Math.cos(theta);
        for (let s = 0; s <= sectors; s += 1) {
          const phi = (s / sectors) * Math.PI * 2;
          const nx = st * Math.cos(phi);
          const ny = ct;
          const nz = st * Math.sin(phi);
          push(cx + radius * nx, cy + radius * ny, cz + radius * nz, nx, ny, nz, matId, r / rings, s / sectors, partId);
        }
      }
      const stride = sectors + 1;
      for (let r = 0; r < rings; r += 1) {
        for (let s = 0; s < sectors; s += 1) {
          const a = startIndex + r * stride + s;
          const b = a + 1;
          const c = startIndex + (r + 1) * stride + s + 1;
          const d = c - 1;
          addQuad(a, b, c, d);
        }
      }
    }

    function addOctahedronGem(scale, matId, partId = 1) {
      const s = scale;
      const faces = [
        [[0, s * 1.35, 0], [s, 0, 0], [0, 0, s]],
        [[0, s * 1.35, 0], [0, 0, s], [-s, 0, 0]],
        [[0, s * 1.35, 0], [-s, 0, 0], [0, 0, -s]],
        [[0, s * 1.35, 0], [0, 0, -s], [s, 0, 0]],
        [[0, -s * 1.35, 0], [0, 0, s], [s, 0, 0]],
        [[0, -s * 1.35, 0], [-s, 0, 0], [0, 0, s]],
        [[0, -s * 1.35, 0], [0, 0, -s], [-s, 0, 0]],
        [[0, -s * 1.35, 0], [s, 0, 0], [0, 0, -s]]
      ];
      faces.forEach(([p0, p1, p2]) => {
        const n = vNorm(vCross(vSub(p1, p0), vSub(p2, p0)));
        const a = push(p0[0], p0[1], p0[2], n[0], n[1], n[2], matId, 0.5, 0.5, partId);
        const b = push(p1[0], p1[1], p1[2], n[0], n[1], n[2], matId, 0.5, 0.5, partId);
        const c = push(p2[0], p2[1], p2[2], n[0], n[1], n[2], matId, 0.5, 0.5, partId);
        addTri(a, b, c);
      });
    }

    return {
      push,
      addQuad,
      addTri,
      addTube,
      addSphere,
      addOctahedronGem,
      build() {
        return {
          vertices: new Float32Array(verts),
          indices: new Uint16Array(idx),
          indexCount: idx.length
        };
      }
    };
  }

  /* ------------------------------------------------------------------------
   * 1) Atlas Astryv: Liquid Titanium Sweeping Arch + Sculpted Inner Fold
   * ------------------------------------------------------------------------ */
  function buildAstryvMesh() {
    const mb = createMeshBuilder();
    const segs = 76;
    const archA = [];
    for (let i = 0; i < segs; i += 1) {
      const u = (i / (segs - 1)) * 2 - 1;
      const x = 1.18 * u;
      const peak = Math.pow(Math.max(0, Math.cos(u * Math.PI * 0.5)), 1.05);
      const y = -0.74 + 1.62 * peak;
      const z = 0.20 * Math.cos(u * Math.PI * 0.5) - 0.14 * u;
      archA.push([x, y, z]);
    }
    mb.addTube(
      archA,
      (u) => 0.14 + 0.12 * Math.sin(u * Math.PI),
      (u) => 0.24 + 0.16 * Math.sin(u * Math.PI),
      28,
      false,
      0,
      Math.PI * 0.38,
      0
    );

    // Sculpted overlapping inner fold arch blending seamlessly into feet
    const innerSegs = 56;
    const archB = [];
    for (let i = 0; i < innerSegs; i += 1) {
      const u = (i / (innerSegs - 1)) * 2 - 1;
      const x = 0.94 * u;
      const peak = Math.pow(Math.max(0, Math.cos(u * Math.PI * 0.5)), 1.25);
      const y = -0.66 + 0.76 * peak;
      const z = -0.06 + 0.24 * Math.cos(u * Math.PI * 0.45);
      archB.push([x, y, z]);
    }
    mb.addTube(
      archB,
      (u) => 0.08 + 0.055 * Math.sin(u * Math.PI),
      (u) => 0.14 + 0.07 * Math.sin(u * Math.PI),
      22,
      false,
      1,
      -Math.PI * 0.24,
      1
    );

    // Subtle basal energy torus flat on the studio plinth below the arch
    const ring = [];
    const rSegs = 72;
    for (let i = 0; i < rSegs; i += 1) {
      const t = (i / rSegs) * Math.PI * 2;
      ring.push([1.36 * Math.cos(t), -0.92, 0.88 * Math.sin(t)]);
    }
    mb.addTube(ring, 0.018, 0.018, 10, true, 2, 0, 2);
    return mb.build();
  }

  /* ------------------------------------------------------------------------
   * 2) Atlas Kerovi: Beveled 4-Point Concave Sapphire Hypocycloid Star
   * ------------------------------------------------------------------------ */
  function buildKeroviMesh() {
    const mb = createMeshBuilder();
    const segs = 96;
    const R = 1.36;
    const exp = 2.75;

    function starPoint(t, rScale) {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const x = Math.sign(c) * Math.pow(Math.abs(c), exp) * R * rScale;
      const y = Math.sign(s) * Math.pow(Math.abs(s), exp) * R * rScale;
      return [x, y];
    }

    // Beveled cross-section profile around the hollow 4-point star loop:
    // 6-point closed cross section -> flat chamfered sapphire facets
    const profile = [
      { r: 1.00, z: 0.04 },   // outer equator front
      { r: 0.78, z: 0.22 },   // front peak ridge
      { r: 0.50, z: 0.07 },   // inner aperture front bevel
      { r: 0.48, z: -0.07 },  // inner aperture back bevel
      { r: 0.78, z: -0.22 },  // back peak ridge
      { r: 1.00, z: -0.04 }   // outer equator back
    ];

    // Emit faceted quad strips for crisp beveled crystal specular reflections
    for (let f = 0; f < profile.length; f += 1) {
      const pA = profile[f];
      const pB = profile[(f + 1) % profile.length];
      const matId = f === 0 || f === 4 ? 1 : f === 2 ? 2 : 0;

      for (let i = 0; i < segs; i += 1) {
        const t0 = (i / segs) * Math.PI * 2;
        const t1 = ((i + 1) / segs) * Math.PI * 2;
        const xy00 = starPoint(t0, pA.r);
        const xy10 = starPoint(t1, pA.r);
        const xy01 = starPoint(t0, pB.r);
        const xy11 = starPoint(t1, pB.r);

        const v00 = [xy00[0], xy00[1], pA.z];
        const v10 = [xy10[0], xy10[1], pA.z];
        const v01 = [xy01[0], xy01[1], pB.z];
        const v11 = [xy11[0], xy11[1], pB.z];

        const n = vNorm(vCross(vSub(v10, v00), vSub(v01, v00)));
        const a = mb.push(v00[0], v00[1], v00[2], n[0], n[1], n[2], matId, i / segs, 0, 0);
        const b = mb.push(v10[0], v10[1], v10[2], n[0], n[1], n[2], matId, (i + 1) / segs, 0, 0);
        const c = mb.push(v11[0], v11[1], v11[2], n[0], n[1], n[2], matId, (i + 1) / segs, 1, 0);
        const d = mb.push(v01[0], v01[1], v01[2], n[0], n[1], n[2], matId, i / segs, 1, 0);
        mb.addQuad(a, b, c, d);
      }
    }

    // Inner levitating octahedral photon prism
    mb.addOctahedronGem(0.28, 2, 1);
    return mb.build();
  }

  /* ------------------------------------------------------------------------
   * 3) Atlas Velqor: Pearlescent Sphere + Canted Elliptical Amethyst Ring
   * ------------------------------------------------------------------------ */
  function buildVelqorMesh() {
    const mb = createMeshBuilder();
    mb.addSphere(0, 0, 0, 0.72, 30, 44, 0, 0);

    const segs = 88;
    const ringPts = [];
    const tilt = mat4Mul(mat4RotZ(-0.42), mat4RotX(1.06));
    function applyM(m, v) {
      return [
        m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
        m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
        m[2] * v[0] + m[6] * v[1] + m[10] * v[2]
      ];
    }

    for (let i = 0; i < segs; i += 1) {
      const t = (i / segs) * Math.PI * 2;
      const raw = [1.46 * Math.cos(t), 1.12 * Math.sin(t), 0];
      ringPts.push(applyM(tilt, raw));
    }
    mb.addTube(
      ringPts,
      (u) => 0.12 + 0.09 * Math.pow(Math.sin(u * Math.PI * 2 + 0.6) * 0.5 + 0.5, 2),
      (u) => 0.045 + 0.03 * Math.cos(u * Math.PI * 2),
      22,
      true,
      1,
      Math.PI * 0.5,
      1
    );

    const haloPts = [];
    const haloTilt = mat4Mul(mat4RotZ(0.24), mat4RotX(-0.96));
    for (let i = 0; i < segs; i += 1) {
      const t = (i / segs) * Math.PI * 2;
      haloPts.push(applyM(haloTilt, [1.56 * Math.cos(t), 1.38 * Math.sin(t), 0]));
    }
    mb.addTube(haloPts, 0.016, 0.016, 10, true, 2, 0, 2);
    return mb.build();
  }

  /* ------------------------------------------------------------------------
   * 4) Atlas Orvynt: Dual Interlocking Champagne Gold & Platinum Mobius Rings
   * ------------------------------------------------------------------------ */
  function buildOrvyntMesh() {
    const mb = createMeshBuilder();
    const segs = 96;

    function applyM(m, v) {
      return [
        m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
        m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
        m[2] * v[0] + m[6] * v[1] + m[10] * v[2]
      ];
    }

    // Ring A: Warm Champagne Gold tilted ribbon with sinusoidal Z weave to interlock cleanly
    const ringAMat = mat4Mul(mat4RotZ(-0.56), mat4RotX(0.62));
    const ringAPts = [];
    for (let i = 0; i < segs; i += 1) {
      const t = (i / segs) * Math.PI * 2;
      const p = [1.34 * Math.cos(t), 0.78 * Math.sin(t), 0.22 * Math.sin(t)];
      ringAPts.push(applyM(ringAMat, p));
    }
    mb.addTube(
      ringAPts,
      (u) => 0.08 + 0.045 * Math.sin(u * Math.PI * 2 + 0.4),
      (u) => 0.14 + 0.065 * Math.sin(u * Math.PI * 2 + 0.4),
      26,
      true,
      1,
      0,
      1
    );

    // Ring B: Cool Brushed Platinum offset slightly back/forward at crossings so meshes clear cleanly
    const ringBMat = mat4Mul(mat4RotZ(0.58), mat4RotX(-0.54));
    const ringBPts = [];
    for (let i = 0; i < segs; i += 1) {
      const t = (i / segs) * Math.PI * 2;
      const p = [1.30 * Math.cos(t), 0.76 * Math.sin(t), -0.22 * Math.sin(t)];
      ringBPts.push(applyM(ringBMat, p));
    }
    mb.addTube(
      ringBPts,
      (u) => 0.072 + 0.04 * Math.cos(u * Math.PI * 2),
      (u) => 0.125 + 0.055 * Math.cos(u * Math.PI * 2),
      26,
      true,
      0,
      0,
      2
    );

    // Delicate inner champagne photon spark
    mb.addSphere(0, 0, 0, 0.13, 18, 28, 2, 0);
    return mb.build();
  }

  /* ------------------------------------------------------------------------
   * WebGL Shader Program (Cook-Torrance GGX PBR + Pointer Tracking Softbox)
   * ------------------------------------------------------------------------ */
  const VERT_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec4 aParams;

    uniform mat4 uViewProj;
    uniform mat4 uPart0;
    uniform mat4 uPart1;
    uniform mat4 uPart2;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec4 vParams;

    void main() {
      mat4 m = aParams.w < 0.5 ? uPart0 : (aParams.w < 1.5 ? uPart1 : uPart2);
      vec4 wPos = m * vec4(aPos, 1.0);
      vWorldPos = wPos.xyz;
      vNormal = normalize(mat3(m[0].xyz, m[1].xyz, m[2].xyz) * aNorm);
      vParams = aParams;
      gl_Position = uViewProj * wPos;
    }
  `;

  const FRAG_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 uCamPos;
    uniform vec2 uPointer;
    uniform float uAlpha;
    uniform float uTime;
    uniform vec3 uColor0;
    uniform vec3 uColor1;
    uniform vec3 uColor2;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec4 vParams;

    const float PI = 3.14159265;

    vec3 studioEnv(vec3 R, float rough) {
      float sharp = mix(24.0, 3.0, rough);
      vec3 col = mix(vec3(0.03, 0.04, 0.07), vec3(0.11, 0.16, 0.25), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
      vec3 topBox = normalize(vec3(-0.25 + uPointer.x * 0.55, 0.88 - uPointer.y * 0.35, 0.45));
      col += vec3(0.95, 0.97, 1.0) * pow(max(dot(R, topBox), 0.0), sharp) * mix(2.8, 0.75, rough);
      vec3 keyRim = normalize(vec3(0.85, 0.28, -0.45));
      col += mix(uColor1, vec3(0.85, 0.92, 1.0), 0.4) * pow(max(dot(R, keyRim), 0.0), sharp * 0.8) * mix(2.0, 0.55, rough);
      vec3 fillRim = normalize(vec3(-0.85, -0.35, 0.42));
      col += uColor2 * pow(max(dot(R, fillRim), 0.0), sharp * 0.6) * mix(1.4, 0.35, rough);
      float horizon = exp(-abs(R.y + 0.05) * mix(12.0, 4.0, rough));
      col += mix(uColor0, uColor1, 0.5) * horizon * 0.32;
      return col;
    }

    float ggxD(float ndh, float r) {
      float a2 = r * r;
      float d = ndh * ndh * (a2 - 1.0) + 1.0;
      return a2 / max(PI * d * d, 0.0001);
    }

    float smithG(float ndv, float ndl, float r) {
      float k = (r + 1.0);
      k = (k * k) * 0.125;
      return (ndv / max(ndv * (1.0 - k) + k, 0.0001)) * (ndl / max(ndl * (1.0 - k) + k, 0.0001));
    }

    void main() {
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      float ndv = max(dot(N, V), 0.001);

      float matId = vParams.x;
      vec3 baseCol = matId < 0.5 ? uColor0 : (matId < 1.5 ? uColor1 : uColor2);
      float metallic = matId > 1.5 ? 0.58 : 0.86;
      float roughness = matId < 0.5 ? 0.22 : (matId < 1.5 ? 0.18 : 0.14);

      vec3 F0 = mix(vec3(0.04), baseCol, metallic);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);

      // Interactive Cursor-Tracking Specular Light
      vec3 L1 = normalize(vec3(uPointer.x * 2.2 + 0.6, -uPointer.y * 1.6 + 1.4, 2.6));
      vec3 H1 = normalize(V + L1);
      float ndl1 = max(dot(N, L1), 0.0);
      float ndh1 = max(dot(N, H1), 0.0);
      float spec1 = (ggxD(ndh1, roughness) * smithG(ndv, ndl1, roughness)) / max(4.0 * ndv * ndl1, 0.001);

      vec3 R = reflect(-V, N);
      vec3 env = studioEnv(R, roughness);
      vec3 kd = (1.0 - F) * (1.0 - metallic);
      vec3 lit = (kd * baseCol * 0.55 + F * env * mix(vec3(1.0), baseCol, 0.45)) + (F * spec1 * 1.75 + kd * baseCol * ndl1) * vec3(1.0, 0.98, 0.95);

      // Subtle chromatic rim highlight & pulsing core radiance
      float fresnelRim = pow(1.0 - ndv, 3.2);
      lit += mix(uColor1, uColor2, 0.5) * fresnelRim * (0.48 + 0.14 * sin(uTime * 1.8));
      if (matId > 1.5) {
        lit += uColor2 * (0.42 + 0.16 * sin(uTime * 2.4));
      }

      // ACES Tone Map + Gamma
      lit = clamp((lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14), 0.0, 1.0);
      lit = pow(max(lit, vec3(0.0)), vec3(1.0 / 2.2));
      gl_FragColor = vec4(lit * uAlpha, uAlpha);
    }
  `;

  const PALETTES = {
    'atlas-astryv': {
      c0: [0.85, 0.90, 0.97],
      c1: [0.46, 0.80, 0.98],
      c2: [0.22, 0.74, 0.97]
    },
    'atlas-kerovi': {
      c0: [0.26, 0.49, 0.98],
      c1: [0.53, 0.47, 0.98],
      c2: [0.49, 0.84, 0.99]
    },
    'atlas-velqor': {
      c0: [0.87, 0.90, 0.98],
      c1: [0.68, 0.42, 0.96],
      c2: [0.56, 0.72, 0.99]
    },
    'atlas-orvynt': {
      c0: [0.85, 0.89, 0.95],
      c1: [0.97, 0.77, 0.38],
      c2: [0.98, 0.86, 0.58]
    }
  };

  function getModelDisplayName(id) {
    if (window.AtlasShowcaseSpec && Array.isArray(window.AtlasShowcaseSpec.models)) {
      const m = window.AtlasShowcaseSpec.models.find((item) => item.id === id);
      if (m) return m.name.replace(/^Atlas\s+/i, '');
    }
    return id.replace('atlas-', '').replace(/^./, (c) => c.toUpperCase());
  }

  function getModelLogoSrc(id) {
    if (window.AtlasShowcaseSpec && Array.isArray(window.AtlasShowcaseSpec.models)) {
      const m = window.AtlasShowcaseSpec.models.find((item) => item.id === id);
      if (m && m.logo) return m.logo;
    }
    return `assets/img/${id}-logo.webp`;
  }

  /* ------------------------------------------------------------------------
   * Mount Interactive 3D Pedestal Inside Each [data-atlas-model-matrix] Section
   * ------------------------------------------------------------------------ */
  function initModel3DStage(matrixRoot) {
    if (!matrixRoot || matrixRoot.dataset.atlasM3dInit === '1') return;
    matrixRoot.dataset.atlasM3dInit = '1';

    const detailPanel = matrixRoot.querySelector('.atlas-g-model-detail');
    if (!detailPanel) return;
    const leftColumn = detailPanel.firstElementChild;
    if (!leftColumn) return;

    const labels = I18N[getLocale()] || I18N['zh-CN'];
    const reducedMotion = window.matchMedia(REDUCED_QUERY);
    const compact = window.matchMedia(COMPACT_QUERY);

    const stage = document.createElement('div');
    stage.className = 'atlas-m3d-stage';
    stage.innerHTML = `
      <div class="atlas-m3d-hud">
        <span class="atlas-m3d-badge">
          <span class="atlas-m3d-badge-dot" aria-hidden="true"></span>
          <span data-m3d-status>${labels.live}</span>
        </span>
        <span class="atlas-m3d-hint">${labels.hint}</span>
      </div>
      <div class="atlas-m3d-viewport" data-m3d-viewport>
        <div class="atlas-m3d-plinth" aria-hidden="true"></div>
        <div class="atlas-m3d-fallback" aria-hidden="true">
          <img src="assets/img/atlas-orvynt-logo.webp" alt="" data-m3d-fallback-img>
        </div>
      </div>
      <div class="atlas-m3d-dock">
        <div class="atlas-m3d-progress-track" aria-hidden="true">
          <div class="atlas-m3d-progress-bar"></div>
        </div>
        <div class="atlas-m3d-pills" role="group" aria-label="3D Model Switcher">
          ${MODEL_IDS.map((id) => `<button type="button" class="atlas-m3d-pill" data-m3d-pick="${id}">${getModelDisplayName(id)}</button>`).join('')}
        </div>
        <div class="atlas-m3d-controls">
          <button type="button" class="atlas-m3d-ctrl" data-m3d-prev aria-label="${labels.prev}" title="${labels.prev}">
            <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <button type="button" class="atlas-m3d-ctrl" data-m3d-play aria-label="${labels.pause}" title="${labels.pause}">
            <svg viewBox="0 0 24 24" data-m3d-play-icon><path d="M9 6v12M15 6v12"/></svg>
          </button>
          <button type="button" class="atlas-m3d-ctrl" data-m3d-next aria-label="${labels.next}" title="${labels.next}">
            <svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </div>
      </div>
    `;

    leftColumn.prepend(stage);
    detailPanel.classList.add('has-m3d-stage');

    const viewport = stage.querySelector('[data-m3d-viewport]');
    const fallbackImg = stage.querySelector('[data-m3d-fallback-img]');
    const statusText = stage.querySelector('[data-m3d-status]');
    const pills = Array.from(stage.querySelectorAll('[data-m3d-pick]'));
    const playBtn = stage.querySelector('[data-m3d-play]');
    const playIcon = stage.querySelector('[data-m3d-play-icon]');
    const prevBtn = stage.querySelector('[data-m3d-prev]');
    const nextBtn = stage.querySelector('[data-m3d-next]');

    let activeModelId = matrixRoot.dataset.activeModel || 'atlas-orvynt';
    let targetModelId = activeModelId;
    let morphProgress = 1;
    let autoPlay = !reducedMotion.matches;
    let pointerPaused = false;
    let dragging = false;
    let cycleElapsed = 0;
    let animElapsed = 0;
    let inView = false;

    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let targetDragYaw = 0;
    let targetDragPitch = 0;

    // Initialize WebGL renderer (optional with CSS 3D fallback)
    const canvas = document.createElement('canvas');
    canvas.className = 'atlas-m3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl', { alpha: true, antialias: true });

    let glReady = false;
    let program = null;
    let uniforms = {};
    let attribs = [];
    const meshBuffers = {};

    if (gl) {
      try {
        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
          return sh;
        };
        const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
        const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
        program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));

        gl.useProgram(program);
        attribs = [['aPos', 3, 0], ['aNorm', 3, 12], ['aParams', 4, 24]]
          .map(([n, c, o]) => ({ loc: gl.getAttribLocation(program, n), c, o }))
          .filter((a) => a.loc >= 0);

        ['uViewProj', 'uPart0', 'uPart1', 'uPart2', 'uCamPos', 'uPointer', 'uAlpha', 'uTime', 'uColor0', 'uColor1', 'uColor2']
          .forEach((u) => { uniforms[u] = gl.getUniformLocation(program, u); });

        const builders = {
          'atlas-astryv': buildAstryvMesh(),
          'atlas-kerovi': buildKeroviMesh(),
          'atlas-velqor': buildVelqorMesh(),
          'atlas-orvynt': buildOrvyntMesh()
        };

        Object.keys(builders).forEach((id) => {
          const geom = builders[id];
          const vbo = gl.createBuffer();
          const ibo = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
          meshBuffers[id] = { vbo, ibo, count: geom.indexCount };
        });

        viewport.appendChild(canvas);
        stage.classList.add('has-webgl');
        glReady = true;
      } catch (err) {
        console.warn('ATLAS Model 3D fallback active:', err);
      }
    }

    function updateUiState() {
      matrixRoot.dataset.activeModel = targetModelId;
      pills.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.m3dPick === targetModelId));
      if (fallbackImg) fallbackImg.src = getModelLogoSrc(targetModelId);
      if (statusText) statusText.textContent = autoPlay && !reducedMotion.matches ? labels.live : labels.paused;
      if (playIcon && playBtn) {
        playIcon.innerHTML = autoPlay
          ? '<path d="M9 6v12M15 6v12"/>'
          : '<polygon points="8 6 19 12 8 18 8 6" fill="currentColor" stroke="none"/>';
        const tip = autoPlay ? labels.pause : labels.play;
        playBtn.setAttribute('aria-label', tip);
        playBtn.setAttribute('title', tip);
      }
    }

    function selectModel(nextId, fromExternal = false) {
      if (!MODEL_IDS.includes(nextId)) return;
      cycleElapsed = 0;
      stage.style.setProperty('--m3d-cycle-progress', '0');
      stage.style.setProperty('--m3d-pill-progress', '0');
      if (nextId !== targetModelId) {
        targetModelId = nextId;
        morphProgress = 0;
      }
      updateUiState();
      if (!fromExternal) {
        const cardBtn = matrixRoot.querySelector(`[data-model-pick="${nextId}"]`);
        if (cardBtn) {
          cardBtn.dispatchEvent(new CustomEvent('atlas:carousel-sync', { detail: { id: nextId }, bubbles: true }));
        }
      }
    }

    function renderFrame() {
      if (!glReady || gl.isContextLost()) return;
      const rect = viewport.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }

      pointerX += (targetPointerX - pointerX) * 0.1;
      pointerY += (targetPointerY - pointerY) * 0.1;
      if (!dragging) {
        targetDragYaw *= 0.94;
        targetDragPitch *= 0.94;
      }
      dragYaw += (targetDragYaw - dragYaw) * 0.14;
      dragPitch += (targetDragPitch - dragPitch) * 0.14;

      if (morphProgress < 1) {
        morphProgress = Math.min(1, morphProgress + 0.085);
        if (morphProgress > 0.45) activeModelId = targetModelId;
      } else {
        activeModelId = targetModelId;
      }

      const easeScale = morphProgress < 0.45
        ? 1 - (morphProgress / 0.45) * 0.55
        : 0.45 + ((morphProgress - 0.45) / 0.55) * 0.55;
      const alpha = morphProgress < 0.45
        ? 1 - (morphProgress / 0.45)
        : (morphProgress - 0.45) / 0.55;
      const spinBurst = (1 - morphProgress) * 1.4;

      const t = reducedMotion.matches ? 0.6 : animElapsed;
      const yaw = t * 0.52 + pointerX * 0.42 + dragYaw + spinBurst;
      const pitch = 0.24 + Math.sin(t * 0.65) * 0.08 + pointerY * 0.28 + dragPitch;
      const rig = mat4Mul(
        mat4Translate(pointerX * 0.06, -pointerY * 0.04 + Math.sin(t * 1.1) * 0.04, 0),
        mat4Mul(mat4Scale(easeScale), mat4Mul(mat4RotX(pitch), mat4RotY(yaw)))
      );

      const m0 = rig;
      const m1 = mat4Mul(rig, mat4RotZ(Math.sin(t * 0.45) * 0.08));
      const m2 = mat4Mul(rig, mat4Mul(mat4RotY(t * 0.36), mat4RotX(0.08 * Math.cos(t * 0.7))));

      const camZ = 4.65;
      const proj = mat4Perspective(33, w / h, 0.4, 20.0);
      const viewProj = mat4Mul(proj, mat4Translate(0, 0, -camZ));

      const buf = meshBuffers[activeModelId];
      const pal = PALETTES[activeModelId] || PALETTES['atlas-orvynt'];

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.ibo);
      attribs.forEach(({ loc, c, o }) => {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, c, gl.FLOAT, false, 40, o);
      });

      gl.uniformMatrix4fv(uniforms.uViewProj, false, viewProj);
      gl.uniformMatrix4fv(uniforms.uPart0, false, m0);
      gl.uniformMatrix4fv(uniforms.uPart1, false, m1);
      gl.uniformMatrix4fv(uniforms.uPart2, false, m2);
      gl.uniform3f(uniforms.uCamPos, 0, 0, camZ);
      gl.uniform2f(uniforms.uPointer, pointerX, pointerY);
      gl.uniform1f(uniforms.uAlpha, Math.max(0.02, Math.min(1, alpha)));
      gl.uniform1f(uniforms.uTime, t);
      gl.uniform3fv(uniforms.uColor0, pal.c0);
      gl.uniform3fv(uniforms.uColor1, pal.c1);
      gl.uniform3fv(uniforms.uColor2, pal.c2);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, buf.count, gl.UNSIGNED_SHORT, 0);
    }

    // Track pointer smoothly across the entire model showcase card
    matrixRoot.addEventListener('pointermove', (e) => {
      if (reducedMotion.matches || compact.matches) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        targetPointerX = Math.max(-1.25, Math.min(1.25, (nx - 0.5) * 2));
        targetPointerY = Math.max(-1.25, Math.min(1.25, (ny - 0.5) * 2));
        stage.style.setProperty('--m3d-spot-x', `${(nx * 100).toFixed(1)}%`);
        stage.style.setProperty('--m3d-spot-y', `${(ny * 100).toFixed(1)}%`);
        stage.style.setProperty('--m3d-rx', `${(-targetPointerY * 14).toFixed(2)}deg`);
        stage.style.setProperty('--m3d-ry', `${(targetPointerX * 16).toFixed(2)}deg`);
      }
      if (dragging) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        targetDragYaw += dx * 0.011;
        targetDragPitch = Math.max(-0.9, Math.min(0.9, targetDragPitch + dy * 0.01));
      }
    }, { passive: true });

    stage.addEventListener('pointerenter', () => { pointerPaused = true; }, { passive: true });
    stage.addEventListener('pointerleave', () => {
      pointerPaused = false;
      targetPointerX = 0;
      targetPointerY = 0;
      stage.style.setProperty('--m3d-rx', '0deg');
      stage.style.setProperty('--m3d-ry', '0deg');
    }, { passive: true });

    viewport.addEventListener('pointerdown', (e) => {
      if (reducedMotion.matches) return;
      dragging = true;
      pointerPaused = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      viewport.classList.add('is-dragging');
      if (viewport.setPointerCapture) {
        try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      pointerPaused = false;
      viewport.classList.remove('is-dragging');
      if (viewport.releasePointerCapture && e.pointerId != null) {
        try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);

    pills.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectModel(btn.dataset.m3dPick);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const idx = MODEL_IDS.indexOf(targetModelId);
        const nextId = MODEL_IDS[(idx - 1 + MODEL_IDS.length) % MODEL_IDS.length];
        selectModel(nextId);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const idx = MODEL_IDS.indexOf(targetModelId);
        const nextId = MODEL_IDS[(idx + 1) % MODEL_IDS.length];
        selectModel(nextId);
      });
    }
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        autoPlay = !autoPlay;
        updateUiState();
      });
    }

    // Sync when user clicks one of the 4 top model cards
    matrixRoot.addEventListener('atlas:model-selected', (e) => {
      const nextId = e.detail && e.detail.id;
      if (nextId) selectModel(nextId, true);
    });

    let rafId = 0;
    let lastNow = 0;

    function loop(now) {
      rafId = 0;
      if (!inView || document.hidden) return;
      const dt = lastNow ? Math.min(now - lastNow, 50) : 16;
      lastNow = now;
      animElapsed += dt / 1000;

      if (autoPlay && !pointerPaused && !dragging && !reducedMotion.matches) {
        cycleElapsed += dt;
        const pct = Math.min(1, cycleElapsed / CYCLE_DURATION_MS);
        const pctStr = pct.toFixed(4);
        stage.style.setProperty('--m3d-cycle-progress', pctStr);
        stage.style.setProperty('--m3d-pill-progress', pctStr);
        if (cycleElapsed >= CYCLE_DURATION_MS) {
          const idx = MODEL_IDS.indexOf(targetModelId);
          const nextId = MODEL_IDS[(idx + 1) % MODEL_IDS.length];
          selectModel(nextId);
        }
      }

      renderFrame();
      if (!reducedMotion.matches) {
        rafId = window.requestAnimationFrame(loop);
      }
    }

    function startLoop() {
      if (rafId || !inView || document.hidden) return;
      lastNow = 0;
      if (reducedMotion.matches) {
        renderFrame();
        return;
      }
      rafId = window.requestAnimationFrame(loop);
    }

    function stopLoop() {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      lastNow = 0;
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView) {
          renderFrame();
          startLoop();
        } else {
          stopLoop();
        }
      }, { rootMargin: '120px' });
      io.observe(stage);
    } else {
      inView = true;
      startLoop();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopLoop(); else startLoop();
    });
    if (reducedMotion.addEventListener) {
      reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) {
          autoPlay = false;
          stopLoop();
          renderFrame();
        } else {
          autoPlay = true;
          startLoop();
        }
        updateUiState();
      });
    }

    updateUiState();
    renderFrame();
  }

  function initAll() {
    document.querySelectorAll('[data-atlas-model-matrix]').forEach(initModel3DStage);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll, { once: true });
  } else {
    initAll();
  }
})(window, document);
