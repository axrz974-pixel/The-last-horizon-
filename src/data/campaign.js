// Phase 10: chapters 6-10, two side missions, the new cast, the Hollow Tooth fight and the four endings.
// Everything here is data merged into quests.js, story.js and dialogues.js by their own files.
import { STAGES } from './settlement.js';
const K = 'Kael';

export const TIDESTONE = { pos: [104, 271] };
export const CACHE = { pos: [-91.2, 208.6] };
export const TOOTH_CHEST = { pos: [-68.5, 376.4] };

export const CAMPAIGN_QUESTS = {
  across_veyr: {
    title: 'Chapter 6: Across Veyr', type: 'Main story', reward: { silver: 40 }, next: 'old_friends', rep: { honor: 2, influence: 3 },
    description: 'The Gull is yours to sail. Daren worked this coast for years, and the people at Skall Landing may know what he was really carrying.',
    steps: [
      { objectives: [{ flag: 'sailed_skall', text: 'Sail the Gull to Skall Landing and berth at the pier', target: { pos: [112, 274] } }] },
      { holds: { ingrid: 'ingridPost' }, objectives: [{ flag: 'asked_ingrid', text: 'Find Ingrid at her post on the Skall quay and ask whether anyone knew Daren', target: { npc: 'ingrid' } }] },
      { holds: { hakon: 'hakonPost' }, objectives: [{ flag: 'met_hakon', text: 'Find old Hakon, the retired chartmaster, in the house on the west side', target: { npc: 'hakon' } }] },
      { objectives: [{ flag: 'read_tidestone', text: 'Examine the tide-stone on the north shore, where Daren carved a ring', target: { pos: TIDESTONE.pos } }] },
      { holds: { hakon: 'hakonPost' }, objectives: [{ flag: 'hakon_told', text: 'Tell Hakon what the stone says', target: { npc: 'hakon' } }] },
    ],
    epilogue: 'The stone gave Hakon a name for what your brother stole: the Tide Accord.',
  },
  old_friends: {
    title: 'Chapter 7: Old Friends', type: 'Main story', reward: { silver: 50 }, next: 'price_of_truth', rep: { honor: 2, influence: 3 },
    description: 'Daren, Hakon and a man named Tomas Verrin once carried secret post for Westmere. Daren hid something where he could always find it again.',
    steps: [
      { holds: { hakon: 'hakonPost' }, objectives: [{ flag: 'heard_chartoffice', text: 'Ask Hakon about the Chart Office', target: { npc: 'hakon' } }] },
      { objectives: [{ flag: 'daren_cache', text: "Search the old watch-post above Daren's Cove on Gull Isle", target: { pos: CACHE.pos } }] },
      { holds: { hakon: 'hakonPost' }, objectives: [{ flag: 'read_cipher', text: "Bring Daren's cipher slip to Hakon", target: { npc: 'hakon' } }] },
      { holds: { isaure: 'isaurePost' }, objectives: [{ flag: 'met_isaure', text: "Meet Lady Isaure Verrin, Tomas's widow, at the harbour", target: { npc: 'isaure' } }] },
    ],
    epilogue: 'The case is not at the cove. The slip says it is somewhere that signals ships: the Hollow Tooth, south of Gull Isle.',
  },
  price_of_truth: {
    title: 'Chapter 12: The Price of Truth', type: 'Main story', reward: { silver: 60 }, next: 'northern_passage',
    description: 'Three people want the Accord, and each has a different price. Hear all of them, then decide with Astrid who will have it.',
    steps: [
      { holds: { isaure: 'isaurePost', sten: 'stenPost', ingrid: 'ingridPost' }, objectives: [
        { flag: 'heard_isaure_offer', text: 'Hear Lady Isaure out, at the harbour', target: { npc: 'isaure' } },
        { flag: 'heard_sten_offer', text: 'Hear the stranger Sten, by the south houses', target: { npc: 'sten' } },
        { flag: 'read_marr_letter', text: 'Collect the letter Ingrid is holding for you, at her post on the quay', target: { npc: 'ingrid' } }] },
      { objectives: [{ flag: 'chose_side', text: 'Decide with Astrid who the Accord is for', target: { npc: 'astrid' } }] },
    ],
    epilogue: 'The choice is made. Whoever you chose, Marr will reach the Tooth first if you wait.',
  },
  northern_passage: {
    title: 'Chapter 13: The Northern Passage', type: 'Main story', reward: { silver: 80 }, next: 'last_horizon',
    description: 'Daren hid the sealed case at the Hollow Tooth signal station. Someone else has already guessed it.',
    steps: [
      { objectives: [{ flag: 'sailed_tooth', text: 'Sail the Gull to the Hollow Tooth, the lone rock south of Gull Isle', target: { pos: [-60, 360] } }] },
      { objectives: [{ flag: 'station_cleared', text: 'Clear the signal station of the men holding it', target: { pos: [-60, 380] } }] },
      { objectives: [{ flag: 'got_case', text: "Open the sealed case in the keeper's hut", target: { pos: TOOTH_CHEST.pos } }, { flag: 'read_accord', text: 'Read what is inside', target: { pos: TOOTH_CHEST.pos } }] },
    ],
    epilogue: 'You know now what Daren stole, and why Westmere sent a captain to the other end of the sea for it.',
  },
  last_horizon: {
    title: 'Chapter 14: The Last Horizon', type: 'Main story', reward: { silver: 150 }, rep: { honor: 3, influence: 4 },
    description: 'Captain Marr has followed you to the Tooth with Daren in irons. One of you leaves with the Accord.',
    steps: [
      { objectives: [{ flag: 'marr_beaten', text: 'Defeat Captain Marr at the signal station', target: { pos: [-60, 372] } }] },
      { holds: { daren: 'darenTooth' }, objectives: [{ flag: 'ending_done', text: 'Free Daren and decide what becomes of the Accord', target: { npc: 'daren' } }] },
    ],
    epilogue: 'The sea is open and the road is yours. The world goes on, and so can you.',
  },
  cove_roof: {
    title: 'A Roof for the Cove', type: 'Companion mission', reward: { silver: 40 }, rep: { honor: 2 },
    description: 'Astrid says a cove with no one living in it is only a good chart. Give it a roof and a neighbour.',
    steps: [
      { objectives: [{ flag: 'cove_built_house', text: "Build a cottage at Daren's Cove", target: { pos: [-96, 200] } }] },
      { objectives: [{ flag: 'cove_villager', text: 'Keep four food in the stockpile until a villager arrives', target: { pos: [-96, 200] } }] },
      { objectives: [{ flag: 'roof_told', text: 'Tell Astrid the cove has a neighbour', target: { npc: 'astrid' } }] },
    ],
    epilogue: 'Astrid keeps looking at the cottage chimney as though it were a lighthouse.',
  },
  ingrid_letter: {
    title: "Ingrid's Letter", type: 'Delivery job', reward: { silver: 25 },
    description: 'Ingrid has a letter for Hedda at the Salt Lantern in Greyhaven. They were girls together on Skall.',
    steps: [{ objectives: [{ flag: 'letter_delivered', text: 'Deliver Ingrid\'s letter to Hedda at the Salt Lantern', target: { npc: 'hedda' } }] }],
    epilogue: 'Hedda read it twice and then left the stew alone for the first time in your memory.',
  },
};

