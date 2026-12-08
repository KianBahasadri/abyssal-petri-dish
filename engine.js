// Abyssal Petri Dish — WebGL2 512x512 Multi-Channel Unitary Stockham FFT Lenia Engine
// Zero external dependencies. Runs exact continuous multi-ring Lenia + darkfield bloom at 60 FPS.

export const GRID_N = 512;
const LOG2_N = 9;
const DT = 0.1;

// ---------- CPU Radix-2 1D/2D FFT for exact kernel spectrum precomputation ----------

export function fft1d(re, im, inverse = false) {
  const n = re.length;
  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tr = re[i]; re[i] = re[j]; re[j] = tr;
      let ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (sign * 2 * Math.PI) / len;
    const wStepRe = Math.cos(ang);
    const wStepIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1.0;
      let wIm = 0.0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextRe;
      }
    }
  }
  if (inverse) {
    const invN = 1.0 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

export function fft2dUnnormalized(re, im, N) {
  const rowRe = new Float64Array(N);
  const rowIm = new Float64Array(N);
  // Rows
  for (let y = 0; y < N; y++) {
    const off = y * N;
    for (let x = 0; x < N; x++) {
      rowRe[x] = re[off + x];
      rowIm[x] = im[off + x];
    }
    fft1d(rowRe, rowIm, false);
    for (let x = 0; x < N; x++) {
      re[off + x] = rowRe[x];
      im[off + x] = rowIm[x];
    }
  }
  // Columns
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      rowRe[y] = re[y * N + x];
      rowIm[y] = im[y * N + x];
    }
    fft1d(rowRe, rowIm, false);
    for (let y = 0; y < N; y++) {
      re[y * N + x] = rowRe[y];
      im[y * N + x] = rowIm[y];
    }
  }
}

/**
 * Compute exact un-normalized 2D DFT of ifftshifted radial multi-ring kernel.
 * Returns { re: Float32Array(N*N), im: Float32Array(N*N) } with |K_hat| <= 1.0.
 */
export function computeKernelSpectrum(genome, N = GRID_N) {
  const K = new Float64Array(N * N);
  const half = N >> 1;
  const R = genome.R;
  let sum = 0.0;

  for (let y = 0; y < N; y++) {
    const dy = y - half;
    for (let x = 0; x < N; x++) {
      const dx = x - half;
      const r = Math.hypot(dx, dy) / R;
      if (r < 1.0) {
        let acc = 0.0;
        for (let i = 0; i < genome.betas.length; i++) {
          const b = genome.betas[i];
          if (b > 0.0) {
            const d = (r - genome.centers[i]) / genome.widths[i];
            acc += b * Math.exp(-0.5 * d * d);
          }
        }
        K[y * N + x] = acc;
        sum += acc;
      }
    }
  }

  // Normalize & apply 2D ifftshift (for even N, shift by N/2 mod N)
  const re = new Float64Array(N * N);
  const im = new Float64Array(N * N);
  const invSum = sum > 1e-12 ? 1.0 / sum : 1.0;
  for (let y = 0; y < N; y++) {
    const sy = (y + half) & (N - 1);
    for (let x = 0; x < N; x++) {
      const sx = (x + half) & (N - 1);
      re[sy * N + sx] = K[y * N + x] * invSum;
    }
  }

  fft2dUnnormalized(re, im, N);
  return {
    re: Float32Array.from(re),
    im: Float32Array.from(im),
  };
}

// ---------- GLSL Shaders ----------

