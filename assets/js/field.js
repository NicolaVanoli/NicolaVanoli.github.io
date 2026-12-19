// The particle field: one WebGL2 point cloud that morphs between shapes as
// the page scrolls. Each draw blends two shapes (from, to) with a per-particle
// stagger, so a transition reads as particles flying, not a crossfade.
import * as shapes from './shapes.js';

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `#version 300 es
precision highp float;
in vec3 aFrom; in vec3 aTo;
in vec4 aColFrom; in vec4 aColTo;
in vec2 aMetaFrom; in vec2 aMetaTo;
in vec4 aRand;
uniform mat4 uProj;
uniform float uCamZ, uTanHalf, uAspect, uTime, uProgress, uIntro, uSize, uPR, uTurb, uMouseStr;
uniform vec4 uFromL, uToL;   // offset xyz, scale
uniform vec4 uFromR, uToR;   // tilt, spin, alpha, size
uniform vec2 uOver;          // from, to: 0 additive glow, 1 opaque dots
uniform vec2 uMouse;
uniform vec3 uShock;         // ndc x, ndc y, age in seconds
out vec4 vColor;
out float vOver;
${NOISE}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
vec3 place(vec3 p, vec4 L, vec4 R){ return rotX(R.x) * (rotY(R.y) * (p * L.w)) + L.xyz; }
void main(){
  float st = aRand.x * 0.4;
  float t = smoothstep(st, st + 0.6, uProgress);
  vec3 pF = place(aFrom, uFromL, uFromR);
  vec3 pT = place(aTo, uToL, uToR);
  vec3 p = mix(pF, pT, t);

  // Intro: the cloud bursts out of the shape centre, nearest particles first.
  float rr = clamp(length(mix(aFrom, aTo, t)) / 2.2, 0.0, 1.0);
  float e = smoothstep(rr * 0.55, rr * 0.55 + 0.45, uIntro);
  vec3 ctr = mix(uFromL.xyz, uToL.xyz, t);
  p = mix(ctr + (p - ctr) * 0.02, p, e);

  // Turbulence: always a little, a lot mid-transition.
  float bump = sin(t * 3.14159);
  float amp = 0.01 + bump * 0.42 + uTurb * 0.12 + (1.0 - e) * 0.2;
  vec3 q = p * 1.2 + vec3(0.0, 0.0, uTime * 0.12);
  p += vec3(snoise(q + aRand.w * 3.0), snoise(q + vec3(19.1, 7.3, 0.0)), snoise(q + vec3(3.7, 41.2, 11.0))) * amp;

  // Cursor: push away and swirl, in screen space.
  vec4 clip = uProj * vec4(p.x, p.y, p.z - uCamZ, 1.0);
  vec2 ndc = clip.xy / clip.w;
  vec2 dm = ndc - uMouse; dm.x *= uAspect;
  float dl = length(dm) + 1e-4;
  float f = smoothstep(0.32, 0.0, dl) * uMouseStr;
  vec2 push = dm / dl * f * 0.22 + vec2(-dm.y, dm.x) / dl * f * 0.1;

  // Click: an expanding shock ring.
  vec2 ds = ndc - uShock.xy; ds.x *= uAspect;
  float sl = length(ds) + 1e-4;
  float ring = exp(-pow((sl - uShock.z * 1.5) / 0.14, 2.0)) * exp(-uShock.z * 1.1);
  push += ds / sl * ring * 0.3;
  p.xy += push * clip.w * uTanHalf;
  p.z += ring * (aRand.w - 0.5) * 1.2;
  clip = uProj * vec4(p.x, p.y, p.z - uCamZ, 1.0);
  gl_Position = clip;

  vec4 c = mix(vec4(aColFrom.rgb, aColFrom.a * uFromR.z), vec4(aColTo.rgb, aColTo.a * uToR.z), t);
  vec2 meta = mix(aMetaFrom, aMetaTo, t);
  float pulse = pow(0.5 + 0.5 * sin(meta.x * 6.2831 - uTime * 1.7), 6.0);
  c.rgb *= mix(1.0, 0.5 + 1.8 * pulse, meta.y);
  c.rgb *= 0.88 + 0.12 * sin(uTime * 2.1 + aRand.z * 40.0);
  c.rgb += ring * 0.9;
  c.a *= e;
  vColor = c;
  vOver = mix(uOver.x, uOver.y, t);

  float size = mix(uFromR.w, uToR.w, t) * uSize * (0.55 + aRand.y * 0.9) * (1.0 + ring * 1.5);
  gl_PointSize = size * uPR * (uCamZ / clip.w);
}`;

