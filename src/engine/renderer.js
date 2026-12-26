// WebGL2 renderer: shadow pass, sky, opaque (with instancing + frustum culling), water, particles.
import { mat4, multiply, perspective, ortho, lookAt, normalize, cross } from '../core/math.js';
import { STRIDE } from './geometry.js';
import * as S from './shaders.js';

const MAX_BONES = 24; // must match uBones in the shader

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser does not support WebGL2.');
    this.gl = gl;
    this.scenePrg = this.program(S.SCENE_VS, S.SCENE_FS);
    this.depthPrg = this.program(S.DEPTH_VS, S.DEPTH_FS);
    this.skyPrg = this.program(S.SKY_VS, S.SKY_FS);
    this.waterPrg = this.program(S.WATER_VS, S.WATER_FS);
    this.partPrg = this.program(S.PARTICLE_VS, S.PARTICLE_FS);
    this.view = mat4(); this.proj = mat4(); this.viewProj = mat4(); this.shadowMatrix = mat4();
    this.renderScale = 1; this.shadowsOn = true; this.drawDist = 320; this.cullEye = [0, 0, 0];
    this.stats = { draws: 0, tris: 0 };
    this.emptyVao = gl.createVertexArray();
    this.boneData = new Float32Array(MAX_BONES * 16);
    this.initParticles();
    this.setShadowSize(2048);
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('Shader compile: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program link: ' + gl.getProgramInfoLog(p));
    const cache = {};
    return { p, u: (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
  }

  /** Upload a mesh. `instances` is an optional array of 4x4 matrices. */
  mesh(data, instances = null) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const sizes = [3, 3, 3, 1, 1];
    let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, off * 4); off += n; });

    // Bounding sphere for culling.
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < data.length; i += STRIDE) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], data[i + k]); hi[k] = Math.max(hi[k], data[i + k]); }
    let center = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
    let radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;

    let instanceCount = 0;
    if (instances) {
      instanceCount = instances.length;
      const arr = new Float32Array(instanceCount * 16);
      instances.forEach((m, i) => arr.set(m, i * 16));
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ib);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      for (let c = 0; c < 4; c++) {
        gl.enableVertexAttribArray(5 + c);
        gl.vertexAttribPointer(5 + c, 4, gl.FLOAT, false, 64, c * 16);
        gl.vertexAttribDivisor(5 + c, 1);
      }
      const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
      for (const m of instances) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], m[12 + k]); b[k] = Math.max(b[k], m[12 + k]); }
      const pad = (radius + Math.hypot(...center)) * 1.8;
      center = [0, 1, 2].map((k) => (a[k] + b[k]) / 2);
      radius = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + pad;
    }
    gl.bindVertexArray(null);
    return { vao, count: data.length / STRIDE, instanceCount, center, radius };
  }

  /** Merge rigid parts into one mesh; each vertex remembers which part (bone) moves it. */
  skinMesh(parts) {
    if (parts.length > MAX_BONES) throw new Error('Too many parts for one skinned mesh');
    const data = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    const bones = new Float32Array(data.length / STRIDE);
    let off = 0;
    parts.forEach((p, i) => { data.set(p, off); bones.fill(i, off / STRIDE, (off + p.length) / STRIDE); off += p.length; });
    const mesh = this.mesh(data);
    const gl = this.gl;
    gl.bindVertexArray(mesh.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, bones, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(9);
    gl.vertexAttribPointer(9, 1, gl.FLOAT, false, 4, 0);
    gl.bindVertexArray(null);
    return mesh;
  }

  drawSkin(node, prg, planes) {
    const gl = this.gl, { mesh, parts } = node.skin, m = node.world;
    // One generous sphere around the whole character, big enough for a body lying on the ground.
    if (!planes.every((p) => p[0] * m[12] + p[1] * (m[13] + 0.9) + p[2] * m[14] + p[3] > -2.4)) return;
    for (let i = 0; i < parts.length; i++) this.boneData.set(parts[i].world, i * 16);
    gl.uniformMatrix4fv(prg.u('uBones[0]'), false, this.boneData, 0, parts.length * 16);
    gl.uniform1f(prg.u('uSkinned'), 1);
    gl.uniform1f(prg.u('uInstanced'), 0);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    gl.uniform1f(prg.u('uSkinned'), 0);
    this.stats.draws++;
    this.stats.tris += mesh.count / 3;
  }

  waterMesh(data) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    this.water = { vao, count: data.length / 3 };
  }

  initParticles() {
    const gl = this.gl;
    this.maxParticles = 900;
    this.particleData = new Float32Array(this.maxParticles * 8);
    this.partVao = gl.createVertexArray();
    gl.bindVertexArray(this.partVao);
    this.partBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
  }

  setShadowSize(size) {
    const gl = this.gl;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFbo); }
    this.shadowSize = size; this.shadowValid = false;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75) * this.renderScale;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  frustumPlanes(m) {
    const planes = [];
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
      const p = [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]];
      const l = Math.hypot(p[0], p[1], p[2]);
      planes.push(p.map((v) => v / l));
    }
    return planes;
  }

  drawNode(node, prg, planes, shadowPass) {
    if (!node.visible) return;
    if (node.skin && !(shadowPass && !node.castShadow)) this.drawSkin(node, prg, planes);
    const mesh = node.mesh, gl = this.gl;
    if (mesh && !(shadowPass && !node.castShadow)) {
      const m = node.world, c = mesh.center;
      const wx = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], wy = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13], wz = m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14];
      let near = true;
      if (mesh.radius < 70) { // far-off props, trees and houses are dropped well before the fog hides them
        const dx = wx - this.cullEye[0], dy = wy - this.cullEye[1], dz = wz - this.cullEye[2], lim = (shadowPass ? 70 : this.drawDist) + mesh.radius;
        near = dx * dx + dy * dy + dz * dz < lim * lim;
      }
      if (near && planes.every((p) => p[0] * wx + p[1] * wy + p[2] * wz + p[3] > -mesh.radius * 1.15)) {
        gl.uniformMatrix4fv(prg.u('uModel'), false, m);
        gl.uniform1f(prg.u('uInstanced'), mesh.instanceCount ? 1 : 0);
        gl.bindVertexArray(mesh.vao);
        let n = mesh.instanceCount;
        if (n > 8 && mesh.count > 150) { // far groves are thinned out (instances are scattered at random, so any prefix is an even sample)
          const dx = wx - this.cullEye[0], dz = wz - this.cullEye[2], d = Math.sqrt(dx * dx + dz * dz) - mesh.radius;
          const keep = shadowPass ? (d > 30 ? 0.5 : 1) : Math.max(0.3, 1 - Math.max(0, d - 70) / 160);
          n = Math.max(1, Math.round(n * keep));
        }
        if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, n);
        else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        this.stats.draws++;
        this.stats.tris += (mesh.count / 3) * Math.max(1, n);
      }
    }
    for (const child of node.children) this.drawNode(child, prg, planes, shadowPass);
  }

  commonUniforms(prg, env, cam, time) {
    const gl = this.gl;
    gl.uniform3fv(prg.u('uSunDir'), env.sunDir);
    gl.uniform3fv(prg.u('uSunColor'), env.sunColor);
    gl.uniform3fv(prg.u('uSkyAmbient'), env.skyAmbient);
    gl.uniform3fv(prg.u('uGroundAmbient'), env.groundAmbient);
    gl.uniform3fv(prg.u('uFogColor'), env.fogColor);
    gl.uniform3fv(prg.u('uFogSunColor'), env.fogSunColor);
    gl.uniform3fv(prg.u('uCamPos'), cam.eye);
    gl.uniform1f(prg.u('uFogDensity'), env.fogDensity);
    gl.uniform1f(prg.u('uTime'), time);
  }

  render(root, cam, env, lights, particles, focus, time) {
    const gl = this.gl;
    this.resize();
    this.stats.draws = 0; this.stats.tris = 0; this.cullEye = cam.eye;
    root.update(null);
    const aspect = this.canvas.width / this.canvas.height;
    const fov = aspect < 1 ? 2 * Math.atan(Math.tan(cam.fov / 2) * Math.min(1.35, 1 / Math.sqrt(aspect))) : cam.fov;
    perspective(this.proj, fov, aspect, 0.12, 700);
    lookAt(this.view, cam.eye, cam.target);
    multiply(this.viewProj, this.proj, this.view);

    // Shadow pass, centred on the focus point and snapped to texels to stop shimmering.
    const R = 34, texel = (R * 2) / this.shadowSize;
    const right = normalize(cross([0, 1, 0], env.sunDir)), up = cross(env.sunDir, right);
    const snap = (axis) => Math.round((focus[0] * axis[0] + focus[1] * axis[1] + focus[2] * axis[2]) / texel) * texel;
    const sr = snap(right), su = snap(up), sd = focus[0] * env.sunDir[0] + focus[1] * env.sunDir[1] + focus[2] * env.sunDir[2];
    const center = [0, 1, 2].map((k) => right[k] * sr + up[k] * su + env.sunDir[k] * sd);
    const lightView = lookAt(mat4(), [0, 1, 2].map((k) => center[k] + env.sunDir[k] * 90), center);
    // The shadow map is redrawn every second frame (the main pass keeps using the matrix it was drawn with).
    this.shadowTick = (this.shadowTick || 0) + 1;
    const redraw = this.shadowsOn && (this.shadowTick % 2 === 1 || !this.shadowValid);
    if (redraw) multiply(this.shadowMatrix, ortho(mat4(), -R, R, -R, R, 1, 200), lightView);

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (redraw) {
      this.shadowValid = true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.depthPrg.p);
      gl.uniformMatrix4fv(this.depthPrg.u('uViewProj'), false, this.shadowMatrix);
      gl.uniform1f(this.depthPrg.u('uTime'), time);
      gl.uniform1f(this.depthPrg.u('uWind'), env.wind);
      this.drawNode(root, this.depthPrg, this.frustumPlanes(this.shadowMatrix), true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Sky
    gl.depthMask(false);
    gl.useProgram(this.skyPrg.p);
    this.commonUniforms(this.skyPrg, env, cam, time);
    const v = this.view, th = Math.tan(fov / 2);
    gl.uniform3f(this.skyPrg.u('uCamRight'), v[0] * th * aspect, v[4] * th * aspect, v[8] * th * aspect);
    gl.uniform3f(this.skyPrg.u('uCamUp'), v[1] * th, v[5] * th, v[9] * th);
    gl.uniform3f(this.skyPrg.u('uCamFwd'), -v[2], -v[6], -v[10]);
    gl.uniform3fv(this.skyPrg.u('uZenith'), env.zenith);
    gl.uniform3fv(this.skyPrg.u('uHorizon'), env.horizon);
    gl.uniform3fv(this.skyPrg.u('uCloudColor'), env.cloudColor);
    gl.uniform1f(this.skyPrg.u('uStars'), env.stars);
    gl.uniform1f(this.skyPrg.u('uCloudCover'), env.cloudCover);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    // Opaque scene
    const prg = this.scenePrg;
    gl.useProgram(prg.p);
    this.commonUniforms(prg, env, cam, time);
    gl.uniformMatrix4fv(prg.u('uViewProj'), false, this.viewProj);
    gl.uniformMatrix4fv(prg.u('uShadowMatrix'), false, this.shadowMatrix);
    gl.uniform1f(prg.u('uWind'), env.wind);
    gl.uniform1f(prg.u('uGlow'), env.glow);
    gl.uniform1f(prg.u('uShadowOn'), this.shadowsOn ? 1 : 0);
    gl.uniform1f(prg.u('uShadowTexel'), 1.2 / this.shadowSize);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(prg.u('uShadowMap'), 0);
    const lp = new Float32Array(48), lc = new Float32Array(36);
    lights.slice(0, 12).forEach((l, i) => { lp.set([...l.pos, l.radius], i * 4); lc.set(l.color, i * 3); });
    gl.uniform4fv(prg.u('uLightPos[0]'), lp);
    gl.uniform3fv(prg.u('uLightColor[0]'), lc);
    gl.uniform1i(prg.u('uLightCount'), Math.min(12, lights.length));
    this.drawNode(root, prg, this.frustumPlanes(this.viewProj), false);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (this.water) {
      gl.useProgram(this.waterPrg.p);
      this.commonUniforms(this.waterPrg, env, cam, time);
      gl.uniformMatrix4fv(this.waterPrg.u('uViewProj'), false, this.viewProj);
      gl.uniform3fv(this.waterPrg.u('uZenith'), env.zenith);
      gl.uniform3fv(this.waterPrg.u('uHorizon'), env.horizon);
      gl.uniform1f(this.waterPrg.u('uSwell'), env.swell);
      gl.bindVertexArray(this.water.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.water.count);
      this.stats.draws++;
    }

    const count = Math.min(particles.length, this.maxParticles);
    if (count) {
      for (let i = 0; i < count; i++) this.particleData.set(particles[i], i * 8);
      gl.useProgram(this.partPrg.p);
      gl.uniformMatrix4fv(this.partPrg.u('uViewProj'), false, this.viewProj);
      gl.uniform1f(this.partPrg.u('uPixelScale'), this.canvas.height / (2 * Math.tan(fov / 2)));
      gl.bindVertexArray(this.partVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleData, 0, count * 8);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  /** World point to CSS pixels; returns {x, y, behind}. */
  project(p) {
    const m = this.viewProj;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    const k = Math.abs(w) || 1;
    return { x: ((x / k) * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - (y / k) * 0.5) * this.canvas.clientHeight, behind: w < 0 };
  }
}