const QUAD_VS = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = 0.5 * p + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const PACK_FS = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform int uPair; // 0 -> RG (ch 0,1), 1 -> BA (ch 2,3)
out vec4 outColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uState, p, 0);
  if (uPair == 0) {
    outColor = vec4(s.r, 0.0, s.g, 0.0);
  } else {
    outColor = vec4(s.b, 0.0, s.a, 0.0);
  }
}
`;

// Exact Unitary Stockham DIT Radix-2 Butterfly (packs 2 independent complex fields in RG & BA)
const STOCKHAM_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform int uAxis;   // 0 = horizontal (X), 1 = vertical (Y)
uniform int uL;      // 1, 2, 4, ..., N/2
uniform float uDir;  // +1.0 forward, -1.0 inverse
out vec4 outColor;

const int N = ${GRID_N};
const int HALF_N = ${GRID_N >> 1};
const float PI = 3.14159265358979323846;
const float INV_SQRT2 = 0.70710678118654752440;

vec2 cmul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int j = (uAxis == 0) ? p.x : p.y;

  int q = j / (2 * uL);
  int k = j - (j / uL) * uL; // j % uL
  bool isUpper = ((j / uL) & 1) == 0;

  int i0 = q * uL + k;
  int i1 = i0 + HALF_N;

  ivec2 c0 = (uAxis == 0) ? ivec2(i0, p.y) : ivec2(p.x, i0);
  ivec2 c1 = (uAxis == 0) ? ivec2(i1, p.y) : ivec2(p.x, i1);

  vec4 a = texelFetch(uSrc, c0, 0);
  vec4 b = texelFetch(uSrc, c1, 0);

  float theta = uDir * (-PI * float(k) / float(uL));
  vec2 W = vec2(cos(theta), sin(theta));

  vec2 wb0 = cmul(W, b.rg);
  vec2 wb1 = cmul(W, b.ba);

  vec2 r0 = isUpper ? (a.rg + wb0) : (a.rg - wb0);
  vec2 r1 = isUpper ? (a.ba + wb1) : (a.ba - wb1);

  outColor = vec4(r0, r1) * INV_SQRT2;
}
`;

// Pointwise complex multiply: (F0*K0, F1*K1) or cross-potential (F1*K0, F0*K1)
const MUL_FS = `#version 300 es
precision highp float;
uniform sampler2D uFieldFFT;
uniform sampler2D uKernelFFT;
uniform int uSwapField; // 0 = (F0*K0, F1*K1), 1 = (F1*K0, F0*K1)
out vec4 outColor;

vec2 cmul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 f = texelFetch(uFieldFFT, p, 0);
  vec4 k = texelFetch(uKernelFFT, p, 0);
  vec2 f0 = (uSwapField == 0) ? f.rg : f.ba;
  vec2 f1 = (uSwapField == 0) ? f.ba : f.rg;
  outColor = vec4(cmul(f0, k.rg), cmul(f1, k.ba));
}
`;

// Growth & Euler integration pass
const UPDATE_FS = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uPot01; // R = U0, B = U1
uniform sampler2D uPot23; // R = U2 (or U10 in symbiosis), B = U3 (or U01 in symbiosis)
uniform vec4 uMu;
uniform vec4 uInv2Sig2;
uniform vec4 uActiveMask; // 1.0 for active channels, 0.0 for inactive
uniform int uMode;        // 0 = single, 1 = reef (4-ch), 2 = symbiosis (2-ch exact cross)
uniform float uReefCoupling;
uniform vec2 uSymCoupling; // (g01, g10)
out vec4 outColor;

float growth(float u, float mu, float inv2s2) {
  float d = u - mu;
  return 2.0 * exp(-d * d * inv2s2) - 1.0;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(uState, p, 0);
  vec4 p01 = texelFetch(uPot01, p, 0);
  vec4 p23 = texelFetch(uPot23, p, 0);

  float u0 = p01.r;
  float u1 = p01.b;
  float u2 = p23.r;
  float u3 = p23.b;

  vec4 G = vec4(
    growth(u0, uMu.x, uInv2Sig2.x),
    growth(u1, uMu.y, uInv2Sig2.y),
    growth(u2, uMu.z, uInv2Sig2.z),
    growth(u3, uMu.w, uInv2Sig2.w)
  );

  if (uMode == 2) {
    // Exact Experiment B cross-kernel endosymbiosis
    G.x += uSymCoupling.x * u2; // U10 = IFFT(F1 * K0)
    G.y += uSymCoupling.y * u3; // U01 = IFFT(F0 * K1)
  } else if (uMode == 1 && abs(uReefCoupling) > 1e-4) {
    // Cross-species halo coupling in 4-channel Reef mode (0 in empty space)
    float uSum = u0 + u1 + u2 + u3;
    G.x += uReefCoupling * (uSum - u0);
    G.y += uReefCoupling * (uSum - u1);
    G.z += uReefCoupling * (uSum - u2);
    G.w += uReefCoupling * (uSum - u3);
  }

  vec4 nextA = clamp(A + ${DT.toFixed(4)} * G, 0.0, 1.0) * uActiveMask;
  outColor = nextA;
}
`;

// Smooth GPU Stamp shader (stamps a rotated 128x128 species sprite into a chosen channel with toroidal wrapping)
const STAMP_FS = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uSprite;
uniform vec2 uCenter;   // in [0, 512)
uniform float uAngle;   // CW radians in (+X right, +Y down) coords
uniform float uScale;   // 1.0 default
uniform int uChannel;   // 0..3
uniform float uErase;   // 0.0 = stamp, 1.0 = erase brush
out vec4 outColor;

const float N = ${GRID_N.toFixed(1)};
const float HALF_N = ${(GRID_N / 2).toFixed(1)};
const float SPRITE_N = 128.0;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 cur = texelFetch(uState, p, 0);

  vec2 d = vec2(float(p.x), float(p.y)) - uCenter;
  // Shortest toroidal signed distance
  d = mod(d + HALF_N, N) - HALF_N;

  if (uErase > 0.5) {
    float r = length(d);
    float mask = smoothstep(26.0, 42.0, r);
    outColor = cur * mask;
    return;
  }

  float ca = cos(uAngle);
  float sa = sin(uAngle);
  // Inverse rotation to sample canonical +X oriented sprite
  vec2 s = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca) / uScale;
  vec2 uv = (s + 0.5 * SPRITE_N) / SPRITE_N;

  float val = 0.0;
  if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
    val = texture(uSprite, uv).r;
  }

  if (uChannel == 0) cur.r = clamp(cur.r + val, 0.0, 1.0);
  else if (uChannel == 1) cur.g = clamp(cur.g + val, 0.0, 1.0);
  else if (uChannel == 2) cur.b = clamp(cur.b + val, 0.0, 1.0);
  else cur.a = clamp(cur.a + val, 0.0, 1.0);

  outColor = cur;
}
`;