export const CAMPAIGN_NOTES = {
  met_hakon: 'Hakon, a retired Westmere chartmaster, lives at Skall Landing. He knew Daren.',
  read_tidestone: 'Daren carved a ring and three words on the Skall tide-stone: "Ask the Tooth."',
  heard_chartoffice: 'Daren, Hakon and Tomas Verrin carried secret post for the Westmere Chart Office. Daren left when he saw the Tide Accord.',
  daren_cache: 'Daren hid a cipher slip in the old watch-post above the cove.',
  read_cipher: 'The slip puts the sealed case at the Hollow Tooth, a signal station south of Gull Isle.',
  met_isaure: 'Lady Isaure Verrin speaks for the Free Ports League. Her husband Tomas died carrying the same secret.',
  chose_side: 'You decided who the Tide Accord is for. Marr will not wait.',
  sailed_tooth: 'The Hollow Tooth is a lone rock with a stone signal tower and a keeper\'s hut.',
  read_accord: 'The Tide Accord: Westmere and Vaskar secretly agree to divide the free coast harbours between them.',
  marr_beaten: 'Captain Marr is down. Daren is still in irons at the station.',
  ending_done: 'The Accord is settled. The sea is open.',
  cove_villager: 'A villager has moved into Daren\'s Cove.',
};