const FRAG = /* glsl */ `#version 300 es
precision mediump float;
in vec4 vColor;
in float vOver;
uniform float uLight, uDim;
out vec4 o;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = dot(q, q) * 4.0;
  if (d > 1.0) discard;
  float glow = (1.0 - d); glow *= glow;
  float dot_ = smoothstep(1.0, 0.45, d);
  float a = mix(glow, mix(dot_, glow, 0.35), max(vOver, uLight * 0.7)) * vColor.a;
  a *= mix(uDim, 1.0, vOver);   // the shapes behind text fade; the photo never does
  // On paper the glowing shapes become ink: lightness flips, hue stays.
  // The photo (vOver = 1) always keeps its true colours.
  vec3 col = vColor.rgb;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, clamp(col + (1.0 - 2.0 * lum) * 0.72, 0.0, 1.0), uLight * (1.0 - vOver));
  o = vec4(col * a, a * mix(vOver, 1.0, uLight));
}`;

// Where each shape sits on screen. Units: x in half-widths, y in
// half-heights of the view at z = 0, so layouts survive any aspect ratio.
function layouts(aspect, wide) {
  const m = !wide;
  return {
    // Beside the manifesto on wide screens, below it on narrow ones, so the text stays readable.
    collision: { x: m ? 0 : 0.54, y: m ? -0.56 : 0.02, z: 0, s: m ? 0.28 : 0.6, tilt: 0.28, spin: 0, sway: 0.55, a: 1, size: 1, over: 0 },
    // The intro burst still fills the middle of the screen.
    intro: { x: 0, y: m ? 0.08 : 0.02, z: 0, s: m ? 0.62 : 1.12, tilt: 0.28, spin: 0, sway: 0.55, a: 1, size: 1, over: 0 },
    // The portrait normally follows the photo frame in the page (see setAnchor).
    portrait: { x: m ? 0 : 0.45, y: m ? 0.3 : 0, z: 0, s: m ? 0.5 : 0.9, tilt: 0, spin: 0, a: 1, size: 1, over: 1 },
    embeddings: { x: m ? 0 : 0.5, y: m ? 0.42 : 0.02, z: 0, s: m ? 0.55 : 0.95, tilt: 0.25, spin: 0.09, a: m ? 0.6 : 1, size: 1.1, over: 0 },
    network: { x: 0, y: m ? 0.3 : 0.04, z: -0.6, s: m ? 0.5 : 1.3, tilt: 0.12, spin: 0, sway: 0.5, a: m ? 0.4 : 0.5, size: 1, over: 0 },
    landscape: { x: m ? 0 : 0.42, y: m ? -0.5 : -0.35, z: 0, s: m ? 0.6 : 1.05, tilt: 0.55, spin: 0.05, a: m ? 0.5 : 0.85, size: 1, over: 0 },
    cloud: { x: 0, y: 0, z: 0, s: 1.2, tilt: 0, spin: 0.02, a: 0, size: 1, over: 0 },
    globe: { x: m ? 0 : 0.52, y: m ? 0.45 : 0.04, z: 0, s: m ? 0.55 : 0.92, tilt: 0.42, spin: 0.14, a: m ? 0.6 : 1, size: 1, over: 0 },
    ring: { x: 0, y: m ? 0.3 : -0.02, z: 0, s: m ? 0.62 : 1.25, tilt: 0.55, spin: 0, a: 1, size: 1, over: 0 },
  };
}

const ORDER = ['portrait', 'collision', 'embeddings', 'network', 'landscape', 'cloud', 'globe', 'ring'];

