// 0.10.0: four more main chapters (8-11) between the cipher and the choice about the Accord.
// Travel: Greyhaven -> Lake Verrin -> Skall -> Harrowfield and the Hollow Chapel -> the Old Light -> Gull Isle.
const K = 'Kael';

export const LEDGER_HIDE = { pos: [31, -170] };
export const CHAPEL_NOTE = { pos: [-56, -232] };
export const LIGHT_LOG = { pos: [-58, 20] };
export const COVE_FIGHT = { pos: [-96, 196] };

export const CAMPAIGN2_QUESTS = {
  tomas_ledger: {
    title: "Chapter 8: Tomas's Ledger", type: 'Main story', reward: { silver: 60 }, next: 'quiet_clerk', rep: { honor: 2 },
    description: 'Isaure says her husband Tomas kept a private ledger of every sealed post the Chart Office ever gave him. He thought best at his fishing hide on Lake Verrin, far to the north of Greyhaven.',
    steps: [
      { holds: { isaure: 'isaurePost' }, objectives: [{ flag: 'isaure_ledger', text: 'Ask Lady Isaure whether Tomas left anything behind', target: { npc: 'isaure' } }] },
      { objectives: [{ flag: 'found_ledger', text: "Search Tomas's fishing hide on the south-west shore of Lake Verrin, north of Greyhaven", target: { pos: LEDGER_HIDE.pos } }] },
      { holds: { hakon: 'hakonPost' }, objectives: [{ flag: 'ledger_read', text: "Bring Tomas's ledger to Hakon at Skall Landing", target: { npc: 'hakon' } }] },
    ],
    epilogue: 'Between them, Hakon and the ledger name the last courier still alive: a clerk called Oswin Hale, who vanished in the north nine years ago.',
  },
  quiet_clerk: {
    title: 'Chapter 9: The Quiet Clerk', type: 'Main story', reward: { silver: 70 }, next: 'corporals_debt', rep: { honor: 2, influence: 2 },
    description: 'Oswin Hale copied every treaty the Chart Office ever sealed, then left. The ledger says his last letter went to Garrick at the Harrow Arms.',
    steps: [
      { objectives: [{ flag: 'garrick_oswin', text: 'Ask Garrick at the Harrow Arms, in Harrowfield, about Oswin Hale', target: { npc: 'garrick' } }] },
      { objectives: [{ flag: 'chapel_cleared', text: 'Drive the outlaws out of the Hollow Chapel, west of Harrowfield', target: { pos: [-58, -228] } }] },
      { objectives: [{ flag: 'found_oswin_note', text: "Search the chapel for the place where Oswin hid his last letter", target: { pos: CHAPEL_NOTE.pos } }] },
      { objectives: [{ flag: 'garrick_told', text: 'Show Oswin\'s letter to Garrick', target: { npc: 'garrick' } }] },
    ],
    epilogue: 'Oswin wrote it with his back against the altar: the man in Greyhaven who has been selling the quay\'s secrets to Westmere watches the harbour every night.',
  },
  corporals_debt: {
    title: "Chapter 10: The Corporal's Debt", type: 'Main story', reward: { silver: 70 }, next: 'salt_on_the_wind', rep: { honor: 1, influence: 2 },
    description: 'Back in Greyhaven, the harbour watch is the only thing that sees every ship come and go. Somebody uses it to speak to Westmere.',
    steps: [
      { holds: { bjorn: 'bjornPost' }, objectives: [{ flag: 'bjorn_tip', text: 'Ask Bjorn at the west stall who signals ships at night', target: { npc: 'bjorn' } }] },
      { objectives: [{ flag: 'found_signal_log', text: 'Search the foot of the Old Light for the signal log', target: { pos: LIGHT_LOG.pos } }] },
      { holds: { wace: 'quayC' }, objectives: [{ flag: 'wace_dealt', text: 'Confront Corporal Wace on the quay', target: { npc: 'wace' } }] },
    ],
    epilogue: 'The man who gave Marr your brother was never a villain. He was a tired man with a sister in a Westmere prison. It does not make it hurt less.',
  },
  salt_on_the_wind: {
    title: 'Chapter 11: Salt on the Wind', type: 'Main story', reward: { silver: 90 }, next: 'price_of_truth', rep: { honor: 2, fear: 1 },
    description: 'Wace\'s last signal told Marr where the Gull is going. Westmere scouts have already landed at Daren\'s Cove, and Astrid has something to tell you before you decide anything about the Accord.',
    steps: [
      { objectives: [{ flag: 'sailed_cove', text: "Sail the Gull to Daren's Cove", target: { pos: COVE_FIGHT.pos } }] },
      { objectives: [{ flag: 'cove_cleared', text: 'Defeat the Westmere scouts camped at the cove', target: { pos: COVE_FIGHT.pos } }] },
      { objectives: [{ flag: 'cove_astrid', text: 'Talk with Astrid once the beach is quiet', target: { npc: 'astrid' } }] },
    ],
    epilogue: 'The scouts are gone and Astrid has told you who taught her to read a star-sight. Whatever you choose next, you will not choose it alone.',
  },
};