/** Which enemy ids stand on the Hollow Tooth right now. */
export function toothOn(q) {
  const guards = q.active.has('northern_passage') && q.has('sailed_tooth');
  const west = q.has('side_westmere');
  return {
    tooth: guards && !west ? ['tooth_a', 'tooth_b', 'tooth_c'] : [],
    tooth_v: guards && west ? ['toothv_a', 'toothv_b', 'toothv_c'] : [],
    tooth_boss: q.has('marr_arrived') && !q.has('marr_beaten') ? ['tooth_marr', 'tooth_e1', 'tooth_e2'] : [],
  };
}

const tail = (g) => {
  const r = g.rep, s = g.settlement, st = g.companions.state.astrid;
  return [
    r.respected ? 'Along the coast, Kael is spoken of as someone whose word holds.' : r.shunned ? 'Few harbours will trade with Kael now, and the ones that do count their change.' : 'Kael is known along the coast, and not much more.',
    r.dreaded ? 'Sailors lower their voices when the Gull passes.' : '',
    r.connected ? 'Letters from people who matter find their way to the cove.' : '',
    s.claimed ? `Daren's Cove is a ${STAGES[s.stage].name.toLowerCase()} now.` : 'The cove on Gull Isle is still only a circle on a chart.',
    st?.joined ? `Astrid, who is ${g.companions.mood('astrid')}, is still at the tiller.` : 'Astrid has gone her own way.',
  ].filter(Boolean).join(' ');
};
const ENDINGS = {
  end_league: { flag: 'ending_league', rep: { honor: 6, influence: 4 }, like: 8,
    card: 'THE OPEN PORTS. Isaure reads the Accord aloud in the League hall at Skall. Within a season every free harbour has heard it, and neither Westmere nor Vaskar dares take the coast now.',
    lines: [['Daren', 'You gave it away. After all that.', 'warm'], [K, 'I gave it back. It was never ours to keep.', 'warm'], ['Astrid', 'The coast will argue about this for fifty years. That is the sound of free people.', 'warm']] },
  end_vaskar: { flag: 'ending_vaskar', rep: { fear: 6, influence: 3, honor: -3 }, like: -8,
    card: 'THE JARL\'S COAST. Sten pays and the Vaskar fleet moves first. The free harbours learn what the Accord said only when the ships arrive. Kael is richer, and the Gull is remembered in the north for reasons that are not kind.',
    lines: [['Daren', 'Sten paid well. I would rather he had not.', 'stern'], [K, 'The cutter was coming either way.', 'stern'], ['Astrid', 'Tell yourself that on the long nights, Kael. I will tell myself something else.', 'stern']] },
  end_westmere: { flag: 'ending_westmere', rep: { influence: 6, honor: -4 }, like: -10,
    card: 'THE CHANCELLOR\'S PEACE. The Accord goes back to Westmere in exchange for a pardon with the Chancellor\'s own seal. Daren walks free, the Accord proceeds in the dark, and Kael learns that being forgiven by a government is not the same as being right.',
    lines: [['Marr', '(Marr, bleeding and quiet, takes the case without meeting your eyes.)', 'neutral'], ['Daren', 'We are pardoned. I wish that sounded better aloud.', 'worried'], ['Astrid', 'You bought your brother. I will not say you were wrong. I will not say you were right.', 'stern']] },
  end_alone: { flag: 'ending_alone', rep: { honor: 3, fear: 2 }, like: 5,
    card: 'ASH ON THE WATER. Kael burns the Accord in the keeper\'s brazier. No one gets the secret, and no one can prove it ever existed. The kings will have to go to war the usual way.',
    lines: [['Daren', 'Fourteen years of hiding paper, and you burn it in one minute.', 'warm'], [K, 'It burns quickly. That was my favourite thing about it.', 'sly'], ['Astrid', 'Whatever happens on this coast now, it did not happen because of us. I can sail with that.', 'warm']] },
};

