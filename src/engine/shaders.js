// GLSL for the stylised look: warm sun + hemisphere ambient, soft shadows, point lights, coloured fog.
const COMMON = `
precision highp float;
uniform vec3 uSunDir, uSunColor, uSkyAmbient, uGroundAmbient, uFogColor, uFogSunColor, uCamPos;
uniform float uFogDensity, uTime;
vec3 applyFog(vec3 col, vec3 wp){
  vec3 d = wp - uCamPos; float dist = length(d);
  float heightK = mix(1.0, 0.45, smoothstep(3.0, 38.0, wp.y));
  float f = 1.0 - exp(-pow(dist * uFogDensity * heightK, 1.35));
  float s = pow(max(dot(d / max(dist, 0.001), uSunDir), 0.0), 6.0);
  return mix(col, mix(uFogColor, uFogSunColor, s), clamp(f, 0.0, 1.0));
}
vec3 tonemap(vec3 c){ c = (c * (2.2 * c + 0.12)) / (c * (2.0 * c + 0.55) + 0.18); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 1.12)); }
`;

export const SCENE_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aColor;
layout(location=3) in float aEmissive; layout(location=4) in float aSway; layout(location=5) in mat4 aInstance; layout(location=9) in float aBone;
uniform mat4 uViewProj, uModel; uniform mat4 uBones[24]; uniform float uTime, uWind, uInstanced, uSkinned;
out vec3 vWorld, vNormal, vColor; out float vEmissive;
void main(){
  mat4 m = uSkinned > 0.5 ? uBones[int(aBone + 0.5)] : uInstanced > 0.5 ? uModel * aInstance : uModel;
  vec4 w = m * vec4(aPos, 1.0);
  float ph = w.x * 0.37 + w.z * 0.29;
  w.x += sin(uTime * 1.7 + ph) * aSway * uWind;
  w.z += cos(uTime * 1.3 + ph * 1.4) * aSway * uWind * 0.6;
  vWorld = w.xyz; vNormal = mat3(m) * aNormal; vColor = aColor; vEmissive = aEmissive;
  gl_Position = uViewProj * w;
}`;

export const SCENE_FS = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
in vec3 vWorld, vNormal, vColor; in float vEmissive;
uniform sampler2DShadow uShadowMap; uniform mat4 uShadowMatrix; uniform float uShadowTexel, uShadowOn, uGlow;
uniform vec4 uLightPos[12]; uniform vec3 uLightColor[12]; uniform int uLightCount;
out vec4 outColor;
float shadowAt(vec3 wp, vec3 n){
  if (uShadowOn < 0.5) return 1.0;
  vec4 s = uShadowMatrix * vec4(wp + n * 0.09, 1.0);
  vec3 p = s.xyz * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    sum += texture(uShadowMap, vec3(p.xy + vec2(float(x), float(y)) * uShadowTexel, p.z - 0.0012));
  float edge = smoothstep(0.38, 0.5, max(abs(p.x - 0.5), abs(p.y - 0.5)));
  return mix(sum / 9.0, 1.0, edge);
}
void main(){
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  float ndl = max(dot(n, uSunDir), 0.0);
  float wrap = max(dot(n, uSunDir) * 0.5 + 0.5, 0.0);
  float sh = ndl > 0.0 ? shadowAt(vWorld, n) : 1.0;
  vec3 amb = mix(uGroundAmbient, uSkyAmbient, n.y * 0.5 + 0.5);
  vec3 light = amb + uSunColor * (ndl * 0.88 + wrap * 0.12) * sh;
  for (int i = 0; i < 12; i++) {
    if (i >= uLightCount) break;
    vec3 L = uLightPos[i].xyz - vWorld; float d = length(L); float r = uLightPos[i].w;
    if (d < r) { float a = 1.0 - d / r; light += uLightColor[i] * a * a * (max(dot(n, L / d), 0.0) * 0.8 + 0.2); }
  }
  vec3 V = normalize(uCamPos - vWorld);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0) * max(dot(-V, uSunDir), 0.0);
  vec3 col = vColor * light + uSunColor * rim * 0.16 * sh;
  float e = clamp(vEmissive, 0.0, 1.0);
  float glow = vEmissive > 1.5 ? 1.0 : uGlow;   // 2 = always lit (flames), 1 = windows lit after dusk
  col = mix(col, vColor * 2.1, e * glow);
  outColor = vec4(tonemap(applyFog(col, vWorld)), 1.0);
}`;

export const DEPTH_VS = SCENE_VS;
export const DEPTH_FS = `#version 300 es
precision highp float; void main(){}`;

export const SKY_VS = `#version 300 es
out vec2 vNdc;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0; vNdc = p; gl_Position = vec4(p, 0.9999, 1.0); }`;