export const CAMPAIGN2_NOTES = {
  isaure_ledger: 'Isaure says Tomas Verrin fished from a hide on Lake Verrin, in the north country, and wrote his best thoughts there.',
  found_ledger: "Tomas's ledger lists every sealed post and the clerk who copied it: Oswin Hale.",
  ledger_read: 'Hakon confirms Oswin Hale is the last courier alive. His last letter went to the Harrow Arms.',
  garrick_oswin: 'Garrick says Oswin Hale hid in the Hollow Chapel, west of Harrowfield, and that outlaws hold it now.',
  chapel_cleared: 'The Hollow Chapel is clear of outlaws.',
  found_oswin_note: "Oswin's last letter: Westmere has a man in Greyhaven who watches the harbour every night.",
  bjorn_tip: 'Bjorn says someone has been lighting the Old Light by night when no ship needs it.',
  found_signal_log: 'The Old Light signal log is written in Corporal Wace\'s hand.',
  wace_dealt: 'You have dealt with Corporal Wace.',
  cove_cleared: "The Westmere scouts at Daren's Cove are beaten.",
  cove_astrid: 'Astrid has told you who taught her to take a star-sight.',
};

/** Which enemy ids stand on the beach at Daren's Cove right now. */
export const coveOn = (q) => (q.active.has('salt_on_the_wind') && q.has('sailed_cove') && !q.has('cove_cleared') ? ['cove_a', 'cove_b', 'cove_c'] : []);

/** New props the player can examine. Added to EXAMINE in locations.js. */
export const CAMPAIGN2_EXAMINE = [
  { id: 'verrin_hide', pos: LEDGER_HIDE.pos, y: null, label: "Tomas's fishing hide", title: "Tomas's Fishing Hide", text: 'A sagging hide of reeds and driftwood above the water. Under a flat stone, wrapped in an oilskin that has kept out nine winters: a narrow ledger, closely written, with a Verrin knot on the cover.' },
  { id: 'chapel_note', pos: CHAPEL_NOTE.pos, y: null, label: 'Loose altar-stone', title: "Oswin's Hiding Place", text: 'Behind the loose altar-stone: a single folded letter, brown at the edges, and a clerk\'s pen worn to a stub.' },
  { id: 'light_log', pos: LIGHT_LOG.pos, y: null, label: 'Lamp-keeper\'s box', title: 'The Old Light Signal Log', text: 'A tarred box under the tower stair. Inside, a log of nights and hours, with a ship named beside each. It is a short, tidy hand, one you have seen on harbour passes.' },
];

