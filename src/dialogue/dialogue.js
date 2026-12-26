// Plays dialogue graphs line by line with typewriter subtitles and numbered choices.
import { DIALOGUES } from '../data/dialogues.js';

export class DialogueRunner {
  constructor(ui, context, hooks) { this.ui = ui; this.context = context; this.hooks = hooks; this.active = null; this.voice = null; }

  start(npc) {
    const graph = DIALOGUES[npc.id];
    const ctx = this.context();
    this.active = { npc, graph, ctx };
    this.hooks.begin(npc);
    this.enter(graph.start(ctx));
  }

  enter(id) {
    const a = this.active;
    a.node = a.graph.nodes[id];
    if (!a.node) throw new Error(`Missing dialogue node ${a.npc.id}.${id}`);
    a.line = 0; a.choices = null;
    this.showLine();
  }

  showLine() {
    const a = this.active, [speaker, text, mood] = a.node.lines[a.line];
    a.speaker = speaker;
    a.text = typeof text === 'function' ? text(this.context()) : text;
    a.shown = 0;
    this.hooks.line(a.npc, speaker, mood);
    this.voice?.say(speaker, a.text, mood);
    this.ui.dialogueLine(speaker, '', speaker === a.npc.name ? a.npc.def.role : 'You');
  }

  update(dt) {
    const a = this.active;
    if (!a || a.shown >= a.text.length) { if (a) this.hooks.speaking(false); return; }
    a.shown = Math.min(a.text.length, a.shown + dt * 55);
    this.ui.dialogueText(a.text.slice(0, Math.floor(a.shown)));
    this.hooks.speaking(true);
    if (a.shown >= a.text.length) this.offerChoices();
  }

  offerChoices() {
    const a = this.active;
    this.ui.dialogueText(a.text);
    if (a.line < a.node.lines.length - 1 || !a.node.choices) return;
    const ctx = this.context();
    a.choices = a.node.choices.filter((c) => !c.if || c.if(ctx));
    this.ui.dialogueChoices(a.choices.map((c) => (typeof c.text === 'function' ? c.text(this.context()) : c.text)), (i) => this.choose(i));
  }

  advance() {
    const a = this.active;
    if (!a) return;
    if (a.shown < a.text.length) { a.shown = a.text.length; this.offerChoices(); return; }
    if (a.line < a.node.lines.length - 1) { a.line++; this.showLine(); return; }
    if (a.choices) return; // must pick
    a.node.end?.(this.context());
    if (a.node.next) { this.enter(a.node.next); return; }
    this.close();
  }

  choose(i) {
    const a = this.active, c = a?.choices?.[i];
    if (!c) return;
    c.do?.(this.context());
    if (c.next) this.enter(c.next);
    else { a.node.end?.(this.context()); this.close(); }
  }

  close() { const npc = this.active.npc; this.active = null; this.voice?.stop(); this.ui.dialogueHide(); this.hooks.end(npc); }
}