// Persistent decaying light-painting trail buffer
const TRAIL_FS = `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform sampler2D uState;
uniform float uDecay;
uniform float uGain;
out vec4 outColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uTrail, p, 0);
  vec4 s = texelFetch(uState, p, 0);
  outColor = max(t * uDecay, s * uGain);
}
`;

// Colorize 4 channels through 5-stop darkfield bioluminescent LUTs + decaying trails
const COLORIZE_FS = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uTrail;
uniform vec3 uPal0[5];
uniform vec3 uPal1[5];
uniform vec3 uPal2[5];
uniform vec3 uPal3[5];
uniform vec3 uAcc[4];
uniform vec4 uActiveMask;
uniform float uTrailOpacity;
out vec4 outColor;

vec3 evalRamp(float v, vec3 c[5]) {
  if (v <= 0.002) return vec3(0.0);
  float f = pow(clamp(v, 0.0, 1.0), 0.85);
  // Stops: 0.0, 0.14, 0.42, 0.76, 1.0
  vec3 col;
  if (f < 0.14) col = mix(c[0], c[1], f / 0.14);
  else if (f < 0.42) col = mix(c[1], c[2], (f - 0.14) / 0.28);
  else if (f < 0.76) col = mix(c[2], c[3], (f - 0.42) / 0.34);
  else col = mix(c[3], c[4], (f - 0.76) / 0.24);
  // Subtract background base so multi-channel additive blending stays clean
  return max(col - c[0], vec3(0.0));
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uState, p, 0) * uActiveMask;
  vec4 tr = texelFetch(uTrail, p, 0) * uActiveMask;

  vec3 rgb = vec3(0.0);
  rgb += evalRamp(s.r, uPal0) + tr.r * uTrailOpacity * uAcc[0];
  rgb += evalRamp(s.g, uPal1) + tr.g * uTrailOpacity * uAcc[1];
  rgb += evalRamp(s.b, uPal2) + tr.b * uTrailOpacity * uAcc[2];
  rgb += evalRamp(s.a, uPal3) + tr.a * uTrailOpacity * uAcc[3];

  outColor = vec4(rgb, 1.0);
}
`;

// Bloom threshold extraction (downsampled 512 -> 256)
const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
uniform sampler2D uColor;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 c = texture(uColor, vUv).rgb;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float factor = smoothstep(0.14, 0.65, lum);
  outColor = vec4(c * factor, 1.0);
}
`;

// Separable 9-tap Gaussian blur (periodic wrap for seamless bloom!)
const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uDir; // (1/256, 0) or (0, 1/256)
in vec2 vUv;
out vec4 outColor;

const float W[5] = float[5](0.204164, 0.180174, 0.123832, 0.066282, 0.027631);

