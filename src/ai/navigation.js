// A* over the hand-placed waypoint graph.
import { NODES, EDGES } from '../data/npcs.js';

const links = {};
for (const [a, b] of EDGES) {
  if (!NODES[a] || !NODES[b]) throw new Error(`Bad nav edge ${a}-${b}`);
  (links[a] ||= []).push(b);
  (links[b] ||= []).push(a);
}
const d = (a, b) => Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]);

export function nearestNode(x, z) {
  let best = null, bd = Infinity;
  for (const k in links) { const dist = Math.hypot(NODES[k][0] - x, NODES[k][1] - z); if (dist < bd) { bd = dist; best = k; } }
  return best;
}

export function findPath(from, to) {
  const open = new Set([from]), came = {}, g = { [from]: 0 };
  while (open.size) {
    let cur = null;
    for (const k of open) if (cur === null || g[k] + d(k, to) < g[cur] + d(cur, to)) cur = k;
    if (cur === to) { const path = [cur]; while (came[path[0]]) path.unshift(came[path[0]]); return path; }
    open.delete(cur);
    for (const n of links[cur] || []) {
      const cost = g[cur] + d(cur, n);
      if (g[n] === undefined || cost < g[n]) { g[n] = cost; came[n] = cur; open.add(n); }
    }
  }
  return null;
}
export { NODES, links };