function endScene(id) {
  const e = ENDINGS[id];
  return { beats: [
    { card: e.card, t: 7 },
    { shot: { eye: [-56, 3.5, 380], look: [-60, 3.2, 366] }, place: { player: [-60, 376, 3.14], daren: [-58, 370, 0.4], astrid: [-63, 374, 0.6] }, lines: e.lines },
    { card: (g) => tail(g), t: 8 },
    { fn: (g) => {
      const q = g.quests;
      g.rep.add(e.rep); g.companions.like('astrid', e.like);
      q.set(e.flag); q.set('daren_freed'); q.set('ending_done');
      g.npcs.settle(g.env, q.holds());
    } },
  ] };
}

export const CAMP_SCENES = {
  accord_read: { beats: [
    { shot: { eye: [-66, 3.6, 369], look: [-68.5, 3.0, 376.4] }, place: { player: [-67, 371, 3.9] }, lines: [
      [K, '(The case is Daren\'s: oilcloth, wax, a brass seal with a chart-wheel. Inside are four pages in a clerk\'s hand and two signatures.)', 'neutral'],
      [K, 'The harbours of the free coast, listed by name. Westmere takes the south, Vaskar the north. And "no aid shall be given to ports that refuse".', 'stern'],
      ['Astrid', 'That is not a treaty. That is a ledger of who will be sold.', 'stern'],
    ] },
    { fn: (g) => g.quests.set('read_accord') },
  ] },
  marr_arrives: { beats: [
    { card: 'DUSK. A cutter rounds the Hollow Tooth with no lights.', t: 3 },
    { fn: (g) => { g.env.hour = 18.8; g.env.update(0); g.teleport(-60, 380, 3.14); } },
    { shot: { eye: [-56, 3.4, 381], look: [-60, 3.0, 367] }, place: { player: [-60, 380, 3.14], marr: [-60, 368, 0], s1: [-64, 369, 0.3], s2: [-56, 369, -0.3], daren: [-58, 365, 0.5] }, lines: [
      ['Captain Marr', 'You were quicker than I wished and slower than you needed. Where is the case?', 'stern'],
      [K, 'Where is my brother?', 'stern'],
      ['Daren', 'Still in one piece, Kael, if you ignore the arms.', 'worried'],
      ['Captain Marr', 'The Chancellor wants it back, and I would like a quiet end to a loud year. One of us leaves this rock with the Accord.', 'stern'],
    ] },
    { fn: (g) => { g.quests.set('marr_arrived'); g.npcs.settle(g.env, g.quests.holds()); g.applyStory(); } },
  ] },
  end_league: endScene('end_league'),
  end_vaskar: endScene('end_vaskar'),
  end_westmere: endScene('end_westmere'),
  end_alone: endScene('end_alone'),
};

// Marr arrives whenever chapter 10 is active and Kael is on or near the Hollow Tooth, so it also works after loading a save.
export const CAMP_TRIGGERS = [
  { scene: 'marr_arrives', at: [-60, 375], r: 70, when: (q) => q.active.has('last_horizon') && !q.has('marr_arrived') },
];