export const CAMPAIGN2_SPAWNS = [
  { id: 'cove_a', type: 'wsoldier', group: 'cove', dormant: true, route: [[-92, 196], [-99, 197]] },
  { id: 'cove_b', type: 'wshield', group: 'cove', dormant: true, route: [[-96, 192]], face: 3.14 },
  { id: 'cove_c', type: 'wspear', group: 'cove', dormant: true, route: [[-101, 200], [-100, 195]] },
];

/** Examine results that change the quest log. id -> (game) => handled. */
export function storyExamine2(g, x) {
  const q = g.quests;
  const done = (title, text) => { g.ui.toast(title, text, 9000); return true; };
  if (x.id === 'verrin_hide') {
    if (q.stepIs('tomas_ledger', 1)) { q.set('found_ledger'); return done("Tomas's Fishing Hide", 'The ledger is dry. Every sealed post is listed, in a hand that never wastes a line. The last name is Oswin Hale, with the word "alive?" beside it.'); }
    return done("Tomas's Fishing Hide", q.has('found_ledger') ? 'Empty now. The water laps at the reeds the way it did when he sat here.' : 'A fisherman\'s hide. You have no reason to dig under the stones.');
  }
  if (x.id === 'chapel_note') {
    if (q.stepIs('quiet_clerk', 2)) { q.set('found_oswin_note'); return done("Oswin's Hiding Place", '"If you have found this, I am dead or running. The man who sells the quay at Greyhaven to Westmere keeps a log at the foot of the Old Light and signals by lamp. I never learned his name. - O.H."'); }
    return done("Oswin's Hiding Place", q.has('found_oswin_note') ? 'Only the pen stub remains.' : 'A loose stone. You have no reason to lift it yet.');
  }
  if (x.id === 'light_log') {
    if (q.stepIs('corporals_debt', 1)) { q.set('found_signal_log'); return done('The Old Light Signal Log', 'Week after week: ship, hour, lamp. The last entry is the Gull, dated tomorrow. Every page is signed with a corporal\'s small, tidy W.'); }
    return done('The Old Light Signal Log', q.has('found_signal_log') ? 'You have what you need from it.' : 'A box of damp pages. Nothing here you understand yet.');
  }
  return false;
}

export const CAMP2_DIALOGUES = {};