export const SKY_FS = `#version 300 es
${COMMON}
in vec2 vNdc; out vec4 outColor;
uniform vec3 uCamRight, uCamUp, uCamFwd, uZenith, uHorizon, uCloudColor; uniform float uStars, uCloudCover;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.13; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(uCamFwd + uCamRight * vNdc.x + uCamUp * vNdc.y);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uFogSunColor * pow(sd, 8.0) * 0.35 * (1.0 - h * 0.6);
  col += uSunColor * (smoothstep(0.9993, 0.9996, sd) * 2.2 + pow(sd, 600.0) * 0.6);
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.16) * 1.15 + vec2(uTime * 0.006, uTime * 0.002);
    float c = smoothstep(1.0 - uCloudCover, 1.18 - uCloudCover * 0.7, fbm(uv));
    vec3 cc = uCloudColor + uFogSunColor * pow(sd, 3.0) * 0.4;
    col = mix(col, cc, c * smoothstep(0.0, 0.16, d.y) * 0.85);
    vec2 sg = floor(d.xz / (d.y + 0.3) * 230.0);
    col += vec3(step(0.9965, hash(sg)) * uStars * (1.0 - c) * smoothstep(0.03, 0.3, d.y) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(sg + 3.0) * 20.0)));
  }
  float haze = 1.0 - smoothstep(0.0, 0.12 + uFogDensity * 14.0, d.y);
  col = mix(col, mix(uFogColor, uFogSunColor, pow(sd, 6.0)), haze);
  outColor = vec4(tonemap(col), 1.0);
}`;

export const WATER_VS = `#version 300 es
layout(location=0) in vec3 aPos;   // x, z, water depth
uniform mat4 uViewProj; uniform float uTime, uSwell;
out vec3 vWorld; out float vDepth;
float wave(vec2 p){ return sin(p.x*0.21 + uTime*1.1)*0.09 + sin(p.y*0.33 - uTime*1.35)*0.07 + sin((p.x+p.y)*0.57 + uTime*1.9)*0.035; }
void main(){
  vec2 p = aPos.xy; float calm = smoothstep(0.0, 2.2, aPos.z);
  vWorld = vec3(p.x, wave(p) * calm * uSwell, p.y); vDepth = aPos.z;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

export const WATER_FS = `#version 300 es
${COMMON}
in vec3 vWorld; in float vDepth; out vec4 outColor;
uniform vec3 uZenith, uHorizon;
void main(){
  vec2 p = vWorld.xz;
  vec2 g = vec2(0.0);
  vec3 W[5] = vec3[5](vec3(0.9,0.35,0.55), vec3(-0.4,1.1,0.8), vec3(1.7,-1.2,1.5), vec3(-2.3,-1.9,2.1), vec3(0.3,3.7,2.8));
  float A[5] = float[5](0.060, 0.045, 0.026, 0.016, 0.010);
  float fade = 1.0 / (1.0 + length(vWorld - uCamPos) * 0.025);
  for (int i = 0; i < 5; i++) g += W[i].xy * cos(dot(W[i].xy, p) + uTime * W[i].z) * A[i] * (i > 1 ? fade * 1.6 : 1.0);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(uCamPos - vWorld);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.5));
  sky += uFogSunColor * pow(max(dot(R, uSunDir), 0.0), 9.0) * 0.55;
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 4.0);
  vec3 deep = vec3(0.016, 0.10, 0.14), shallow = vec3(0.09, 0.31, 0.30);
  vec3 body = mix(shallow, deep, smoothstep(0.2, 3.2, vDepth)) * (uSkyAmbient * 1.35 + uSunColor * 0.3);
  vec3 col = mix(body, sky, clamp(fres, 0.0, 0.92));
  col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 260.0) * 3.2;
  float foam = smoothstep(0.55, 0.0, vDepth + sin(uTime * 1.6 + p.x * 0.7 + p.y * 0.4) * 0.14);
  foam *= 0.55 + 0.45 * sin(p.x * 3.1 + uTime) * sin(p.y * 2.7 - uTime * 0.8);
  col = mix(col, vec3(0.85, 0.9, 0.9) * (uSkyAmbient + uSunColor * 0.5), clamp(foam, 0.0, 1.0));
  float alpha = clamp(0.62 + vDepth * 0.25 + fres * 0.4, 0.0, 0.97);
  outColor = vec4(tonemap(applyFog(col, vWorld)), alpha);
}`;

export const PARTICLE_VS = `#version 300 es
layout(location=0) in vec4 aPosSize; layout(location=1) in vec4 aColor;
uniform mat4 uViewProj; uniform float uPixelScale; out vec4 vColor; out vec3 vWorld;
void main(){ gl_Position = uViewProj * vec4(aPosSize.xyz, 1.0); gl_PointSize = clamp(aPosSize.w * uPixelScale / gl_Position.w, 0.0, 96.0); vColor = aColor; vWorld = aPosSize.xyz; }`;

export const PARTICLE_FS = `#version 300 es
precision highp float; in vec4 vColor; out vec4 outColor;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, d) * vColor.a; if (a < 0.01) discard; outColor = vec4(vColor.rgb, a); }`;