/** Dialogues for new characters. */
export const CAMP_DIALOGUES = {
  hakon: { start: (c) => c.quest.stepIs('across_veyr', 2) ? 'meet' : c.quest.stepIs('across_veyr', 3) ? 'hint' : c.quest.stepIs('across_veyr', 4) ? 'told'
      : c.quest.stepIs('old_friends', 0) ? 'office' : c.quest.stepIs('old_friends', 1) ? 'search' : c.quest.stepIs('old_friends', 2) ? 'cipher'
      : c.has('ending_done') ? 'after' : c.rep.shunned ? 'shun' : 'a',
    nodes: {
      meet: { lines: [['Hakon', 'A Greyhaven face with Daren\'s jaw. Ingrid sent you. Sit, and do not touch the globe; it is older than you.', 'neutral'], [K, 'You knew my brother.', 'neutral'], ['Hakon', 'Knew him? I taught him to read a tide table. There is a stone on the north shore with a ring on it. He carved it the last time he came. Read it and come back; I will not say another word until I know you can read.', 'stern']], end: (c) => c.set('met_hakon') },
      hint: { lines: [['Hakon', 'The north shore, boy. A ring cut in the stone, and words under it. Go and look.', 'stern']] },
      told: { lines: [[K, 'The ring and three words. "Ask the Tooth."', 'neutral'], ['Hakon', '(He sits down slowly.) Then Daren kept it after all. Good lad. Come back when you have slept; I have a long story and it is not a happy one.', 'worried']], end: (c) => c.set('hakon_told') },
      office: { lines: [['Hakon', 'The Chart Office of Westmere. Three couriers: me, Tomas Verrin and your brother, who was nineteen and could not keep his opinions to himself.', 'neutral'], ['Hakon', 'We carried sealed post that the Chancellor could not send through his own ministers. Then Daren opened one. It was the Tide Accord, an agreement with Vaskar to sell the free harbours. He took the copy and left the same night.', 'stern'], ['Hakon', 'He would have hidden something where he could always find it. His old watch-post above that cove. Search it, and bring me what you find.', 'neutral']], end: (c) => c.set('heard_chartoffice') },
      search: { lines: [['Hakon', 'The watch-post above the cove, boy. If it is there, it is wrapped in tarred cloth.', 'neutral']] },
      cipher: { lines: [[K, 'A slip of waxed paper with a drawing of a tower and a number.', 'neutral'], ['Hakon', '(He holds it to the window.) Tomas\'s hand, not Daren\'s. A signal station, then; the Hollow Tooth. It stands on the rock south of Gull Isle, and the lamp has not been lit in ten years.', 'worried'], ['Hakon', 'Go and see Lady Isaure Verrin at the harbour. Tomas was her husband. She has been waiting nine years for someone to ask her about it.', 'warm']], end: (c) => c.set('read_cipher') },
      after: { lines: [['Hakon', (c) => c.has('ending_league') ? 'They are reading it aloud in every harbour. I have lived to hear the Chancellor squirm.' : c.has('ending_alone') ? 'Burnt, then. I would have kept a page. But I am old and you are not wrong.' : c.has('ending_vaskar') ? 'The Jarl\'s ships are at the Skall rocks. I hope the coin was good.' : 'A pardon. Well. Daren is alive, and that is better than most endings.', 'neutral']] },
      shun: { lines: [['Hakon', 'I have heard what you have done on this coast. I would rather not open my door wider.', 'stern']] },
      a: { lines: [['Hakon', 'The tide waits for nobody, boy, and neither do old men.', 'neutral']] },
    } },
  isaure: { start: (c) => c.quest.stepIs('old_friends', 3) ? 'meet' : c.quest.stepIs('price_of_truth', 0) && !c.has('heard_isaure_offer') ? 'offer'
      : c.has('side_vaskar') || c.has('side_westmere') ? 'cold' : c.has('ending_done') ? 'after' : c.rep.shunned ? 'shun' : 'a',
    nodes: {
      meet: { lines: [['Isaure', 'Hakon sent you. I can see it in the way you hold your hands. They are all the same, the people who bring bad news: stiff at the wrists.', 'neutral'], ['Isaure', 'My husband carried the second copy of the Accord. He was found in the Skall shallows. They called it a fishing accident. We do not fish at night.', 'stern'], ['Isaure', 'Find the case. Then come and talk. I speak for the Free Ports League, and we will make it worth your while.', 'warm']], end: (c) => c.set('met_isaure') },
      offer: { lines: [['Isaure', 'Here is my offer. Give the Accord to the League and we read it aloud in every harbour from here to Greyhaven. Neither king can be seen to break a promise once the whole coast has heard it.', 'warm'],
        ['Isaure', (c) => c.rep.respected ? 'You have a name along the quays as an honest man. That is worth more than silver to us, and it will count.' : c.rep.connected ? 'You are already known to powerful people. That makes us nervous, but it also makes you useful.' : 'The League pays nothing in advance. I can offer thirty silver towards the passage, and a place at our table.', 'neutral'], ['Isaure', 'Think about it, and about what silence has cost already.', 'stern']], end: (c) => c.set('heard_isaure_offer') },
      cold: { lines: [['Isaure', 'I will not speak to someone who has sold what my husband died carrying.', 'stern']] },
      shun: { lines: [['Isaure', 'The League cannot be seen with you. Mend your name first.', 'stern']] },
      after: { lines: [['Isaure', (c) => c.has('ending_league') ? 'There are fires in the harbours, Kael. They are not for war. They are for reading by.' : 'Whatever you chose, you chose. The League is still here.', 'warm']] },
      a: { lines: [['Isaure', 'The League keeps its books open. Come back when you have news.', 'neutral']] },
    } },
  sten: { start: (c) => c.quest.stepIs('price_of_truth', 0) && !c.has('heard_sten_offer') ? 'offer' : c.has('ending_done') ? 'after' : 'a',
    nodes: {
      offer: { lines: [['Sten', 'You are the brother. I am Sten, and I pay for things other people cannot sell. The Jarl-King of Vaskar would like the Accord quietly, and he is generous when he is not asked why.', 'sly'],
        ['Sten', (c) => c.rep.dreaded ? 'People tell me you leave men on the ground and walk on. That is a good reputation for what I need. One hundred and twenty silver.' : 'Eighty silver, on the day I hold the case. More if you are slower than the cutter.', 'sly'], [K, 'And the free harbours?', 'stern'], ['Sten', 'Will learn what happened when they see the ships. It is not personal. It rarely is.', 'neutral']], end: (c) => c.set('heard_sten_offer') },
      after: { lines: [['Sten', (c) => c.has('ending_vaskar') ? 'A pleasure doing business. Come north when you want more of it.' : 'You are the one who did not sell. I will remember it. I remember everything.', 'sly']] },
      a: { lines: [['Sten', 'I am waiting for the tide, like everyone else.', 'neutral']] },
    } },
};