export function patchDialogues2(D) {
  const wrap = (id, fn) => { const o = D[id].start; D[id].start = (c) => fn(c) || o(c); };

  wrap('isaure', (c) => c.quest.stepIs('tomas_ledger', 0) ? 'ledger' : null);
  D.isaure.nodes.ledger = { lines: [['Isaure', 'Tomas never carried anything he had not copied first. A habit. A clerk\'s habit, and he said it kept him alive. He fished Lake Verrin to think; there is a hide on the south-west shore, under a flat stone.', 'neutral'],
    ['Isaure', 'I could not bear to go back. If it is still there, it is yours to read. Take it to Hakon. He can tell you what the names mean.', 'warm']], end: (c) => c.set('isaure_ledger') };

  wrap('hakon', (c) => c.quest.stepIs('tomas_ledger', 2) ? 'ledgerRead' : c.quest.active.has('tomas_ledger') ? 'ledgerHint' : null);
  Object.assign(D.hakon.nodes, {
    ledgerHint: { lines: [['Hakon', 'The hide, boy. South-west shore of the lake, under the flat stone. Bring it here.', 'neutral']] },
    ledgerRead: { lines: [['Hakon', '(He reads for a long while, turning each page with one finger.) Tomas never wasted a line. See here. Oswin Hale. The best forger of a clerk\'s hand I ever knew, and the only one who read what he copied.', 'neutral'],
      [K, 'Is he alive?', 'neutral'], ['Hakon', 'Nine years ago he went north with a chest of true copies and a bad cough. His last letter went to Garrick at the Harrow Arms. If Oswin lived, Garrick knows. If not, he will know that too.', 'worried']], end: (c) => c.set('ledger_read') },
  });

  wrap('garrick', (c) => c.quest.stepIs('quiet_clerk', 0) ? 'oswinAsk' : c.quest.stepIs('quiet_clerk', 3) ? 'oswinShown' : null);
  Object.assign(D.garrick.nodes, {
    oswinAsk: { lines: [[K, 'Garrick. I am looking for a clerk named Oswin Hale.', 'neutral'], ['Garrick', '(He puts down the cloth.) That name has not been said in this room for nine years. He boarded here one winter, coughing. He paid in ink instead of silver and I never minded.', 'worried'],
      ['Garrick', 'He lived out the cold in the Hollow Chapel, west of the village. It is full of outlaws now. If anything of his is left, it is under that altar. Be careful, boy. They have not been shy about the road.', 'stern']], end: (c) => c.set('garrick_oswin') },
    oswinShown: { lines: [[K, '(You show Garrick the letter.)', 'neutral'], ['Garrick', '(He reads it standing, the way he reads everything.) So he lived long enough to write it. That is more than I hoped. Here, a bowl on the house, and a coat for the road. He would have wanted you warm.', 'warm']], end: (c) => { c.set('garrick_told'); c.give('stew'); c.earn(10); } },
  });

  wrap('bjorn', (c) => c.quest.stepIs('corporals_debt', 0) ? 'lampTip' : null);
  D.bjorn.nodes.lampTip = { lines: [[K, 'Bjorn. Who lights the Old Light when no ship needs it?', 'stern'], ['Bjorn', 'You ask the right question, lad, to the right fat man. Three weeks now. Dusk, a short flash, a long flash, and a Westmere hull off the point an hour later. Someone keeps a log.', 'sly'],
    ['Bjorn', 'The box is under the stair, at the foot of the tower. I would look sooner than later. I have also been told I did not say that.', 'sly']], end: (c) => c.set('bjorn_tip') };

  wrap('wace', (c) => c.quest.stepIs('corporals_debt', 2) ? 'confront' : c.has('wace_dealt') ? 'afterDebt' : null);
  Object.assign(D.wace.nodes, {
    confront: { lines: [[K, '(You put the signal log on the rail beside him.)', 'stern'], ['Corporal Wace', '...I wondered how long it would take. Your brother, I wanted to say. It was my sister, Kael. A Westmere prison. They said her name every week.', 'worried'],
      ['Corporal Wace', 'I told them nothing that was not already known. I told myself that. I do not believe it.', 'stern']],
      choices: [
        { text: 'Make it right. Warn me when Westmere ships come.', next: 'wAlly', do: (c) => { c.repAdd({ honor: 2 }); c.set('wace_ally'); } },
        { text: 'Stand before the town and say it, Wace.', next: 'wTown', do: (c) => { c.repAdd({ honor: 1, fear: 2 }); c.set('wace_exposed'); } },
        { text: 'Silver, and I did not see this.', next: 'wBribe', do: (c) => { c.earn(40); c.repAdd({ honor: -3 }); c.set('wace_bought'); } },
      ] },
    wAlly: { lines: [['Corporal Wace', 'Then I will be your eyes on the quay. If a blue hull rounds the point, you will know before the lamp does. I owe you that, and more.', 'warm']], end: (c) => c.set('wace_dealt') },
    wTown: { lines: [['Corporal Wace', '(He takes off his gorget and sets it on the rail.) Then I will say it. And I will answer for it. Someone has to.', 'stern']], end: (c) => c.set('wace_dealt') },
    wBribe: { lines: [['Corporal Wace', 'Forty. It is more than they ever paid me. I hate that I understand why you offered.', 'worried']], end: (c) => c.set('wace_dealt') },
    afterDebt: { lines: [['Corporal Wace', (c) => c.has('wace_ally') ? 'Quiet on the point tonight. If that changes, I will find you.' : c.has('wace_exposed') ? 'The town knows now. They look at me differently. It is almost a relief.' : 'We do not speak of it. That was the deal.', 'neutral']] },
  });

  wrap('astrid', (c) => c.comp.has('astrid') && c.quest.stepIs('salt_on_the_wind', 2) ? 'coveTalk' : null);
  D.astrid.nodes.coveTalk = { lines: [['Astrid', '(She wipes her blade and sits on the boat\'s gunwale, looking at the cove instead of at you.) Tomas Verrin taught me to take a star-sight. I was fifteen. He said a navigator should always know where she is, even if nobody else does.', 'neutral'],
    ['Astrid', 'He vanished the winter after. I have been angry at the sea for nine years for the wrong reason. It was never the sea. It was whoever signed that paper.', 'stern'],
    [K, 'Then help me decide who gets it.', 'neutral'], ['Astrid', 'I will. I do not want it to end up in the hands of anyone who would sign it again. Come on. Isaure is waiting at Skall.', 'warm']], end: (c) => { c.set('cove_astrid'); c.comp.like('astrid', 3); } };

  D.marten = {
    start: (c) => (c.rep.shunned ? 'shun' : 'a'),
    nodes: {
      a: { lines: [['Marten', (c) => c.dinghy.owns() ? 'Back again. How is the little lady treating you? Dry bilge, I hope.' : 'Marten, ship dealer, hulls bought, sold and argued over. I cannot sell you a ship like the Gull, but I can sell you something that floats and does what it is told.', 'sly']],
        choices: [
          { text: 'What are you selling?', next: 'wares' },
          { text: (c) => 'Buy the dinghy (' + c.dinghy.price() + ' silver).', if: (c) => !c.dinghy.owns(), next: 'buy' },
          { text: 'Could you bring my dinghy back to the pier? (5 silver)', if: (c) => c.dinghy.owns() && c.silver >= 5, next: 'recall', do: (c) => { c.pay(5); c.dinghy.recall(); } },
          { text: 'Another time.' },
        ] },
      wares: { lines: [['Marten', 'A dinghy. Four planks and an opinion. Oars, a bench, a transom you can lean on. It cannot cross the sea like the Gull, but it goes where she cannot: along the pier legs, into the shallow bays, round the rocks.', 'sly'], ['Marten', 'It will not reach the shallows or pass through a pier. Treat her kindly and she will treat you kindly.', 'neutral']],
        choices: [{ text: (c) => 'Buy the dinghy (' + c.dinghy.price() + ' silver).', if: (c) => !c.dinghy.owns(), next: 'buy' }, { text: 'Not today.' }] },
      buy: { lines: [['Marten', (c) => c.rep.respected ? 'For you, a respected name on this quay: a discount. ' + c.dinghy.price() + ' silver, and she is yours.' : c.dinghy.price() + ' silver. I have not shorted anyone in twenty years, and I do not plan to start.', 'sly']],
        choices: [
          { text: (c) => 'Pay ' + c.dinghy.price() + ' silver.', if: (c) => c.silver >= c.dinghy.price(), next: 'bought', do: (c) => { c.pay(c.dinghy.price()); c.dinghy.acquire(); } },
          { text: 'I cannot afford it yet.', if: (c) => c.silver < c.dinghy.price(), next: 'poor' },
          { text: 'Too dear.' },
        ] },
      bought: { lines: [['Marten', 'Done. She is moored on the west side of the west pier, with a boy to mind her. Step down from the pier planks and take the oars. Mind the legs of the pier. They are older than I am.', 'warm']] },
      poor: { lines: [['Marten', 'Then come back with the silver. She will not run off. Well, she might, but not far.', 'sly']] },
      recall: { lines: [['Marten', 'Wherever you left her, my boy will fetch her round to the pier. Give him an hour of his own time.', 'neutral']] },
      shun: { lines: [['Marten', 'I have heard what they say about you on the quays. I do not sell boats to the kind of man whose name makes the harbour go quiet.', 'stern']] },
    },
  };
}