void main() {
  vec3 sum = texture(uSrc, vUv).rgb * W[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * float(i) * 1.45;
    sum += texture(uSrc, vUv + off).rgb * W[i];
    sum += texture(uSrc, vUv - off).rgb * W[i];
  }
  outColor = vec4(sum, 1.0);
}
`;

// Final full-bleed darkfield composite with exact 1:1 toroidal viewport & soft vignette
const COMPOSITE_FS = `#version 300 es
precision highp float;
uniform sampler2D uColor;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform vec2 uCamCenter; // normalized [0, 1)
uniform float uZoom;     // 1.0 = base framing
uniform float uBloomStrength;
uniform float uShowGrid;
in vec2 vUv;
out vec4 outColor;

const vec3 ABYSS_BG = vec3(5.0 / 255.0, 8.0 / 255.0, 15.0 / 255.0);

void main() {
  // Flip screen Y so sim Y=0 is at top of browser viewport (+Y down)
  vec2 centered = vec2(vUv.x - 0.5, 0.5 - vUv.y);
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  // 1:1 square pixels: span ~1.0 of the 512px ocean across the wider dimension at zoom=1.0
  vec2 span;
  if (aspect >= 1.0) {
    span = vec2(1.0, 1.0 / aspect) / uZoom;
  } else {
    span = vec2(aspect, 1.0) / uZoom;
  }

  vec2 simUv = fract(uCamCenter + centered * span);
  vec3 baseCol = texture(uColor, simUv).rgb;
  vec3 bloomCol = texture(uBloom, simUv).rgb;

  // Subtle darkfield abyssal gradient + optical bloom
  float r2 = dot(centered, centered);
  vec3 bg = ABYSS_BG * (1.06 - 0.24 * r2);

  // Optional ultra-faint microscopy coordinate micro-reticle
  if (uShowGrid > 0.5) {
    vec2 g = abs(fract(simUv * 8.0 - 0.5) - 0.5) / fwidth(simUv * 8.0);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    bg += vec3(0.015, 0.028, 0.045) * line;
  }

  vec3 col = bg + baseCol + uBloomStrength * bloomCol;
  // Soft filmic shoulder to preserve glowing pastel cores without harsh clipping
  col = col / (1.0 + 0.16 * max(col - 0.85, vec3(0.0)));
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// ---------- WebGL2 Helpers ----------

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error:\n${log}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  return prog;
}

function createTexture(gl, w, h, internalFormat, format, type, filter, wrap, data = null) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, data);
  return tex;
}

function createFBO(gl, tex) {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
  return fb;
}

function normalizePalette(pal) {
  const flat = new Float32Array(15);
  for (let i = 0; i < 5; i++) {
    flat[i * 3 + 0] = pal.colors[i][0] / 255.0;
    flat[i * 3 + 1] = pal.colors[i][1] / 255.0;
    flat[i * 3 + 2] = pal.colors[i][2] / 255.0;
  }
  const acc = [
    pal.colors[3][0] / 255.0,
    pal.colors[3][1] / 255.0,
    pal.colors[3][2] / 255.0,
  ];
  return { flat, acc };
}

// ---------- Main LeniaEngine Class ----------

export class LeniaEngine {
  constructor(canvas, speciesList) {
    this.canvas = canvas;
    this.speciesList = speciesList;

    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      throw new Error("WebGL2 is not supported in this browser.");
    }
    this.gl = gl;

    // Determine float render-target format (RGBA32F preferred, RGBA16F fallback)
    const extFloat = gl.getExtension("EXT_color_buffer_float");
    const extHalf = gl.getExtension("EXT_color_buffer_half_float");
    if (extFloat) {
      this.floatInternal = gl.RGBA32F;
      this.precisionLabel = "FP32";
    } else if (extHalf) {
      this.floatInternal = gl.RGBA16F;
      this.precisionLabel = "FP16";
    } else {
      throw new Error("WebGL2 floating-point framebuffers are not supported on this GPU.");
    }

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    // Compile programs
    this.progPack = createProgram(gl, QUAD_VS, PACK_FS);
    this.progStockham = createProgram(gl, QUAD_VS, STOCKHAM_FS);
    this.progMul = createProgram(gl, QUAD_VS, MUL_FS);
    this.progUpdate = createProgram(gl, QUAD_VS, UPDATE_FS);
    this.progStamp = createProgram(gl, QUAD_VS, STAMP_FS);
    this.progTrail = createProgram(gl, QUAD_VS, TRAIL_FS);
    this.progColorize = createProgram(gl, QUAD_VS, COLORIZE_FS);
    this.progBloomExtract = createProgram(gl, QUAD_VS, BLOOM_EXTRACT_FS);
    this.progBlur = createProgram(gl, QUAD_VS, BLUR_FS);
    this.progComposite = createProgram(gl, QUAD_VS, COMPOSITE_FS);