/** Changes to existing dialogue trees. D is the DIALOGUES object. */
export function patchDialogues(D) {
  const wrap = (id, fn) => { const o = D[id].start; D[id].start = (c) => fn(c) || o(c); };
  wrap('ingrid', (c) => c.quest.stepIs('across_veyr', 1) ? 'asked' : c.quest.stepIs('price_of_truth', 0) && !c.has('read_marr_letter') ? 'marrLetter' : null);
  Object.assign(D.ingrid.nodes, {
    asked: { lines: [['Ingrid', 'Daren? The Westmere trader who never haggled? Everyone knew him. He took tea with old Hakon, the chartmaster, on the west side. The house with the globe in the window.', 'warm'], ['Ingrid', 'Hakon does not like visitors. Tell him I sent you; he owes me three jars of amber.', 'sly']], end: (c) => c.set('asked_ingrid') },
    marrLetter: { lines: [['Ingrid', 'A man in a Westmere coat left this for you three days ago. He paid for my silence. I decided it was not for sale.', 'worried'], ['Ingrid', (c) => c.rep.connected ? '"To Kael of Greyhaven, whose name is known in the Chancellor\'s ledgers. Bring us the case and your brother is a free man with a pardon. Capt. Marr."' : '"To Kael of Greyhaven. Your brother is alive. Bring us the case and the Chancellor will hear of it with gratitude. Capt. Marr."', 'neutral']], end: (c) => c.set('read_marr_letter') },
    letterOffer: { lines: [['Ingrid', 'Hedda keeps the Salt Lantern in Greyhaven. We were girls together. Take her this, and do not read it. It is only gossip.', 'warm']], end: (c) => c.quest.start('ingrid_letter') },
  });
  D.ingrid.nodes.a.choices.unshift({ text: 'Is there anything I can carry for you?', if: (c) => c.quest.ready('ingrid_letter') && c.quest.done.includes('across_veyr'), next: 'letterOffer' });

  wrap('hedda', (c) => c.quest.stepIs('ingrid_letter', 0) ? 'letter' : null);
  D.hedda.nodes.letter = { lines: [['Hedda', '(She reads in silence.) Ingrid has not changed. She says to eat more and marry less. Here, sit, and have something.', 'warm']], end: (c) => c.set('letter_delivered') };

  wrap('astrid', (c) => c.comp.has('astrid') && c.quest.stepIs('price_of_truth', 1) ? 'side' : c.comp.has('astrid') && c.quest.stepIs('cove_roof', 2) ? 'roofDone' : null);
  const side = (flag, rep, like) => (c) => { c.set(flag); c.set('chose_side'); c.repAdd(rep); c.comp.like('astrid', like); };
  Object.assign(D.astrid.nodes, {
    side: { lines: [['Astrid', 'We have heard Isaure, Sten and Marr. So tell me, Kael. Who gets the Accord?', 'neutral']],
      choices: [
        { text: 'The League. Read it aloud to every harbour.', if: (c) => !c.rep.shunned, next: 'sideLeague' },
        { text: 'Sten and the Jarl. The silver is real.', next: 'sideVaskar' },
        { text: 'Marr and the Chancellor. Daren comes home.', if: (c) => c.rep.connected, next: 'sideWest' },
        { text: 'Nobody. We burn it.', next: 'sideAlone' },
        { text: 'I need more time.' },
      ] },
    sideLeague: { lines: [['Astrid', 'Then we tell it to the whole coast. Dangerous, loud and right. I will take the tiller.', 'warm']], end: (c) => { side('side_league', { honor: 3, influence: 3 }, 6)(c); c.earn(30); } },
    sideVaskar: { lines: [['Astrid', (c) => c.rep.dreaded ? 'You already frighten half this coast. Now you want to hire out the fear. I will sail, but I will not pretend I am happy.' : 'A king\'s silver for a coast\'s freedom. I will sail. I will not smile.', 'stern']], end: (c) => side('side_vaskar', { fear: 3, honor: -3 }, -8)(c) },
    sideWest: { lines: [['Astrid', 'Your brother and a government\'s favour. I understand it. I do not like it.', 'worried']], end: (c) => side('side_westmere', { influence: 3, honor: -2 }, -6)(c) },
    sideAlone: { lines: [['Astrid', 'No one wins and no one owns it. That is not nothing. The Gull is yours, Kael.', 'warm']], end: (c) => side('side_alone', { honor: 2 }, 4)(c) },
    roofDone: { lines: [['Astrid', 'A neighbour. I watched her hang a net on the post. It is a good sound, a stranger putting down roots where you put the first stone.', 'warm']], end: (c) => c.set('roof_told') },
    roofOffer: { lines: [['Astrid', 'A chart with a circle on it is not a home. Build one cottage, keep four food in the stockpile, and see who turns up.', 'warm']], end: (c) => c.quest.start('cove_roof') },
  });
  D.astrid.nodes.crew.choices.unshift({ text: 'What should we do with the cove?', if: (c) => c.has('cove_claimed') && c.quest.ready('cove_roof'), next: 'roofOffer' });

  wrap('daren', (c) => c.quest.stepIs('last_horizon', 1) ? 'ending' : c.has('ending_done') ? 'freed' : null);
  Object.assign(D.daren.nodes, {
    ending: { lines: [['Daren', 'Marr is down. My hands are numb, I am too proud to ask you to undo the irons, and you are about to decide something very large. Do it quickly.', 'worried'], [K, '(You cut the irons.)', 'warm'], ['Daren', 'The Accord is yours now. Whatever you choose, I will stand beside it.', 'warm']],
      choices: [
        { text: 'Give it to Isaure and the League.', if: (c) => c.has('side_league'), do: (c) => c.scene('end_league') },
        { text: 'Sell it to Sten and the Jarl.', if: (c) => c.has('side_vaskar'), do: (c) => c.scene('end_vaskar') },
        { text: 'Hand it to the Chancellor for your pardon.', if: (c) => c.has('side_westmere'), do: (c) => c.scene('end_westmere') },
        { text: 'Burn it.', do: (c) => c.scene('end_alone') },
        { text: 'Give me a moment.' },
      ] },
    freed: { lines: [['Daren', (c) => c.has('ending_league') ? 'Greyhaven is quiet. Odd to hear that and know it is because of you.' : c.has('ending_vaskar') ? 'I keep seeing northern sails when I look up. You did what you did, brother.' : c.has('ending_westmere') ? 'Westmere has stopped looking for me. It looks at you, now, though.' : 'No kings, no wax, no cipher. I am almost bored. Almost.', 'warm']] },
  });
}