export class Field {
  constructor(canvas, { count, reduced = false, photo = 'images/nicola-web.jpg', light = false } = {}) {
    this.canvas = canvas;
    this.reduced = reduced;
    this.light = light ? 1 : 0;
    // Opacity of the shapes (not the photo), set from outside as the page scrolls.
    this.dim = 1;
    this.N = count;
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    this.ok = !!this.gl;
    this.time = 0;
    this.m = 0;
    this.seq = ['portrait'];
    this.pair = [-1, -1];
    // Intro, driven from outside: burst 0 -> 1 makes the cloud appear,
    // assemble 0 -> 1 flies it from the collision into the first shape.
    this.burst = reduced ? 1 : 0;
    this.assemble = 1;
    this.anchors = {};
    this.turb = 0;
    this.mouse = [10, 10];
    this.mouseS = [10, 10];
    this.mouseStr = 0;
    this.shockState = [0, 0, 99];
    this.spins = {};
    this.parallax = [0, 0];
    ORDER.forEach((k) => (this.spins[k] = 0));
    if (!this.ok) { this.ready = Promise.resolve(); return; }

    const N = this.N;
    this.shapes = {
      collision: shapes.collision(N), embeddings: shapes.embeddings(N), portrait: shapes.veil(N), network: shapes.network(N),
      landscape: shapes.landscape(N), cloud: shapes.cloud(N), globe: shapes.globe(N), ring: shapes.ring(N),
    };
    this.ready = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try { this.shapes.portrait = shapes.portrait(N, img); this.pair = [-1, -1]; } catch (e) { console.warn(e); }
        resolve();
      };
      img.onerror = () => resolve();
      img.src = photo;
    });
    this.#initGL();
    this.resize();
  }

  #initGL() {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    this.prog = prog;
    gl.useProgram(prog);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const N = this.N;
    this.buf = {};
    const attr = (name, size, data, usage) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      this.buf[name] = b;
    };
    attr('aFrom', 3, new Float32Array(N * 3), gl.DYNAMIC_DRAW);
    attr('aTo', 3, new Float32Array(N * 3), gl.DYNAMIC_DRAW);
    attr('aColFrom', 4, new Float32Array(N * 4), gl.DYNAMIC_DRAW);
    attr('aColTo', 4, new Float32Array(N * 4), gl.DYNAMIC_DRAW);
    attr('aMetaFrom', 2, new Float32Array(N * 2), gl.DYNAMIC_DRAW);
    attr('aMetaTo', 2, new Float32Array(N * 2), gl.DYNAMIC_DRAW);
    const r = shapes.rng(99);
    const rand = new Float32Array(N * 4);
    for (let i = 0; i < rand.length; i++) rand[i] = r();
    attr('aRand', 4, rand, gl.STATIC_DRAW);
    this.u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(prog, i).name;
      this.u[name] = gl.getUniformLocation(prog, name);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  resize() {
    if (!this.ok) return;
    const dpr = Math.min(window.devicePixelRatio || 1, this.N > 10000 ? 2 : 1.5);
    const w = window.innerWidth, h = window.innerHeight;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.aspect = w / h;
    this.wide = w >= 900;
    this.layout = layouts(this.aspect, this.wide);
    const fov = (35 * Math.PI) / 180;
    this.tanHalf = Math.tan(fov / 2);
    this.camZ = 4.5;
    const f = 1 / this.tanHalf, near = 0.1, far = 50;
    this.proj = new Float32Array([f / this.aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    // Point size scales with viewport height so density looks the same.
    this.size = Math.max(2.2, Math.min(5.2, h / 230)) * (this.wide ? 1 : 1.15);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setSequence(seq) { this.seq = seq; this.pair = [-1, -1]; }
  // Pin a shape to a box in the page: centre x, y and height in CSS pixels.
  setAnchor(name, box) { this.anchors[name] = box; }
  setMorph(m) { this.m = m; }
  setMouse(x, y, strength = 1) { this.mouse = [x, y]; this.mouseStr = strength; }
  setTurbulence(v) { this.turb = v; }
  setParallax(x, y) { this.parallax = [x, y]; }
  shock(x = 0, y = 0) { this.shockState = [x, y, 0]; }
  #upload(fromName, toName) {
    const gl = this.gl, A = this.shapes[fromName], B = this.shapes[toName];
    const set = (name, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[name]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
    set('aFrom', A.pos); set('aColFrom', A.col); set('aMetaFrom', A.meta);
    set('aTo', B.pos); set('aColTo', B.col); set('aMetaTo', B.meta);
  }

  #place(name) {
    const L = name === 'collision' && this.assemble < 1 ? this.layout.intro : this.layout[name];
    const halfH = this.camZ * this.tanHalf, halfW = halfH * this.aspect;
    const A = this.anchors[name];
    if (A) {
      // Flat at z = 0, no parallax: the dots must sit exactly on the box.
      return {
        L: [((A.x / this.w) * 2 - 1) * halfW, -((A.y / this.h) * 2 - 1) * halfH, 0, (A.h / this.h) * halfH],
        R: [0, 0, L.a, L.size],
        over: L.over,
      };
    }
    return {
      L: [L.x * halfW, L.y * halfH, L.z, L.s],
      R: [L.tilt + this.parallax[1] * 0.12, this.spins[name] + this.parallax[0] * 0.25, L.a, L.size],
      over: L.over,
    };
  }

  render(dt) {
    if (!this.ok) return;
    const gl = this.gl;
    dt = Math.min(dt, 0.05);
    if (!this.reduced) this.time += dt;
    for (const k of ORDER) {
      const L = this.layout[k];
      if (L.sway) this.spins[k] = this.reduced ? 0 : Math.sin(this.time * 0.22) * L.sway;
      else this.spins[k] += dt * L.spin * (this.reduced ? 0 : 1);
    }
    this.shockState[2] += dt;
    // Soften the cursor so the swirl trails it.
    const s = 1 - Math.exp(-dt * 10);
    this.mouseS[0] += (this.mouse[0] - this.mouseS[0]) * s;
    this.mouseS[1] += (this.mouse[1] - this.mouseS[1]) * s;

    const last = this.seq.length - 1;
    const m = Math.max(0, Math.min(last, this.m));
    const i = Math.min(Math.floor(m), Math.max(0, last - 1));
    let p = last === 0 ? 0 : m - i;
    // While assembling, the first pair runs backwards from its second shape.
    if (i === 0 && this.assemble < 1) p = 1 - this.assemble * (1 - p);
    const a = this.seq[i], b = this.seq[Math.min(i + 1, last)];
    if (this.pair[0] !== i || this.pair[1] !== b || this.pairKey !== a + b) {
      this.#upload(a, b);
      this.pair = [i, b];
      this.pairKey = a + b;
    }
    const F = this.#place(a), T = this.#place(b);
    const u = this.u;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(u.uProj, false, this.proj);
    gl.uniform1f(u.uCamZ, this.camZ);
    gl.uniform1f(u.uTanHalf, this.tanHalf);
    gl.uniform1f(u.uAspect, this.aspect);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uProgress, p);
    gl.uniform1f(u.uIntro, this.burst);
    gl.uniform1f(u.uLight, this.light);
    gl.uniform1f(u.uDim, this.dim);
    gl.uniform1f(u.uSize, this.size);
    gl.uniform1f(u.uPR, this.dpr);
    gl.uniform1f(u.uTurb, this.turb);
    gl.uniform1f(u.uMouseStr, this.mouseStr);
    gl.uniform4fv(u.uFromL, F.L);
    gl.uniform4fv(u.uToL, T.L);
    gl.uniform4fv(u.uFromR, F.R);
    gl.uniform4fv(u.uToR, T.R);
    gl.uniform2f(u.uOver, F.over, T.over);
    gl.uniform2f(u.uMouse, this.mouseS[0], this.mouseS[1]);
    gl.uniform3fv(u.uShock, this.shockState);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, this.N);
  }
}