    // Simulation ping-pong textures (512x512 float, NEAREST + CLAMP_TO_EDGE)
    const mkSim = () => {
      const tex = createTexture(gl, GRID_N, GRID_N, this.floatInternal, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
      return { tex, fbo: createFBO(gl, tex) };
    };
    this.state = [mkSim(), mkSim()];
    this.stateIdx = 0;
    this.fft01 = [mkSim(), mkSim()];
    this.fft23 = [mkSim(), mkSim()];
    this.trail = [mkSim(), mkSim()];
    this.trailIdx = 0;

    // Kernel spectrum textures (2 pairs: ch0+1 and ch2+3)
    this.kernelTex01 = createTexture(gl, GRID_N, GRID_N, this.floatInternal, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
    this.kernelTex23 = createTexture(gl, GRID_N, GRID_N, this.floatInternal, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);

    // Display color & half-res bloom buffers (RGBA8 with LINEAR + REPEAT!)
    const mkVis = (size) => {
      const tex = createTexture(gl, size, size, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT);
      return { tex, fbo: createFBO(gl, tex) };
    };
    this.colorBuf = mkVis(GRID_N);
    this.bloomA = mkVis(GRID_N >> 1);
    this.bloomB = mkVis(GRID_N >> 1);

    // Precompute all 6 species kernel spectra on CPU once
    this.kernelSpectra = speciesList.map((sp) => computeKernelSpectrum(sp.genome, GRID_N));
    this.spriteTextures = new Array(speciesList.length).fill(null);

    // Active runtime configuration
    this.mode = 1; // 0=single, 1=reef (4-ch), 2=symbiosis (2-ch exact)
    this.channelSpecies = [0, 1, 3, 5];
    this.activeMask = [1, 1, 1, 1];
    this.paletteOverrides = [null, null, null, null];
    this.reefCoupling = 0.0;
    this.symCoupling = [0.30, 0.12];

    // Camera & visual parameters
    this.camCenter = [0.5, 0.5];
    this.zoom = 1.0;
    this.bloomStrength = 0.55;
    this.trailDecay = 0.91;
    this.trailOpacity = 0.42;
    this.showGrid = false;
    this.stepCount = 0;

    this.uploadChannelKernels();
  }

  async loadSprites() {
    const gl = this.gl;
    await Promise.all(
      this.speciesList.map((sp, idx) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement("canvas");
            c.width = sp.seedSize;
            c.height = sp.seedSize;
            const ctx = c.getContext("2d");
            ctx.drawImage(img, 0, 0);
            const rgba = ctx.getImageData(0, 0, sp.seedSize, sp.seedSize).data;
            const gray = new Uint8Array(sp.seedSize * sp.seedSize);
            for (let i = 0; i < gray.length; i++) gray[i] = rgba[i * 4];
            const tex = createTexture(
              gl,
              sp.seedSize,
              sp.seedSize,
              gl.R8,
              gl.RED,
              gl.UNSIGNED_BYTE,
              gl.LINEAR,
              gl.CLAMP_TO_EDGE,
              gray
            );
            this.spriteTextures[idx] = tex;
            resolve();
          };
          img.onerror = reject;
          img.src = sp.seedPng;
        })
      )
    );
  }

  configureChannels({ mode, speciesIndices, activeMask, paletteOverrides = null, reefCoupling = 0.0, symCoupling = [0.30, 0.12] }) {
    this.mode = mode === "single" ? 0 : mode === "symbiosis" ? 2 : 1;
    this.channelSpecies = [...speciesIndices];
    this.activeMask = [...activeMask];
    this.paletteOverrides = paletteOverrides ? [...paletteOverrides] : [null, null, null, null];
    this.reefCoupling = reefCoupling;
    this.symCoupling = [...symCoupling];
    this.uploadChannelKernels();
  }

  uploadChannelKernels() {
    const gl = this.gl;
    const packPair = (idxA, idxB, targetTex) => {
      const kA = this.kernelSpectra[idxA];
      const kB = this.kernelSpectra[idxB];
      const buf = new Float32Array(GRID_N * GRID_N * 4);
      for (let i = 0; i < GRID_N * GRID_N; i++) {
        buf[i * 4 + 0] = kA.re[i];
        buf[i * 4 + 1] = kA.im[i];
        buf[i * 4 + 2] = kB.re[i];
        buf[i * 4 + 3] = kB.im[i];
      }
      gl.bindTexture(gl.TEXTURE_2D, targetTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID_N, GRID_N, gl.RGBA, gl.FLOAT, buf);
    };
    packPair(this.channelSpecies[0], this.channelSpecies[1], this.kernelTex01);
    packPair(this.channelSpecies[2], this.channelSpecies[3], this.kernelTex23);
  }

  clear() {
    const gl = this.gl;
    gl.viewport(0, 0, GRID_N, GRID_N);
    gl.clearColor(0, 0, 0, 0);
    for (const buf of [...this.state, ...this.trail]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buf.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.stepCount = 0;
  }

  stampSpecies(channel, speciesIdx, worldX, worldY, angleRad = 0.0, scale = 1.0) {
    const gl = this.gl;
    const spriteTex = this.spriteTextures[speciesIdx];
    if (!spriteTex) return;

    const src = this.state[this.stateIdx];
    const dst = this.state[1 - this.stateIdx];

    gl.viewport(0, 0, GRID_N, GRID_N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.useProgram(this.progStamp);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(gl.getUniformLocation(this.progStamp, "uState"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, spriteTex);
    gl.uniform1i(gl.getUniformLocation(this.progStamp, "uSprite"), 1);

    gl.uniform2f(gl.getUniformLocation(this.progStamp, "uCenter"), ((worldX % GRID_N) + GRID_N) % GRID_N, ((worldY % GRID_N) + GRID_N) % GRID_N);
    gl.uniform1f(gl.getUniformLocation(this.progStamp, "uAngle"), angleRad);
    gl.uniform1f(gl.getUniformLocation(this.progStamp, "uScale"), scale);
    gl.uniform1i(gl.getUniformLocation(this.progStamp, "uChannel"), channel);
    gl.uniform1f(gl.getUniformLocation(this.progStamp, "uErase"), 0.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.stateIdx = 1 - this.stateIdx;
  }

  eraseAt(worldX, worldY) {
    const gl = this.gl;
    const src = this.state[this.stateIdx];
    const dst = this.state[1 - this.stateIdx];

    gl.viewport(0, 0, GRID_N, GRID_N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.useProgram(this.progStamp);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(gl.getUniformLocation(this.progStamp, "uState"), 0);
    gl.uniform2f(gl.getUniformLocation(this.progStamp, "uCenter"), ((worldX % GRID_N) + GRID_N) % GRID_N, ((worldY % GRID_N) + GRID_N) % GRID_N);
    gl.uniform1f(gl.getUniformLocation(this.progStamp, "uErase"), 1.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.stateIdx = 1 - this.stateIdx;
  }

  _runFFT2D(pairBufs, startIdx, dir) {
    const gl = this.gl;
    gl.useProgram(this.progStockham);
    const locSrc = gl.getUniformLocation(this.progStockham, "uSrc");
    const locAxis = gl.getUniformLocation(this.progStockham, "uAxis");
    const locL = gl.getUniformLocation(this.progStockham, "uL");
    const locDir = gl.getUniformLocation(this.progStockham, "uDir");

    gl.uniform1i(locSrc, 0);
    gl.uniform1f(locDir, dir);

    let idx = startIdx;
    // Horizontal stages (X)
    gl.uniform1i(locAxis, 0);
    for (let s = 0; s < LOG2_N; s++) {
      const dstIdx = 1 - idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, pairBufs[dstIdx].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pairBufs[idx].tex);
      gl.uniform1i(locL, 1 << s);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      idx = dstIdx;
    }
    // Vertical stages (Y)
    gl.uniform1i(locAxis, 1);
    for (let s = 0; s < LOG2_N; s++) {
      const dstIdx = 1 - idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, pairBufs[dstIdx].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pairBufs[idx].tex);
      gl.uniform1i(locL, 1 << s);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      idx = dstIdx;
    }
    return idx;
  }

  step() {
    const gl = this.gl;
    gl.viewport(0, 0, GRID_N, GRID_N);
    const curState = this.state[this.stateIdx];

    // 1. Pack & Forward FFT for pair 01 (always needed)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft01[0].fbo);
    gl.useProgram(this.progPack);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curState.tex);
    gl.uniform1i(gl.getUniformLocation(this.progPack, "uState"), 0);
    gl.uniform1i(gl.getUniformLocation(this.progPack, "uPair"), 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const f01Idx = this._runFFT2D(this.fft01, 0, 1.0);

    let pot01Idx;
    let pot23Idx = 0;

    if (this.mode === 0) {
      // Single-species mode: multiply fft01 * kernelTex01 -> inverse FFT
      const mulDst = 1 - f01Idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft01[mulDst].fbo);
      gl.useProgram(this.progMul);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fft01[f01Idx].tex);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uFieldFFT"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.kernelTex01);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uKernelFFT"), 1);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uSwapField"), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      pot01Idx = this._runFFT2D(this.fft01, mulDst, -1.0);
    } else if (this.mode === 2) {
      // Exact 2-channel Endosymbiosis:
      // fft01 -> (F0*K0, F1*K1) => (U00, U11)
      // fft23 -> (F1*K0, F0*K1) => (U10, U01)
      gl.useProgram(this.progMul);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fft01[f01Idx].tex);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uFieldFFT"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.kernelTex01);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uKernelFFT"), 1);

      // Cross multiply into fft23[0] BEFORE overwriting fft01
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft23[0].fbo);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uSwapField"), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Self multiply into fft01[1 - f01Idx]
      const mulDst = 1 - f01Idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft01[mulDst].fbo);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uSwapField"), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      pot01Idx = this._runFFT2D(this.fft01, mulDst, -1.0);
      pot23Idx = this._runFFT2D(this.fft23, 0, -1.0);
    } else {
      // 4-channel Reef mode: also pack & FFT pair 23
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft23[0].fbo);
      gl.useProgram(this.progPack);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, curState.tex);
      gl.uniform1i(gl.getUniformLocation(this.progPack, "uState"), 0);
      gl.uniform1i(gl.getUniformLocation(this.progPack, "uPair"), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const f23Idx = this._runFFT2D(this.fft23, 0, 1.0);

      gl.useProgram(this.progMul);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uFieldFFT"), 0);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uKernelFFT"), 1);
      gl.uniform1i(gl.getUniformLocation(this.progMul, "uSwapField"), 0);

      const mul01Dst = 1 - f01Idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft01[mul01Dst].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fft01[f01Idx].tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.kernelTex01);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const mul23Dst = 1 - f23Idx;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fft23[mul23Dst].fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fft23[f23Idx].tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.kernelTex23);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      pot01Idx = this._runFFT2D(this.fft01, mul01Dst, -1.0);
      pot23Idx = this._runFFT2D(this.fft23, mul23Dst, -1.0);
    }

    // 2. Growth & state integration
    const nextState = this.state[1 - this.stateIdx];
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextState.fbo);
    gl.useProgram(this.progUpdate);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curState.tex);
    gl.uniform1i(gl.getUniformLocation(this.progUpdate, "uState"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.fft01[pot01Idx].tex);
    gl.uniform1i(gl.getUniformLocation(this.progUpdate, "uPot01"), 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.fft23[pot23Idx].tex);
    gl.uniform1i(gl.getUniformLocation(this.progUpdate, "uPot23"), 2);

    const g0 = this.speciesList[this.channelSpecies[0]].genome;
    const g1 = this.speciesList[this.channelSpecies[1]].genome;
    const g2 = this.speciesList[this.channelSpecies[2]].genome;
    const g3 = this.speciesList[this.channelSpecies[3]].genome;

    gl.uniform4f(gl.getUniformLocation(this.progUpdate, "uMu"), g0.mu, g1.mu, g2.mu, g3.mu);
    gl.uniform4f(
      gl.getUniformLocation(this.progUpdate, "uInv2Sig2"),
      0.5 / (g0.sigma * g0.sigma),
      0.5 / (g1.sigma * g1.sigma),
      0.5 / (g2.sigma * g2.sigma),
      0.5 / (g3.sigma * g3.sigma)
    );
    gl.uniform4fv(gl.getUniformLocation(this.progUpdate, "uActiveMask"), this.activeMask);
    gl.uniform1i(gl.getUniformLocation(this.progUpdate, "uMode"), this.mode);
    gl.uniform1f(gl.getUniformLocation(this.progUpdate, "uReefCoupling"), this.reefCoupling);
    gl.uniform2f(gl.getUniformLocation(this.progUpdate, "uSymCoupling"), this.symCoupling[0], this.symCoupling[1]);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.stateIdx = 1 - this.stateIdx;
    this.stepCount++;

    // 3. Update decaying light-painting trail buffer
    const curTrail = this.trail[this.trailIdx];
    const nextTrail = this.trail[1 - this.trailIdx];
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextTrail.fbo);
    gl.useProgram(this.progTrail);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curTrail.tex);
    gl.uniform1i(gl.getUniformLocation(this.progTrail, "uTrail"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.state[this.stateIdx].tex);
    gl.uniform1i(gl.getUniformLocation(this.progTrail, "uState"), 1);
    gl.uniform1f(gl.getUniformLocation(this.progTrail, "uDecay"), this.trailDecay);
    gl.uniform1f(gl.getUniformLocation(this.progTrail, "uGain"), 0.55);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.trailIdx = 1 - this.trailIdx;
  }

  render() {
    const gl = this.gl;
    const curState = this.state[this.stateIdx];
    const curTrail = this.trail[this.trailIdx];

    // 1. Colorize 4 channels -> colorBuf (512x512)
    gl.viewport(0, 0, GRID_N, GRID_N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.colorBuf.fbo);
    gl.useProgram(this.progColorize);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, curState.tex);
    gl.uniform1i(gl.getUniformLocation(this.progColorize, "uState"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, curTrail.tex);
    gl.uniform1i(gl.getUniformLocation(this.progColorize, "uTrail"), 1);

    const accFlat = new Float32Array(12);
    for (let ch = 0; ch < 4; ch++) {
      const pal = this.paletteOverrides[ch] || this.speciesList[this.channelSpecies[ch]].palette;
      const { flat, acc } = normalizePalette(pal);
      gl.uniform3fv(gl.getUniformLocation(this.progColorize, `uPal${ch}`), flat);
      accFlat[ch * 3 + 0] = acc[0];
      accFlat[ch * 3 + 1] = acc[1];
      accFlat[ch * 3 + 2] = acc[2];
    }
    gl.uniform3fv(gl.getUniformLocation(this.progColorize, "uAcc"), accFlat);
    gl.uniform4fv(gl.getUniformLocation(this.progColorize, "uActiveMask"), this.activeMask);
    gl.uniform1f(gl.getUniformLocation(this.progColorize, "uTrailOpacity"), this.trailOpacity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Half-res separable optical bloom (256x256)
    const halfN = GRID_N >> 1;
    gl.viewport(0, 0, halfN, halfN);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.useProgram(this.progBloomExtract);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.colorBuf.tex);
    gl.uniform1i(gl.getUniformLocation(this.progBloomExtract, "uColor"), 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Two Gaussian blur iterations for velvety deep-sea halo
    gl.useProgram(this.progBlur);
    const locBlurSrc = gl.getUniformLocation(this.progBlur, "uSrc");
    const locBlurDir = gl.getUniformLocation(this.progBlur, "uDir");
    gl.uniform1i(locBlurSrc, 0);

    for (let pass = 0; pass < 2; pass++) {
      // Horizontal
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
      gl.uniform2f(locBlurDir, 1.0 / halfN, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // Vertical
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
      gl.uniform2f(locBlurDir, 0.0, 1.0 / halfN);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // 3. Final full-bleed composite to screen
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    gl.viewport(0, 0, cw, ch);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.progComposite);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.colorBuf.tex);
    gl.uniform1i(gl.getUniformLocation(this.progComposite, "uColor"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
    gl.uniform1i(gl.getUniformLocation(this.progComposite, "uBloom"), 1);

    gl.uniform2f(gl.getUniformLocation(this.progComposite, "uResolution"), cw, ch);
    gl.uniform2f(gl.getUniformLocation(this.progComposite, "uCamCenter"), this.camCenter[0], this.camCenter[1]);
    gl.uniform1f(gl.getUniformLocation(this.progComposite, "uZoom"), this.zoom);
    gl.uniform1f(gl.getUniformLocation(this.progComposite, "uBloomStrength"), this.bloomStrength);
    gl.uniform1f(gl.getUniformLocation(this.progComposite, "uShowGrid"), this.showGrid ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / Math.max(rect.width, 1);
    const v = (clientY - rect.top) / Math.max(rect.height, 1); // 0 at top, 1 at bottom
    const aspect = rect.width / Math.max(rect.height, 1);
    const spanX = (aspect >= 1.0 ? 1.0 : aspect) / this.zoom;
    const spanY = (aspect >= 1.0 ? 1.0 / aspect : 1.0) / this.zoom;
    const simU = (((this.camCenter[0] + (u - 0.5) * spanX) % 1.0) + 1.0) % 1.0;
    const simV = (((this.camCenter[1] + (v - 0.5) * spanY) % 1.0) + 1.0) % 1.0;
    return [simU * GRID_N, simV * GRID_N];
  }
}
