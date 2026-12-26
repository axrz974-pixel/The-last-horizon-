// Quests are data. A step is complete when all of its objectives' flags are set.
// `holds` keeps an NPC at a post (overriding their daily routine) while the player needs them.
import { CAMPAIGN_QUESTS } from './campaign.js';
import { CAMPAIGN2_QUESTS } from './campaign2.js';
export const QUESTS = {
  north_road: {
    title: 'Trouble on the North Road', type: 'Side quest', reward: { silver: 30 },
    description: 'Deserters under a Captain Varric have made camp in the forest and are robbing carts. The harbour watch is one man, so Corporal Wace is asking you.',
    steps: [
      { objectives: [{ flag: 'camp_cleared', text: 'Defeat the deserters at their forest camp, east of the north road', target: { pos: [24, -61] } }] },
      { holds: { wace: 'quayC' }, objectives: [{ flag: 'reported_camp', text: 'Report back to Corporal Wace on the quay', target: { npc: 'wace' } }] },
    ],
    epilogue: 'The north road is open again. Wace has not stopped frowning at the captain\'s purse.',
  },
  low_tide: {
    title: 'Chapter 1: Low Tide', type: 'Main story', reward: { silver: 12 },
    description: 'The Sea Wren sails at dawn. Your brother Daren has a list, and as usual most of it has become your problem.',
    steps: [
      { holds: { daren: 'darenPost' }, objectives: [{ flag: 'met_daren', text: 'Speak with Daren on the quay, beside the Sea Wren', target: { npc: 'daren' } }] },
      {
        holds: { daren: 'darenPost', oskar: 'anvil', bjorn: 'bjornPost' },
        objectives: [
          { flag: 'got_rope', text: 'Fetch the spare line from your house', target: { pickup: 'quest_rope' } },
          { flag: 'got_nails', text: 'Collect ship nails from Oskar at the forge', target: { npc: 'oskar' } },
          { flag: 'got_sailcloth', text: 'Get sailcloth from Bjorn at the west stall', target: { npc: 'bjorn' } },
        ],
      },
      { holds: { daren: 'darenPost' }, objectives: [{ flag: 'delivered', text: 'Bring the supplies back to Daren', target: { npc: 'daren' } }] },
      { holds: { mira: 'miraGarden' }, objectives: [{ flag: 'got_salve', text: 'Visit Mira at her herb beds, north of the well', target: { npc: 'mira' } }] },
      { holds: { daren: 'tavTable', hedda: 'barPost' }, objectives: [{ flag: 'toasted', text: 'Meet Daren inside the Salt Lantern', target: { npc: 'daren' } }] },
    ],
    epilogue: 'The cargo is stowed and the Sea Wren will leave on the morning tide. Whatever Daren is carrying besides rope, he is not ready to say.',
    next: 'messenger',
  },
  messenger: {
    title: 'Chapter 2: The Messenger', type: 'Main story', reward: { silver: 15 }, scene: 'sail_north', next: 'missing',
    description: 'The Sea Wren has come home from a cove no chart names, with a wounded stranger and a leather case he will not let go of.',
    steps: [
      { holds: { daren: 'darenPost', courier: 'pierE0', mira: 'tavFire' }, objectives: [{ flag: 'fetched_mira', text: 'Fetch Mira from the Salt Lantern', target: { npc: 'mira' } }] },
      { holds: { daren: 'darenPost', courier: 'pierE0', mira: 'quayE' }, objectives: [{ flag: 'daren_briefed', text: 'Go back to Daren on the east pier', target: { npc: 'daren' } }] },
      { holds: { daren: 'darenPost', courier: 'pierE0', mira: 'quayE' }, objectives: [{ flag: 'heard_courier', text: 'Hear the wounded passenger out', target: { npc: 'courier' } }] },
      { holds: { daren: 'darenPost', courier: 'pierE0', mira: 'quayE' }, objectives: [{ flag: 'sent_home', text: 'Speak to Daren before you go home', target: { npc: 'daren' } }] },
    ],
    epilogue: 'Ser Corvin sleeps in Mira\'s care. Daren keeps the case under his coat and the look on his face off yours. Tomorrow will cost something.',
  },
  missing: {
    title: 'Chapter 3: Missing', type: 'Main story', reward: { silver: 15 }, next: 'no_safe_harbor',
    description: 'Daren said to bolt the door. Somebody is about to test it.',
    steps: [
      { objectives: [{ flag: 'slept_ch3', text: 'Go home and sleep. Use your bed.', target: { pos: [-20.1, 7.3] } }] },
      { objectives: [{ flag: 'saw_arrest', text: 'Find out what the noise is at the quay', target: { pos: [0, 12.4] } }] },
      { holds: { bjorn: 'bjornSide' }, objectives: [{ flag: 'hidden_with_bjorn', text: 'Get away from the soldiers. Bjorn is waving you toward his stall', target: { npc: 'bjorn' } }] },
    ],
    epilogue: 'The Sea Wren is gone, and so are Daren and the crew. Bjorn says there is only one thing to do next: find what Daren left behind.',
  },
  no_safe_harbor: {
    title: 'Chapter 4: No Safe Harbor', type: 'Main story', reward: { silver: 20 }, next: 'merchants_deal',
    description: 'Westmere soldiers hold the quay, the square and the road past your door. Daren left something for you, and a name.',
    steps: [
      { holds: { mira: 'miraGarden' }, objectives: [{ flag: 'got_key', text: "Find Mira. She is keeping Daren's chest key", target: { npc: 'mira' } }] },
      { objectives: [{ flag: 'opened_chest', text: "Open Daren's sea chest at home. A soldier walks the lane outside, so keep low", target: { pos: [-17, 7.3] } }] },
      { holds: { astrid: 'lightDoor' }, objectives: [{ flag: 'met_astrid', text: 'Find Astrid at the Old Light, west along the beach', target: { npc: 'astrid' } }] },
    ],
    epilogue: 'Astrid has a boat, a chart and no way past the king\'s cutter. Bjorn deals in paper that can change that.',
  },
  merchants_deal: {
    title: "Chapter 5: The Merchant's Deal", type: 'Main story', reward: { silver: 30 }, endScene: 'ch5_end',
    description: 'A harbour pass with a real Westmere seal would get the Gull past the cutter. The only real seals nearby are in a deserter captain\'s strongbox.',
    steps: [
      { objectives: [{ flag: 'bjorn_deal', text: 'Ask Bjorn about a harbour pass', target: { npc: 'bjorn' } }] },
      { holds: { bjorn: 'bjornPost' }, objectives: [{ flag: 'got_ledger', text: "Search the deserters' camp for the captain's strongbox", target: { pos: [30.2, -69.8] } }] },
      { holds: { bjorn: 'bjornPost' }, objectives: [{ flag: 'ledger_read', text: 'Bring the ledger to Bjorn', target: { npc: 'bjorn' } }] },
      { holds: { astrid: 'lightDoor' }, objectives: [{ flag: 'sailing_ready', text: 'Take the pass to Astrid at the Old Light', target: { npc: 'astrid' } }] },
    ],
    epilogue: 'You have a pass, a ledger and a brother who was paid forty silver for something he never told you. (Chapter 6, "Across Veyr", comes with the world expansion and is not in this build.)',
  },
  fish_for_hedda: {
    title: 'Fresh for the Lantern', type: 'Trading mission', reward: { silver: 12 },
    description: 'Hedda\'s fishmonger has not come for three days. She wants three cod from the piers, and she pays above Pell\'s rate. Buy a rod from Old Pell if you have none.',
    steps: [{ objectives: [{ flag: 'cod_delivered', text: 'Bring three cod to Hedda at the Salt Lantern', target: { npc: 'hedda' } }] }],
    epilogue: 'Hedda has the stew on again. Cod keeps well for one more day, she says, and no longer.',
  },
  watch_stones: {
    title: 'Pell\'s Watch-Stones', type: 'Exploration mission', reward: { silver: 10 },
    description: 'Old Pell says his grandfather lit signal fires at standing stones up the forest road. Nobody has looked at them in years.',
    steps: [{ objectives: [{ flag: 'found_cache', text: 'Find the old watch-stones and examine the carved stone', target: { pos: [-13, -72.5] } }] }, { holds: { pell: 'netPost' }, objectives: [{ flag: 'told_pell', text: 'Tell Old Pell what you found', target: { npc: 'pell' } }] }],
    epilogue: 'Pell has gone quiet. He says the fourth name on the stone was his uncle\'s.',
  },
  haul: {
    title: 'Crate for the Lantern', type: 'Delivery job', reward: { silver: 8 }, repeatable: true, deadline: 5, cooldown: 6,
    description: 'Bjorn has a crate on the west quay that must reach the Salt Lantern before the hours run out. No questions.',
    spawn: [{ id: 'job_crate', item: 'crate', pos: [-7.2, null, 13.4], flag: 'job_got' }],
    steps: [
      { objectives: [{ flag: 'job_got', text: 'Pick up the crate on the west quay', target: { pickup: 'job_crate' } }] },
      { holds: { hedda: 'barPost' }, objectives: [{ flag: 'job_delivered', text: 'Carry it to Hedda at the Salt Lantern', target: { npc: 'hedda' } }] },
    ],
    epilogue: 'Delivered. Bjorn has another one if you want it later.',
    failure: 'You ran out of time and Bjorn took the crate back.',
  },
};
Object.assign(QUESTS, CAMPAIGN_QUESTS, CAMPAIGN2_QUESTS);
QUESTS.old_friends.next = 'tomas_ledger';
QUESTS.merchants_deal.next = 'across_veyr';
QUESTS.merchants_deal.epilogue = 'You have a pass, a ledger and a brother who was paid forty silver for something he never told you. The Gull can sail now.';
