// Minimal scene graph.
import { mat4, compose, multiply } from '../core/math.js';

export class Node {
  constructor(mesh = null) {
    this.mesh = mesh; this.children = []; this.visible = true; this.castShadow = true;
    this.position = [0, 0, 0]; this.rotation = [0, 0, 0]; this.scale = [1, 1, 1];
    this.world = mat4(); this._local = mat4();
  }
  add(child) { this.children.push(child); return child; }
  remove(child) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); }
  update(parent) {
    const p = this.position, r = this.rotation, s = this.scale;
    compose(this._local, p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2]);
    if (parent) multiply(this.world, parent, this._local); else this.world.set(this._local);
    for (const c of this.children) if (c.visible) c.update(this.world);
  }
}
