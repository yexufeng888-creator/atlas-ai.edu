/* ATLAS CORE: Self-contained WebGL NASA-grade 3D Earth & Deep-Space Spiral Galaxy. */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 767px), (pointer: coarse)');
  const copy = {
    zh: {
      pauseEarth: '暂停地球旋转',
      playEarth: '开启地球旋转',
      pauseCosmos: '暂停星云动画',
      playCosmos: '开启星云动画',
      skip: '跳过开屏'
    },
    en: {
      pauseEarth: 'Pause Earth rotation',
      playEarth: 'Play Earth rotation',
      pauseCosmos: 'Pause galaxy motion',
      playCosmos: 'Play galaxy motion',
      skip: 'Skip intro'
    },
    ja: {
      pauseEarth: '地球の回転を停止',
      playEarth: '地球の回転を再生',
      pauseCosmos: '星雲の動きを停止',
      playCosmos: '星雲の動きを再生',
      skip: 'イントロをスキップ'
    },
    ko: {
      pauseEarth: '지구 회전 일시정지',
      playEarth: '지구 회전 재생',
      pauseCosmos: '은하 움직임 일시정지',
      playCosmos: '은하 움직임 재생',
      skip: '인트로 건너뛰기'
    }
  };
  const language = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  const labels = copy[language] || copy.en;

  function listenToMedia(media, listener) {
    if (media.addEventListener) media.addEventListener('change', listener);
    else if (media.addListener) media.addListener(listener);
  }

  function unlistenToMedia(media, listener) {
    if (media.removeEventListener) media.removeEventListener('change', listener);
    else if (media.removeListener) media.removeListener(listener);
  }

  function buildIntro() {
    if (!document.querySelector('[data-atlas-intro]') || reducedMotion.matches) return;
    try {
      if (window.sessionStorage.getItem('atlas-intro-seen') === '1') return;
      window.sessionStorage.setItem('atlas-intro-seen', '1');
    } catch (_) {
      // Intro continues gracefully when sessionStorage is unavailable.
    }

    const intro = document.createElement('div');
    intro.className = 'atlas-intro';
    intro.setAttribute('role', 'region');
    intro.setAttribute('aria-label', 'ATLAS');
    const assembly = document.createElement('div');
    assembly.className = 'atlas-intro__assembly';
    assembly.setAttribute('aria-hidden', 'true');
    const brand = document.createElement('div');
    brand.className = 'atlas-intro__brand';
    const logo = document.createElement('img');
    logo.src = 'assets/img/atlas-logo.jpg';
    logo.alt = '';
    logo.width = 36;
    logo.height = 36;
    const wordmark = document.createElement('span');
    wordmark.textContent = 'ATLAS';
    brand.append(logo, wordmark);
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'atlas-intro__skip';
    skip.textContent = labels.skip;
    intro.append(assembly, brand, skip);
    document.body.appendChild(intro);

    const media = window.AtlasCoreConfig && window.AtlasCoreConfig.intro;
    if (media && (media.webm || media.mp4) && !compact.matches) {
      const video = document.createElement('video');
      video.className = 'atlas-intro__media';
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.setAttribute('aria-hidden', 'true');
      if (media.poster) video.poster = media.poster;
      [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(([key, type]) => {
        if (!media[key]) return;
        const source = document.createElement('source');
        source.src = media[key];
        source.type = type;
        video.appendChild(source);
      });
      intro.prepend(video);
      video.addEventListener('playing', () => intro.classList.add('has-video'), { once: true });
      video.addEventListener('error', () => { intro.classList.remove('has-video'); video.remove(); }, { once: true });
      const started = video.play();
      if (started && started.catch) started.catch(() => { intro.classList.remove('has-video'); video.remove(); });
    }

    let finished = false;
    const onReducedMotion = () => { if (reducedMotion.matches) finish(); };
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      unlistenToMedia(reducedMotion, onReducedMotion);
      intro.classList.add('is-finished');
      skip.disabled = true;
      window.setTimeout(() => intro.remove(), 180);
    };
    skip.addEventListener('click', finish);
    const timeout = window.setTimeout(finish, compact.matches ? 820 : 2300);
    listenToMedia(reducedMotion, onReducedMotion);
  }

  /* ------------------------------------------------------------------------
   * Column-Major Mat4 & Math Helpers
   * ------------------------------------------------------------------------ */
  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c += 1) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4RotX(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([
      1, 0, 0, 0,
      0, c, s, 0,
      0, -s, c, 0,
      0, 0, 0, 1
    ]);
  }

  function mat4RotY(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([
      c, 0, -s, 0,
      0, 1, 0, 0,
      s, 0, c, 0,
      0, 0, 0, 1
    ]);
  }

  function mat4RotZ(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([
      c, s, 0, 0,
      -s, c, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
  }

  function mat4Translate(x, y, z) {
    return new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      x, y, z, 1
    ]);
  }

  function mat4Scale(s) {
    return new Float32Array([
      s, 0, 0, 0,
      0, s, 0, 0,
      0, 0, s, 0,
      0, 0, 0, 1
    ]);
  }

  function mat4Perspective(fovDeg, aspect, near, far) {
    const fBase = 1 / Math.tan((fovDeg * Math.PI) / 360);
    const f = aspect < 1 ? fBase * aspect : fBase;
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function colour(variable, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim().replace('#', '');
    if (!/^[\da-f]{6}$/i.test(value)) return fallback;
    return [0, 2, 4].map((offset) => Math.pow(parseInt(value.slice(offset, offset + 2), 16) / 255, 2.2));
  }

  /* ------------------------------------------------------------------------
   * Geometry Builders
   * ------------------------------------------------------------------------ */
  function buildSphere(radius, lonSegs, latSegs) {
    const verts = [];
    const indices = [];
    for (let j = 0; j <= latSegs; j += 1) {
      const v = j / latSegs;
      const theta = v * Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let i = 0; i <= lonSegs; i += 1) {
        const u = i / lonSegs;
        const phi = u * Math.PI * 2 - Math.PI;
        const nx = sinT * Math.sin(phi);
        const ny = cosT;
        const nz = sinT * Math.cos(phi);
        verts.push(nx * radius, ny * radius, nz * radius, u, v);
      }
    }
    const stride = lonSegs + 1;
    for (let j = 0; j < latSegs; j += 1) {
      for (let i = 0; i < lonSegs; i += 1) {
        const a = j * stride + i;
        const b = (j + 1) * stride + i;
        const c = (j + 1) * stride + (i + 1);
        const d = j * stride + (i + 1);
        indices.push(a, b, c, a, c, d);
      }
    }
    return {
      vertices: new Float32Array(verts),
      indices: new Uint16Array(indices),
      count: indices.length
    };
  }

  function buildQuad() {
    return new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
       1,  1, 1, 1
    ]);
  }

  function buildOrbitRing(radius, halfWidth, segments) {
    const verts = [];
    const indices = [];
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const a = t * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const rIn = radius - halfWidth;
      const rOut = radius + halfWidth;
      verts.push(c * rIn, 0, s * rIn, t, -1);
      verts.push(c * rOut, 0, s * rOut, t, 1);
    }
    for (let i = 0; i < segments; i += 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
    return {
      vertices: new Float32Array(verts),
      indices: new Uint16Array(indices),
      count: indices.length
    };
  }

  function buildEarthStars(count) {
    const rand = mulberry32(20261206);
    const data = new Float32Array(count * 7);
    for (let i = 0; i < count; i += 1) {
      const o = i * 7;
      const spreadX = (rand() * 2 - 1) * 2.35;
      const spreadY = (rand() * 2 - 1) * 2.25;
      const zDepth = -3.4 + rand() * 2.7;
      const mag = rand();
      data[o] = spreadX;
      data[o + 1] = spreadY;
      data[o + 2] = zDepth;
      data[o + 3] = mag > 0.93 ? 4.2 + rand() * 2.6 : 1.75 + Math.pow(rand(), 1.4) * 2.1;
      data[o + 4] = rand();
      data[o + 5] = rand() * Math.PI * 2;
      data[o + 6] = mag > 0.93 ? 1.45 : 0.62 + mag * 0.72;
    }
    return data;
  }

  function buildCosmosParticles(count) {
    const rand = mulberry32(99041206);
    const data = new Float32Array(count * 7);
    const bulgeCount = Math.floor(count * 0.22);
    const haloCount = Math.floor(count * 0.14);
    const armCount = count - bulgeCount - haloCount;

    const gauss = () => {
      const u1 = Math.max(1e-5, rand());
      const u2 = rand();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };

    for (let i = 0; i < count; i += 1) {
      const o = i * 7;
      if (i < bulgeCount) {
        const r = Math.pow(rand(), 1.65) * 0.46;
        const a = rand() * Math.PI * 2;
        const y = gauss() * 0.08 * Math.exp(-r * 2.2);
        data[o] = r;
        data[o + 1] = a;
        data[o + 2] = y;
        data[o + 3] = 0.04 + 0.08 / (0.28 + r);
        data[o + 4] = 1.3 + rand() * 2.3;
        data[o + 5] = 0.72 + rand() * 0.28;
        data[o + 6] = 0.95;
      } else if (i < bulgeCount + armCount) {
        const arm = i % 4;
        const t = Math.pow(rand(), 0.78);
        const r = 0.14 + t * 1.42;
        const swirl = 3.25 * Math.log(1 + r * 3.4);
        const spread = gauss() * (0.11 + t * 0.24) * (rand() < 0.7 ? 0.65 : 1.35);
        const a = arm * (Math.PI * 0.5) + swirl + spread;
        const y = gauss() * (0.025 + 0.065 * Math.exp(-r * 1.35));
        const giant = rand() > 0.968;
        data[o] = r;
        data[o + 1] = a;
        data[o + 2] = y;
        data[o + 3] = 0.032 + 0.055 / (0.35 + r);
        data[o + 4] = giant ? 3.8 + rand() * 2.6 : 1.0 + Math.pow(rand(), 1.4) * 2.2;
        data[o + 5] = rand() < 0.18 ? 0.85 : rand() * 0.62;
        data[o + 6] = giant ? 1.0 : 0.45 + rand() * 0.45;
      } else {
        const r = 1.45 + rand() * 2.1;
        const a = rand() * Math.PI * 2;
        const y = gauss() * 1.1;
        const giant = rand() > 0.93;
        data[o] = r;
        data[o + 1] = a;
        data[o + 2] = y;
        data[o + 3] = 0.008;
        data[o + 4] = giant ? 3.2 + rand() * 1.8 : 0.9 + rand() * 1.4;
        data[o + 5] = rand();
        data[o + 6] = giant ? 0.92 : 0.35;
      }
    }
    return data;
  }

  /* ------------------------------------------------------------------------
   * GLSL Shaders (WebGL1 ES 1.00 Compliant)
   * ------------------------------------------------------------------------ */
  const GLOBE_VS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec3 aPos;
    attribute vec2 aUv;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec3 vLocalPos;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNorm = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aPos;
      vLocalPos = aPos;
      vUv = aUv;
      gl_Position = uViewProj * wp;
    }
  `;

  // Photorealistic NASA Blue Marble + Normal Relief + Ocean Specular + Cloud Cast Shadow + Black Marble City Lights
  const GLOBE_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D uDayTex;
    uniform sampler2D uSpecTex;
    uniform sampler2D uNormTex;
    uniform sampler2D uLightsTex;
    uniform sampler2D uCloudsTex;
    uniform mat4 uModel;
    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform float uTime;
    uniform vec2 uPointer;

    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec3 vLocalPos;
    varying vec2 vUv;

    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }

    float vnoise3(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
        mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
        f.z
      );
    }

    float ignDither(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5;
    }

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 P = normalize(vLocalPos);
      vec3 N_geom = normalize(vWorldNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);

      // Sample real NASA 2K maps (linearize sRGB albedo for true HDR tonemapping)
      vec3 albedo = pow(texture2D(uDayTex, vUv).rgb, vec3(2.2));
      float waterMask = texture2D(uSpecTex, vUv).r;
      vec3 tangentN = texture2D(uNormTex, vUv).xyz * 2.0 - 1.0;

      // Analytic spherical tangent basis (East tangent, North bitangent)
      vec3 upRef = abs(P.y) < 0.985 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 T_east = normalize(cross(upRef, P));
      vec3 B_north = normalize(cross(P, T_east));

      // Apply mountain terrain bump (damped cleanly on calm ocean surfaces)
      float bumpScale = mix(1.85, 0.12, waterMask);
      vec3 N_mod = normalize(P + (T_east * tangentN.x + B_north * tangentN.y) * bumpScale);
      vec3 N = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * N_mod);

      float ndl = dot(N, L);
      float ndlGeom = dot(N_geom, L);
      float ndv = max(dot(N_geom, V), 0.001);

      // Independent satellite cloud layer shadow offset cast down onto continents & sea (opacity lives strictly in .a!)
      float cloudDrift = uTime * 0.0022;
      vec2 cloudUv = vec2(vUv.x - cloudDrift, vUv.y);
      float cloudRaw = texture2D(uCloudsTex, cloudUv).a;
      float cloudCover = smoothstep(0.06, 0.92, cloudRaw);
      vec2 shadowUv = vec2(cloudUv.x - 0.0042, clamp(cloudUv.y - 0.0018, 0.002, 0.998));
      float shadowRaw = texture2D(uCloudsTex, shadowUv).a;
      float cloudShadow = 1.0 - smoothstep(0.08, 0.92, shadowRaw) * 0.52;

      // Daylight wrapping & sunset terminator scatter
      float dayTerm = smoothstep(-0.14, 0.22, ndlGeom);
      float litNdl = max(ndl, 0.0) * smoothstep(-0.08, 0.10, ndlGeom);
      float terminator = exp(-ndlGeom * ndlGeom * 24.0) * smoothstep(-0.24, 0.16, ndlGeom);
      vec3 sunCol = mix(vec3(1.0, 0.56, 0.26), vec3(1.04, 1.00, 0.96), smoothstep(0.0, 0.36, ndlGeom));

      // Sea-wave GGX solar ocean reflection (masked strictly to water, blocked by clouds)
      float waveNoise = vnoise3(P * 165.0) * 0.55 + vnoise3(P * 320.0) * 0.45;
      vec3 N_sea = normalize(N_geom + (T_east * (waveNoise - 0.5) * 0.08));
      vec3 H = normalize(L + V);
      float ndhSea = max(dot(N_sea, H), 0.0);
      float broadGlint = pow(ndhSea, 48.0) * 0.12;
      float sharpGlint = pow(ndhSea, 220.0) * (0.45 + 0.55 * waveNoise) * 0.58;
      float oceanSpec = (broadGlint + sharpGlint) * waterMask * (1.0 - cloudCover * 0.88) * smoothstep(0.0, 0.25, ndlGeom);

      vec3 ambient = albedo * mix(vec3(0.012, 0.022, 0.052), vec3(0.036, 0.058, 0.110), dayTerm);
      vec3 diffuse = albedo * litNdl * sunCol * 1.54 * cloudShadow;
      vec3 spec = mix(vec3(0.78, 0.90, 1.0), vec3(1.0, 0.78, 0.50), terminator) * oceanSpec;

      // Crisp Black Marble night city lights (strip background slate tint cleanly!)
      float nightMask = smoothstep(0.10, -0.22, ndlGeom);
      vec3 rawLights = texture2D(uLightsTex, vUv).rgb;
      float lightLuma = dot(rawLights, vec3(0.30, 0.59, 0.11));
      float cityStrength = smoothstep(0.16, 0.78, lightLuma);
      float polarMask = smoothstep(0.95, 0.86, abs(P.y));
      vec3 cityLights = pow(max(rawLights, vec3(0.0)), vec3(1.25)) * vec3(1.25, 0.92, 0.58) * cityStrength * nightMask * polarMask * (1.0 - cloudCover * 0.72) * 3.1;

      vec3 planetCol = ambient + diffuse + spec + cityLights;

      // Ground-hugging soft cloud diffuse contribution (primary parallax 3D cloud shell renders above)
      vec3 cloudGlow = mix(vec3(0.72, 0.82, 0.96), vec3(1.0, 1.0, 1.0), smoothstep(0.0, 0.5, ndlGeom)) * max(ndlGeom * 0.85 + 0.10, 0.015);
      cloudGlow += vec3(1.0, 0.48, 0.22) * terminator * 0.55;
      planetCol = mix(planetCol, cloudGlow, cloudCover * 0.35 * (0.20 + 0.80 * dayTerm));

      // Orbital Rayleigh blue atmospheric limb & warm dusk edge
      float sunScatter = smoothstep(-0.28, 0.58, ndlGeom);
      float grazing = pow(1.0 - ndv, 3.6);
      vec3 rayleighCol = mix(vec3(0.08, 0.38, 0.98), vec3(0.40, 0.76, 1.0), pow(1.0 - ndv, 1.7));
      vec3 duskCol = vec3(0.98, 0.40, 0.16) * exp(-ndlGeom * ndlGeom * 20.0) * 0.55;
      planetCol += rayleighCol * grazing * (0.12 + 1.15 * sunScatter) + duskCol * pow(1.0 - ndv, 3.2);
      // Night limb airglow keeps dark edge separated from deep space
      planetCol += vec3(0.035, 0.095, 0.26) * pow(1.0 - ndv, 4.5) * 0.60;

      // Pointer-responsive orbital rim shimmer
      vec3 ptrDir = normalize(vec3(uPointer.x * 0.55, -uPointer.y * 0.55, 0.85));
      planetCol += vec3(0.22, 0.54, 1.0) * pow(max(dot(reflect(-V, N_geom), ptrDir), 0.0), 16.0) * pow(1.0 - ndv, 3.4) * 0.32;

      vec3 srgb = pow(acesFilm(planetCol), vec3(1.0 / 2.2));
      srgb += ignDither(gl_FragCoord.xy) * (0.7 / 255.0);
      gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
    }
  `;

  // Floating 3D Cloud Shell (r = 1.010, creates genuine parallax separation above continents)
  const CLOUD_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D uCloudsTex;
    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    varying vec2 vUv;

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 N = normalize(vWorldNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);

      float cloudDrift = uTime * 0.0022;
      float rawCloud = texture2D(uCloudsTex, vec2(vUv.x - cloudDrift, vUv.y)).a;
      float density = smoothstep(0.05, 0.94, rawCloud);
      if (density <= 0.01) discard;

      float ndl = dot(N, L);
      float ndv = max(dot(N, V), 0.001);
      float dayTerm = smoothstep(-0.18, 0.25, ndl);
      float terminator = exp(-ndl * ndl * 24.0) * smoothstep(-0.26, 0.14, ndl);

      vec3 dayCol = mix(vec3(0.68, 0.80, 0.96), vec3(1.04, 1.05, 1.06), dayTerm);
      vec3 sunsetCol = vec3(1.0, 0.48, 0.22) * terminator * 0.85;
      vec3 cloudCol = dayCol * max(ndl * 0.95 + 0.08, 0.015) + sunsetCol;
      // Subtle Rayleigh sky tint along outer glancing cloud rim
      cloudCol += vec3(0.24, 0.62, 1.0) * pow(1.0 - ndv, 3.2) * smoothstep(-0.2, 0.5, ndl) * 0.35;

      vec3 srgb = pow(acesFilm(cloudCol), vec3(1.0 / 2.2));
      float alpha = clamp(density * (0.28 + 0.68 * dayTerm) * smoothstep(0.0, 0.15, ndv), 0.0, 0.92);
      gl_FragColor = vec4(min(srgb * alpha, vec3(alpha)), alpha);
    }
  `;

  // Outer Volumetric Rayleigh Atmosphere Limb Shell (r = 1.060, FRONT culled)
  const ATMO_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 N = normalize(vWorldNorm);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);

      // mu = 0 at r = 1.060 edge, mu ~ 0.331 at r = 1.000 Earth horizon
      float mu = clamp(-dot(N, V), 0.0, 1.0);
      float rimProfile = pow(clamp(mu / 0.335, 0.0, 1.0), 2.8);

      float ndl = dot(N, L);
      float sunScatter = smoothstep(-0.34, 0.62, ndl);
      float sunsetGlow = exp(-ndl * ndl * 16.0) * 0.38;

      vec3 dayAtmo = mix(vec3(0.08, 0.42, 0.98), vec3(0.45, 0.80, 1.0), rimProfile);
      vec3 nightAirglow = vec3(0.03, 0.11, 0.28);
      vec3 twilight = vec3(0.95, 0.42, 0.20) * sunsetGlow;

      vec3 col = mix(nightAirglow, dayAtmo * 1.42, sunScatter) + twilight;
      col *= rimProfile * (0.22 + 0.92 * sunScatter);

      vec3 srgb = pow(acesFilm(col), vec3(1.0 / 2.2));
      float alpha = clamp(max(srgb.r, max(srgb.g, srgb.b)) * rimProfile * 0.94, 0.0, 1.0);
      srgb = min(srgb * alpha, vec3(alpha));
      gl_FragColor = vec4(srgb, alpha);
    }
  `;

  // Delicate Luminous Satellite Orbit Trails
  const ORBIT_VS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec3 aPos;
    attribute vec2 aUv;
    uniform mat4 uViewProj;
    uniform mat4 uModel;
    varying vec2 vUv;
    void main() {
      vUv = aUv;
      gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
    }
  `;

  const ORBIT_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform float uPhase;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      float across = abs(vUv.y);
      float lineMask = exp(-across * across * 6.0);
      float d = fract(uPhase - vUv.x);
      float comet = pow(clamp(1.0 - d, 0.0, 1.0), 4.0);
      float alpha = clamp((0.065 + comet * 0.62) * lineMask, 0.0, 0.72);
      vec3 col = uColor * (0.45 + comet * 1.15);
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `;

  // Clip-space Nebula / Galaxy Disk Backdrop Shader
  const BACKDROP_VS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec2 aPos;
    attribute vec2 aUv;
    varying vec2 vNdc;
    varying vec2 vUv;
    void main() {
      vNdc = aPos;
      vUv = aUv;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const EARTH_BACKDROP_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform float uTime;
    uniform vec2 uPointer;
    uniform float uAspect;
    varying vec2 vNdc;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm2(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise2(p);
        p *= 2.04;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 p = vec2(vNdc.x * max(uAspect, 1.0), vNdc.y);
      p -= uPointer * 0.05;
      float dist = length(p);
      float edgeMask = smoothstep(1.02, 0.36, dist);
      if (edgeMask <= 0.001) discard;

      vec2 bandUv = vec2(p.x * 0.85 + p.y * 0.52, -p.x * 0.52 + p.y * 0.85);
      float band = exp(-bandUv.y * bandUv.y * 6.2);
      float dust = fbm2(bandUv * 2.6 + vec2(uTime * 0.008, 1.4));
      float halo = exp(-dist * dist * 2.6);

      vec3 col = vec3(0.055, 0.135, 0.34) * (halo * 0.34 + band * dust * 0.30);
      col += vec3(0.24, 0.54, 1.0) * halo * 0.12;
      col *= edgeMask;

      float alpha = clamp(max(col.r, max(col.g, col.b)) * 0.95, 0.0, 1.0);
      gl_FragColor = vec4(min(col, vec3(alpha)), alpha);
    }
  `;

  // Ray-projected inclined 4-arm Spiral Galaxy Nebula for #cta
  const COSMOS_BACKDROP_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform float uTime;
    uniform vec2 uPointer;
    uniform float uAspect;
    uniform float uPitch;
    uniform float uYaw;
    varying vec2 vNdc;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 567.21));
      p += dot(p, p + 34.45);
      return fract(p.x * p.y);
    }

    float vnoise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float fbm2(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise2(p);
        p = mat2(0.8, -0.6, 0.6, 0.8) * (p * 2.05);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 screen = vec2(vNdc.x * uAspect, vNdc.y);
      float outerEdge = smoothstep(1.18, 0.42, length(vec2(vNdc.x, vNdc.y * 1.05)));
      if (outerEdge <= 0.001) discard;

      vec2 gp = screen - uPointer * 0.055;
      float ca = cos(uYaw * 0.35), sa = sin(uYaw * 0.35);
      gp = mat2(ca, -sa, sa, ca) * gp;
      float tiltScale = mix(1.45, 2.55, clamp(cos(uPitch), 0.2, 1.0));
      gp.y *= tiltScale;

      float r = length(gp) * 1.35;
      float ang = atan(-gp.y, gp.x);
      float swirl = 3.25 * log(1.0 + r * 3.4) + uTime * 0.055;
      float armWave = 0.5 + 0.5 * cos(4.0 * (ang - swirl));
      float gas = fbm2(gp * 3.4 + vec2(cos(uTime * 0.015), sin(uTime * 0.015)));
      float dustLane = smoothstep(0.32, 0.72, fbm2(gp * 6.5 - vec2(uTime * 0.01)));

      float coreGlow = exp(-r * r * 15.0);
      float midDisk = exp(-r * r * 2.2) * (0.28 + 0.72 * pow(armWave, 1.8));
      float cloud = midDisk * (0.55 + 0.75 * gas) * (1.0 - dustLane * 0.42);

      vec3 bulgeCol = vec3(1.0, 0.88, 0.72) * coreGlow * 0.78;
      vec3 armCol = mix(vec3(0.16, 0.38, 0.92), vec3(0.50, 0.74, 1.0), gas) * cloud * 0.65;
      vec3 violetMist = vec3(0.44, 0.30, 0.85) * exp(-r * r * 1.4) * pow(armWave, 2.2) * dustLane * 0.24;

      vec3 col = (bulgeCol + armCol + violetMist) * outerEdge * exp(-r * r * 0.55);
      float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 0.95);
      gl_FragColor = vec4(min(col, vec3(alpha)), alpha);
    }
  `;

  // 3D Starfield Point Shader (Earth backdrop stars)
  const EARTH_STAR_VS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec3 aPos;
    attribute vec4 aStarData;
    uniform mat4 uViewProj;
    uniform mat4 uStarRot;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec4 vStar;
    varying vec2 vNdcPos;
    void main() {
      vec4 wp = uStarRot * vec4(aPos, 1.0);
      vec4 clip = uViewProj * wp;
      gl_Position = clip;
      vNdcPos = clip.xy / max(abs(clip.w), 0.001);
      float distAtten = clamp(4.8 / max(-wp.z + 5.5, 1.0), 0.55, 1.5);
      float shimmer = 0.84 + 0.16 * sin(uTime * (1.3 + aStarData.y * 1.4) + aStarData.z);
      gl_PointSize = clamp(aStarData.x * uPixelRatio * distAtten * shimmer, 1.0, 12.0);
      vStar = vec4(aStarData.y, aStarData.w, shimmer, aStarData.x);
    }
  `;

  // 3D Keplerian Spiral Galaxy Particle Shader (#cta)
  const COSMOS_STAR_VS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    attribute vec4 aOrbit;
    attribute vec3 aStarInfo;
    uniform mat4 uViewProj;
    uniform mat4 uGalaxyRot;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec4 vStar;
    varying vec2 vNdcPos;
    void main() {
      float ang = aOrbit.y + uTime * aOrbit.w;
      vec3 local = vec3(cos(ang) * aOrbit.x, aOrbit.z, sin(ang) * aOrbit.x);
      vec4 wp = uGalaxyRot * vec4(local, 1.0);
      vec4 clip = uViewProj * wp;
      gl_Position = clip;
      vNdcPos = clip.xy / max(abs(clip.w), 0.001);
      float shimmer = 0.88 + 0.12 * sin(uTime * 1.6 + aOrbit.y * 5.0);
      gl_PointSize = clamp(aStarInfo.x * uPixelRatio * shimmer, 1.1, 14.0);
      vStar = vec4(aStarInfo.y, aStarInfo.z, shimmer, aStarInfo.x);
    }
  `;

  const STAR_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec4 vStar;
    varying vec2 vNdcPos;
    void main() {
      float cornerDist = max(abs(vNdcPos.x), abs(vNdcPos.y)) * 0.55 + length(vNdcPos) * 0.45;
      float edgeFade = smoothstep(1.22, 0.80, cornerDist);
      if (edgeFade <= 0.005) discard;

      vec2 pc = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(pc, pc);
      if (r2 > 1.0) discard;

      float core = exp(-r2 * 6.8);
      float halo = exp(-r2 * 2.4) * 0.38;
      float spikes = 0.0;
      if (vStar.w > 3.2) {
        spikes = (exp(-abs(pc.x) * 14.0) * exp(-abs(pc.y) * 2.6) +
                  exp(-abs(pc.y) * 14.0) * exp(-abs(pc.x) * 2.6)) * 0.42;
      }

      vec3 coolStar = vec3(0.56, 0.78, 1.0);
      vec3 midStar = vec3(0.95, 0.97, 1.0);
      vec3 warmStar = vec3(1.0, 0.80, 0.56);
      vec3 tint = vStar.x < 0.5
        ? mix(coolStar, midStar, vStar.x * 2.0)
        : mix(midStar, warmStar, (vStar.x - 0.5) * 2.0);

      float lum = (core * 1.15 + halo + spikes) * vStar.y * vStar.z * edgeFade;
      vec3 col = mix(tint, vec3(1.0), core * 0.55) * lum;
      float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
      gl_FragColor = vec4(min(col, vec3(alpha)), alpha);
    }
  `;

  /* ------------------------------------------------------------------------
   * WebGL Core Controller (Dispatches Hero Earth vs CTA Spiral Galaxy)
   * ------------------------------------------------------------------------ */
  function initCore(host) {
    const isCosmos = host.classList.contains('atlas-core--closing') || host.dataset.atlasCore === 'cosmos';
    const canvas = document.createElement('canvas');
    canvas.className = 'atlas-core__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const contextOpts = { alpha: true, antialias: true, powerPreference: 'low-power', premultipliedAlpha: true };
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', contextOpts) ||
           canvas.getContext('webgl', contextOpts) ||
           canvas.getContext('experimental-webgl', contextOpts);
    } catch (_) {
      return;
    }
    if (!gl) return;

    const programs = [];
    const buffers = [];
    const textures = [];

    function createShader(type, source) {
      const s = gl.createShader(type);
      if (!s) throw new Error('shader alloc failed');
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(`shader compile: ${err || 'unknown'}`);
      }
      return s;
    }

    function createProg(vsSource, fsSource, attribNames, uniformNames) {
      const vs = createShader(gl.VERTEX_SHADER, vsSource);
      const fs = createShader(gl.FRAGMENT_SHADER, fsSource);
      const p = gl.createProgram();
      if (!p) throw new Error('program alloc failed');
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const err = gl.getProgramInfoLog(p);
        gl.deleteProgram(p);
        throw new Error(`program link: ${err || 'unknown'}`);
      }
      programs.push(p);
      const attribs = {};
      attribNames.forEach((n) => { attribs[n] = gl.getAttribLocation(p, n); });
      const uniforms = {};
      uniformNames.forEach((n) => { uniforms[n] = gl.getUniformLocation(p, n); });
      return { program: p, attribs, uniforms };
    }

    function createArrayBuffer(data) {
      const b = gl.createBuffer();
      if (!b) throw new Error('vbo alloc failed');
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      buffers.push(b);
      return b;
    }

    function createIndexBuffer(data) {
      const b = gl.createBuffer();
      if (!b) throw new Error('ibo alloc failed');
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
      buffers.push(b);
      return b;
    }

    function createSolidTexture(rgba) {
      const tex = gl.createTexture();
      if (!tex) throw new Error('texture alloc failed');
      textures.push(tex);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }

    let scene = null;
    let draw = () => {};
    let destroyed = false;
    const blueCol = colour('--atlas-core-blue', [0.22, 0.48, 1.0]);
    const lightCol = colour('--atlas-core-light', [0.85, 0.90, 0.96]);

    function buildEarthScene() {
      const progBackdrop = createProg(BACKDROP_VS, EARTH_BACKDROP_FS, ['aPos', 'aUv'], ['uTime', 'uPointer', 'uAspect']);
      const progGlobe = createProg(
        GLOBE_VS,
        GLOBE_FS,
        ['aPos', 'aUv'],
        ['uViewProj', 'uModel', 'uDayTex', 'uSpecTex', 'uNormTex', 'uLightsTex', 'uCloudsTex', 'uCamPos', 'uSunDir', 'uTime', 'uPointer']
      );
      const progClouds = createProg(
        GLOBE_VS,
        CLOUD_FS,
        ['aPos', 'aUv'],
        ['uViewProj', 'uModel', 'uCloudsTex', 'uCamPos', 'uSunDir', 'uTime']
      );
      const progAtmo = createProg(GLOBE_VS, ATMO_FS, ['aPos', 'aUv'], ['uViewProj', 'uModel', 'uCamPos', 'uSunDir']);
      const progOrbit = createProg(ORBIT_VS, ORBIT_FS, ['aPos', 'aUv'], ['uViewProj', 'uModel', 'uPhase', 'uColor']);
      const progStars = createProg(EARTH_STAR_VS, STAR_FS, ['aPos', 'aStarData'], ['uViewProj', 'uStarRot', 'uTime', 'uPixelRatio']);

      const quadVBO = createArrayBuffer(buildQuad());
      const sphereMesh = buildSphere(1.0, 96, 64);
      const sphereVBO = createArrayBuffer(sphereMesh.vertices);
      const sphereIBO = createIndexBuffer(sphereMesh.indices);
      const cloudMesh = buildSphere(1.011, 72, 48);
      const cloudVBO = createArrayBuffer(cloudMesh.vertices);
      const cloudIBO = createIndexBuffer(cloudMesh.indices);
      const atmoMesh = buildSphere(1.060, 72, 48);
      const atmoVBO = createArrayBuffer(atmoMesh.vertices);
      const atmoIBO = createIndexBuffer(atmoMesh.indices);
      const orbitMesh = buildOrbitRing(1.16, 0.0042, 128);
      const orbitVBO = createArrayBuffer(orbitMesh.vertices);
      const orbitIBO = createIndexBuffer(orbitMesh.indices);

      const starData = buildEarthStars(1250);
      const starVBO = createArrayBuffer(starData);
      const beaconVBO = createArrayBuffer(new Float32Array([
        1.16, 0, 0, 5.2, 0.25, 0.0, 1.25,
        1.238, 0, 0, 4.6, 0.85, 1.5, 1.15
      ]));

      const texDay = createSolidTexture([14, 34, 72, 255]);
      const texSpec = createSolidTexture([220, 220, 220, 255]);
      const texNorm = createSolidTexture([128, 128, 255, 255]);
      const texLights = createSolidTexture([0, 0, 0, 255]);
      const texClouds = createSolidTexture([0, 0, 0, 0]);

      const textureSpecs = [
        { tex: texDay, src: 'assets/img/earth/earth_day.jpg' },
        { tex: texSpec, src: 'assets/img/earth/earth_specular.jpg' },
        { tex: texNorm, src: 'assets/img/earth/earth_normal.jpg' },
        { tex: texLights, src: 'assets/img/earth/earth_lights.png' },
        { tex: texClouds, src: 'assets/img/earth/earth_clouds.png' }
      ];
      let loadedCount = 0;

      textureSpecs.forEach(({ tex, src }) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (destroyed || gl.isContextLost()) return;
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
          loadedCount += 1;
          if (loadedCount === textureSpecs.length) {
            host.dataset.earthTextures = 'ready';
          }
          draw();
        };
        img.src = src;
      });

      return {
        render(t, dpr, camAspect, viewProj, camZ, hoverX, hoverY, dragYaw, dragPitch, scrollProgress) {
          // Earth centered on East Asia / Indo-Pacific initially, rotating gracefully Eastward across evening terminator
          const earthSpin = -1.62 + t * 0.068 + dragYaw + scrollProgress * 0.22 + hoverX * 0.22;
          const axialTilt = mat4Mul(mat4RotZ(-0.26), mat4RotX(0.32 + hoverY * 0.14 + dragPitch * 0.65));
          const earthModel = mat4Mul(axialTilt, mat4RotY(earthSpin));

          const sunX = -0.84 + hoverX * 0.12;
          const sunY = 0.28 - hoverY * 0.10;
          const sunZ = 0.42;
          const sunLen = Math.hypot(sunX, sunY, sunZ) || 1;
          const sx = sunX / sunLen, sy = sunY / sunLen, sz = sunZ / sunLen;

          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

          // Pass 1: Subtle Deep Cosmos Nebula Backdrop
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.useProgram(progBackdrop.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, quadVBO);
          gl.enableVertexAttribArray(progBackdrop.attribs.aPos);
          gl.vertexAttribPointer(progBackdrop.attribs.aPos, 2, gl.FLOAT, false, 16, 0);
          gl.enableVertexAttribArray(progBackdrop.attribs.aUv);
          gl.vertexAttribPointer(progBackdrop.attribs.aUv, 2, gl.FLOAT, false, 16, 8);
          gl.uniform1f(progBackdrop.uniforms.uTime, t);
          gl.uniform2f(progBackdrop.uniforms.uPointer, hoverX, hoverY);
          gl.uniform1f(progBackdrop.uniforms.uAspect, camAspect);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          // Pass 2: Opaque 3D Sunlit/Night City NASA Earth
          gl.enable(gl.DEPTH_TEST);
          gl.depthMask(true);
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
          gl.disable(gl.BLEND);
          gl.useProgram(progGlobe.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, sphereVBO);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIBO);
          gl.enableVertexAttribArray(progGlobe.attribs.aPos);
          gl.vertexAttribPointer(progGlobe.attribs.aPos, 3, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(progGlobe.attribs.aUv);
          gl.vertexAttribPointer(progGlobe.attribs.aUv, 2, gl.FLOAT, false, 20, 12);

          [texDay, texSpec, texNorm, texLights, texClouds].forEach((tx, idx) => {
            gl.activeTexture(gl.TEXTURE0 + idx);
            gl.bindTexture(gl.TEXTURE_2D, tx);
          });
          gl.uniform1i(progGlobe.uniforms.uDayTex, 0);
          gl.uniform1i(progGlobe.uniforms.uSpecTex, 1);
          gl.uniform1i(progGlobe.uniforms.uNormTex, 2);
          gl.uniform1i(progGlobe.uniforms.uLightsTex, 3);
          gl.uniform1i(progGlobe.uniforms.uCloudsTex, 4);
          gl.uniformMatrix4fv(progGlobe.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progGlobe.uniforms.uModel, false, earthModel);
          gl.uniform3f(progGlobe.uniforms.uCamPos, 0, 0, camZ);
          gl.uniform3f(progGlobe.uniforms.uSunDir, sx, sy, sz);
          gl.uniform1f(progGlobe.uniforms.uTime, t);
          gl.uniform2f(progGlobe.uniforms.uPointer, hoverX, hoverY);
          gl.drawElements(gl.TRIANGLES, sphereMesh.count, gl.UNSIGNED_SHORT, 0);

          // Pass 3: Deep 3D Surrounding Stars (occluded naturally behind Earth via depth buffer)
          gl.depthMask(false);
          gl.disable(gl.CULL_FACE);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          const starRot = mat4Mul(mat4RotX(hoverY * 0.08 + dragPitch * 0.3), mat4RotY(t * 0.012 + hoverX * 0.12 + dragYaw * 0.25));
          gl.useProgram(progStars.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, starVBO);
          gl.enableVertexAttribArray(progStars.attribs.aPos);
          gl.vertexAttribPointer(progStars.attribs.aPos, 3, gl.FLOAT, false, 28, 0);
          gl.enableVertexAttribArray(progStars.attribs.aStarData);
          gl.vertexAttribPointer(progStars.attribs.aStarData, 4, gl.FLOAT, false, 28, 12);
          gl.uniformMatrix4fv(progStars.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progStars.uniforms.uStarRot, false, starRot);
          gl.uniform1f(progStars.uniforms.uTime, t);
          gl.uniform1f(progStars.uniforms.uPixelRatio, dpr);
          gl.drawArrays(gl.POINTS, 0, 1250);

          // Pass 4: Elevated Translucent 3D Satellite Cloud Sphere (r = 1.011)
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
          gl.useProgram(progClouds.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, cloudVBO);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cloudIBO);
          gl.enableVertexAttribArray(progClouds.attribs.aPos);
          gl.vertexAttribPointer(progClouds.attribs.aPos, 3, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(progClouds.attribs.aUv);
          gl.vertexAttribPointer(progClouds.attribs.aUv, 2, gl.FLOAT, false, 20, 12);
          gl.activeTexture(gl.TEXTURE4);
          gl.bindTexture(gl.TEXTURE_2D, texClouds);
          gl.uniform1i(progClouds.uniforms.uCloudsTex, 4);
          gl.uniformMatrix4fv(progClouds.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progClouds.uniforms.uModel, false, earthModel);
          gl.uniform3f(progClouds.uniforms.uCamPos, 0, 0, camZ);
          gl.uniform3f(progClouds.uniforms.uSunDir, sx, sy, sz);
          gl.uniform1f(progClouds.uniforms.uTime, t);
          gl.drawElements(gl.TRIANGLES, cloudMesh.count, gl.UNSIGNED_SHORT, 0);

          // Pass 5: Outer Volumetric Atmospheric Halo (FRONT-culled inner wall)
          gl.cullFace(gl.FRONT);
          gl.useProgram(progAtmo.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, atmoVBO);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, atmoIBO);
          gl.enableVertexAttribArray(progAtmo.attribs.aPos);
          gl.vertexAttribPointer(progAtmo.attribs.aPos, 3, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(progAtmo.attribs.aUv);
          gl.vertexAttribPointer(progAtmo.attribs.aUv, 2, gl.FLOAT, false, 20, 12);
          gl.uniformMatrix4fv(progAtmo.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progAtmo.uniforms.uModel, false, earthModel);
          gl.uniform3f(progAtmo.uniforms.uCamPos, 0, 0, camZ);
          gl.uniform3f(progAtmo.uniforms.uSunDir, sx, sy, sz);
          gl.drawElements(gl.TRIANGLES, atmoMesh.count, gl.UNSIGNED_SHORT, 0);

          // Pass 6: Delicate Orbital Light Arcs & Beacons
          gl.disable(gl.CULL_FACE);
          const orbit1 = mat4Mul(mat4RotZ(-0.44), mat4Mul(mat4RotX(0.38 + hoverY * 0.14 + dragPitch * 0.4), mat4RotY(dragYaw * 0.5)));
          const orbit2 = mat4Mul(mat4Scale(1.067), mat4Mul(mat4RotZ(0.62), mat4Mul(mat4RotX(-0.28 + hoverY * 0.12 + dragPitch * 0.4), mat4RotY(1.1 + dragYaw * 0.5))));
          const phase1 = (t * 0.085) % 1;
          const phase2 = (t * 0.062 + 0.45) % 1;

          gl.useProgram(progOrbit.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, orbitVBO);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, orbitIBO);
          gl.enableVertexAttribArray(progOrbit.attribs.aPos);
          gl.vertexAttribPointer(progOrbit.attribs.aPos, 3, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(progOrbit.attribs.aUv);
          gl.vertexAttribPointer(progOrbit.attribs.aUv, 2, gl.FLOAT, false, 20, 12);
          gl.uniformMatrix4fv(progOrbit.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progOrbit.uniforms.uModel, false, orbit1);
          gl.uniform1f(progOrbit.uniforms.uPhase, phase1);
          gl.uniform3f(progOrbit.uniforms.uColor, Math.min(1, blueCol[0] * 1.4 + 0.25), Math.min(1, blueCol[1] * 1.3 + 0.35), 1.0);
          gl.drawElements(gl.TRIANGLES, orbitMesh.count, gl.UNSIGNED_SHORT, 0);

          gl.uniformMatrix4fv(progOrbit.uniforms.uModel, false, orbit2);
          gl.uniform1f(progOrbit.uniforms.uPhase, phase2);
          gl.uniform3f(progOrbit.uniforms.uColor, lightCol[0], lightCol[1] * 0.92, lightCol[2] * 0.78);
          gl.drawElements(gl.TRIANGLES, orbitMesh.count, gl.UNSIGNED_SHORT, 0);

          const beacon1Mat = mat4Mul(orbit1, mat4RotY(-phase1 * Math.PI * 2));
          const beacon2Mat = mat4Mul(orbit2, mat4RotY(-phase2 * Math.PI * 2));
          gl.useProgram(progStars.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, beaconVBO);
          gl.enableVertexAttribArray(progStars.attribs.aPos);
          gl.vertexAttribPointer(progStars.attribs.aPos, 3, gl.FLOAT, false, 28, 0);
          gl.enableVertexAttribArray(progStars.attribs.aStarData);
          gl.vertexAttribPointer(progStars.attribs.aStarData, 4, gl.FLOAT, false, 28, 12);
          gl.uniform1f(progStars.uniforms.uTime, t);
          gl.uniform1f(progStars.uniforms.uPixelRatio, dpr);
          gl.uniformMatrix4fv(progStars.uniforms.uStarRot, false, beacon1Mat);
          gl.drawArrays(gl.POINTS, 0, 1);
          gl.uniformMatrix4fv(progStars.uniforms.uStarRot, false, beacon2Mat);
          gl.drawArrays(gl.POINTS, 1, 1);

          gl.depthMask(true);
        }
      };
    }

    function buildCosmosScene() {
      const progBackdrop = createProg(BACKDROP_VS, COSMOS_BACKDROP_FS, ['aPos', 'aUv'], ['uTime', 'uPointer', 'uAspect', 'uPitch', 'uYaw']);
      const progGalaxy = createProg(COSMOS_STAR_VS, STAR_FS, ['aOrbit', 'aStarInfo'], ['uViewProj', 'uGalaxyRot', 'uTime', 'uPixelRatio']);
      const quadVBO = createArrayBuffer(buildQuad());
      const starCount = 4000;
      const cosmosVBO = createArrayBuffer(buildCosmosParticles(starCount));

      return {
        render(t, dpr, camAspect, viewProj, camZ, hoverX, hoverY, dragYaw, dragPitch, scrollProgress) {
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

          const pitch = 0.78 + hoverY * 0.16 + dragPitch * 0.65;
          const yaw = -0.24 + hoverX * 0.20 + dragYaw + scrollProgress * 0.18;
          const galaxyRot = mat4Mul(
            mat4RotZ(-0.18 + hoverX * 0.06),
            mat4Mul(mat4RotX(pitch), mat4RotY(yaw))
          );

          gl.useProgram(progBackdrop.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, quadVBO);
          gl.enableVertexAttribArray(progBackdrop.attribs.aPos);
          gl.vertexAttribPointer(progBackdrop.attribs.aPos, 2, gl.FLOAT, false, 16, 0);
          gl.enableVertexAttribArray(progBackdrop.attribs.aUv);
          gl.vertexAttribPointer(progBackdrop.attribs.aUv, 2, gl.FLOAT, false, 16, 8);
          gl.uniform1f(progBackdrop.uniforms.uTime, t);
          gl.uniform2f(progBackdrop.uniforms.uPointer, hoverX, hoverY);
          gl.uniform1f(progBackdrop.uniforms.uAspect, camAspect);
          gl.uniform1f(progBackdrop.uniforms.uPitch, pitch);
          gl.uniform1f(progBackdrop.uniforms.uYaw, yaw);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          gl.useProgram(progGalaxy.program);
          gl.bindBuffer(gl.ARRAY_BUFFER, cosmosVBO);
          gl.enableVertexAttribArray(progGalaxy.attribs.aOrbit);
          gl.vertexAttribPointer(progGalaxy.attribs.aOrbit, 4, gl.FLOAT, false, 28, 0);
          gl.enableVertexAttribArray(progGalaxy.attribs.aStarInfo);
          gl.vertexAttribPointer(progGalaxy.attribs.aStarInfo, 3, gl.FLOAT, false, 28, 16);
          gl.uniformMatrix4fv(progGalaxy.uniforms.uViewProj, false, viewProj);
          gl.uniformMatrix4fv(progGalaxy.uniforms.uGalaxyRot, false, galaxyRot);
          gl.uniform1f(progGalaxy.uniforms.uTime, t);
          gl.uniform1f(progGalaxy.uniforms.uPixelRatio, dpr);
          gl.drawArrays(gl.POINTS, 0, starCount);

          gl.depthMask(true);
        }
      };
    }

    function initResources() {
      gl.clearColor(0, 0, 0, 0);
      scene = isCosmos ? buildCosmosScene() : buildEarthScene();
    }

    try {
      initResources();
    } catch (error) {
      console.warn('ATLAS 3D: using static fallback.', error);
      programs.forEach((p) => gl.deleteProgram(p));
      buffers.forEach((b) => gl.deleteBuffer(b));
      textures.forEach((t) => gl.deleteTexture(t));
      return;
    }

    host.prepend(canvas);
    host.classList.add('is-webgl');
    if (host.getAttribute('role') === 'img') host.setAttribute('role', 'group');

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'atlas-core__toggle';
    host.appendChild(toggle);

    let visible = true;
    let paused = false;
    let frame = 0;
    let elapsed = 0;
    let previous = 0;
    let targetHoverX = 0;
    let targetHoverY = 0;
    let hoverX = 0;
    let hoverY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let targetDragYaw = 0;
    let targetDragPitch = 0;
    let scrollProgress = 0;
    let camAspect = 1;
    let pixelRatio = 1;
    let touchPress = 0;
    let targetTouchPress = 0;
    let dragVelYaw = 0;

    const slow = Boolean(navigator.connection && navigator.connection.saveData) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);

    const baseCamZ = isCosmos ? 4.4 : 5.25;
    let viewMat = mat4Translate(0, 0, -baseCamZ);

    function interactiveMotion() { return !reducedMotion.matches && !slow; }

    function updateButton() {
      toggle.hidden = !interactiveMotion();
      toggle.textContent = isCosmos
        ? (paused ? labels.playCosmos : labels.pauseCosmos)
        : (paused ? labels.playEarth : labels.pauseEarth);
      toggle.setAttribute('aria-pressed', String(paused));
    }

    function resize() {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const maxDpr = compact.matches ? 1.5 : 2;
      pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
      const width = Math.min(1800, Math.max(1, Math.round(rect.width * pixelRatio)));
      const height = Math.min(1600, Math.max(1, Math.round(rect.height * pixelRatio)));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      camAspect = width / height;
    }

    draw = function () {
      if (destroyed || gl.isContextLost() || !scene) return;
      resize();

      hoverX += (targetHoverX - hoverX) * 0.09;
      hoverY += (targetHoverY - hoverY) * 0.09;
      touchPress += (targetTouchPress - touchPress) * 0.18;
      if (!dragging) {
        targetDragPitch *= 0.985;
        targetDragYaw += dragVelYaw;
        dragVelYaw *= 0.92;
      }
      dragYaw += (targetDragYaw - dragYaw) * 0.14;
      dragPitch += (targetDragPitch - dragPitch) * 0.14;

      // Subtle tactile Z-compression during 3D Touch press & gentle zoom-in
      const activeCamZ = baseCamZ + touchPress * (isCosmos ? 0.24 : 0.28);
      viewMat = mat4Translate(0, 0, -activeCamZ);
      const proj = mat4Perspective(isCosmos ? 36 : 30, camAspect, 0.5, 24.0);
      const viewProj = mat4Mul(proj, viewMat);
      scene.render(elapsed, pixelRatio, camAspect, viewProj, activeCamZ, hoverX, hoverY, dragYaw, dragPitch, scrollProgress);
    };

    function tick(now) {
      frame = 0;
      if (destroyed || !visible || document.hidden || paused || !interactiveMotion()) return;
      if (!previous || now - previous >= 16) {
        if (previous) elapsed += Math.min((now - previous) / 1000, 0.05);
        previous = now;
        draw();
      }
      frame = window.requestAnimationFrame(tick);
    }

    function start() {
      if (frame || destroyed || !visible || document.hidden || paused || !interactiveMotion()) return;
      previous = 0;
      frame = window.requestAnimationFrame(tick);
    }

    function stop() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    }

    function refresh() {
      updateButton();
      if (interactiveMotion()) start();
      else { stop(); draw(); }
    }

    const pointerScope = host.closest('.hero, .cta') || host;

    function onPointerDown(event) {
      if (!interactiveMotion() || event.target === toggle) return;
      dragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragVelYaw = 0;
      targetTouchPress = 1;
      host.classList.add('is-dragging');
      if (event.pointerType !== 'touch' && host.setPointerCapture) {
        try { host.setPointerCapture(event.pointerId); } catch (_) {}
      }
    }

    function onPointerMove(event) {
      if (!interactiveMotion()) return;
      const rect = pointerScope.getBoundingClientRect();
      if (rect.width && rect.height) {
        targetHoverX = Math.max(-1.2, Math.min(1.2, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
        targetHoverY = Math.max(-1.2, Math.min(1.2, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
      }
      if (dragging) {
        const dx = event.clientX - dragStartX;
        const dy = event.clientY - dragStartY;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        const stepYaw = dx * 0.0085;
        targetDragYaw += stepYaw;
        dragVelYaw = stepYaw * 0.45;
        targetDragPitch = Math.max(-0.9, Math.min(0.9, targetDragPitch + dy * 0.008));
      }
    }

    function onPointerUp(event) {
      targetTouchPress = 0;
      if (!dragging) return;
      dragging = false;
      host.classList.remove('is-dragging');
      if (host.releasePointerCapture) {
        try { host.releasePointerCapture(event.pointerId); } catch (_) {}
      }
    }

    function onPointerLeave() {
      targetHoverX = 0;
      targetHoverY = 0;
    }

    function onScroll() {
      if (!interactiveMotion() || !visible) return;
      const rect = host.getBoundingClientRect();
      scrollProgress = Math.max(-1, Math.min(1, (window.innerHeight / 2 - (rect.top + rect.height / 2)) / window.innerHeight));
    }

    function onVisibility() { if (document.hidden) stop(); else { draw(); start(); } }
    function onPageHide(event) { stop(); if (!event.persisted) destroy(); }
    function onPageShow() { draw(); start(); }
    function onContextLost(event) {
      event.preventDefault();
      stop();
      host.classList.remove('is-webgl');
      toggle.hidden = true;
    }
    function onContextRestored() {
      try {
        programs.length = 0;
        buffers.length = 0;
        textures.length = 0;
        initResources();
        host.classList.add('is-webgl');
        draw();
        refresh();
      } catch (_) {
        host.classList.remove('is-webgl');
      }
    }
    function onResize() { draw(); }
    function onToggle() {
      paused = !paused;
      updateButton();
      if (paused) stop(); else start();
    }

    const observer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) { draw(); start(); } else stop();
    }, { rootMargin: '120px' }) : null;
    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointerdown', onPointerDown);
      pointerScope.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerup', onPointerUp);
      host.removeEventListener('pointercancel', onPointerUp);
      pointerScope.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      toggle.removeEventListener('click', onToggle);
      unlistenToMedia(reducedMotion, refresh);
      unlistenToMedia(compact, refresh);
      programs.forEach((p) => gl.deleteProgram(p));
      buffers.forEach((b) => gl.deleteBuffer(b));
      textures.forEach((t) => gl.deleteTexture(t));
    }

    toggle.addEventListener('click', onToggle);
    host.addEventListener('pointerdown', onPointerDown);
    pointerScope.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerup', onPointerUp);
    host.addEventListener('pointercancel', onPointerUp);
    pointerScope.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    listenToMedia(reducedMotion, refresh);
    listenToMedia(compact, refresh);
    observer?.observe(host);
    resizeObserver?.observe(host);
    draw();
    refresh();
  }

  function init() {
    buildIntro();
    const hosts = document.querySelectorAll('[data-atlas-core]');
    if (!('IntersectionObserver' in window)) {
      hosts.forEach(initCore);
      return;
    }
    const loadObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        loadObserver.unobserve(entry.target);
        initCore(entry.target);
      });
    }, { rootMargin: '240px' });
    hosts.forEach((host) => loadObserver.observe(host));
    window.addEventListener('pagehide', (event) => {
      if (!event.persisted) loadObserver.disconnect();
    }, { once: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}());
