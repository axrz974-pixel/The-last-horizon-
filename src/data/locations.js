// Discoverable places and things worth examining.
export const LOCATIONS = [
  { id: 'quay', name: 'Greyhaven Quay', pos: [2, 12], radius: 9 },
  { id: 'market', name: 'Market Street', pos: [-2, 3], radius: 6 },
  { id: 'forge', name: "Oskar's Forge", pos: [-17, -1], radius: 5 },
  { id: 'tavern', name: 'The Salt Lantern', pos: [22, 2], radius: 5 },
  { id: 'home', name: 'Home', pos: [-18, 5], radius: 4.5 },
  { id: 'beach', name: 'Wrecker\'s Strand', pos: [-41, 16], radius: 9 },
  { id: 'light', name: 'The Old Light', pos: [-55, 25], radius: 12 },
  { id: 'road', name: 'The North Road', pos: [0, -42], radius: 8 },
  { id: 'camp', name: "Deserters' Camp", pos: [26, -62], radius: 11 },
  { id: 'ruin', name: 'The Watch-Stones', pos: [-13, -73], radius: 9, secret: true },
  // Phase 8: the northern country
  { id: 'longroad', name: 'The Long Road', pos: [8, -125], radius: 12 },
  { id: 'stonebridge', name: 'Harrow Bridge', pos: [3.6, -152], radius: 10 },
  { id: 'lake', name: 'Lake Verrin', pos: [50, -160], radius: 14 },
  { id: 'skiff', name: 'The Drowned Skiff', pos: [38, -171], radius: 7, secret: true },
  { id: 'barrow', name: 'Wolf Barrow', pos: [-76, -150], radius: 12, secret: true },
  { id: 'harrowfield', name: 'Harrowfield', pos: [-4, -222], radius: 26 },
  { id: 'mill', name: 'Harrow Mill', pos: [20, -234], radius: 8 },
  { id: 'chapel', name: 'The Hollow Chapel', pos: [-58, -228], radius: 14, secret: true },
  { id: 'lodge', name: "Hunters' Lodge", pos: [50, -262], radius: 12 },
  { id: 'cairn', name: 'Windy Cairn', pos: [-92, -262], radius: 8, secret: true },
  { id: 'marches', name: 'The Marches Stone', pos: [-1, -316], radius: 10 },
  // Phase 9b: the southern sea
  { id: 'gull', name: 'Gull Isle', pos: [-95, 215], radius: 30 },
  { id: 'skall', name: 'Skall Landing', pos: [112, 274], radius: 28 },
];

/** Rewards for how much of the world you have seen. Each is paid once (flag explore_<n>). */
export const EXPLORE_REWARDS = [
  { n: 8, silver: 15, text: 'You are getting to know this coast.' },
  { n: 14, silver: 30, text: 'Few people in Greyhaven have walked this far.' },
  { n: 23, silver: 60, text: 'There is no corner of this country you have not seen.' },
];

import { CAMPAIGN2_EXAMINE } from './campaign2.js';
export const EXAMINE = [
  { id: 'tidestone', pos: [104, 271], y: null, label: 'Tide-stone', title: 'The Skall Tide-Stone', text: 'A tall grey stone, green below the tide line. Someone cut a ring into it, and under the ring three words: ASK THE TOOTH.', flag: 'read_tidestone' },
  { id: 'cache', pos: [-91.2, 208.6], y: null, label: 'Old watch-post', title: 'Daren\'s Hiding Place', text: 'Behind a loose stone in the watch-post wall: a slip of waxed paper wrapped in tarred cloth. It holds a drawing of a tower and the word TOOTH in Daren\'s hand, with a column of numbers that match the lighthouse tables.', flag: 'daren_cache' },
  { id: 'tooth_chest', pos: [-68.5, 376.4], y: null, label: 'Keeper\'s chest', title: 'The Keeper\'s Chest', text: 'A small iron-bound chest under the hut window. The lock is Daren\'s, but the key is in your satchel.' },
  { id: 'sign', pos: [2.9, -15.4], y: null, label: 'Signpost', title: 'Weathered Signpost', text: 'WESTMERE, 4 DAYS. Someone has scratched a second line underneath: "longer if the war moves".' },
  { id: 'chest', pos: [-17.0, 7.3], y: 1.32, label: "Daren's sea chest", title: "Daren's Sea Chest", text: 'Locked. He has never locked it before.', flag: 'saw_chest' },
  { id: 'chart', pos: [-20.9, 5.0], y: 1.32, label: 'Chart on the table', title: 'A Coast Chart', text: "Daren's chart of the northern run. A cove beyond the Skall rocks is circled, with tomorrow's tide written beside it.", flag: 'saw_chart' },
  { id: 'strongbox', pos: [30.2, -69.8], y: null, label: "Captain's strongbox", title: "The Captain's Strongbox", text: '' },
  { id: 'stone', pos: [-13, -72.5], y: null, label: 'Carved stone', title: 'The Warden Stone', text: 'Four names are carved here, each struck through but the last. Beneath the loose cap-stone someone has hidden a pouch of old silver.', flag: 'found_cache', silver: 9 },
  // Phase 8
  { id: 'harrowsign', pos: [-1.4, -194.6], y: null, label: 'Signpost', title: 'Signpost', text: 'HARROWFIELD. Beneath: GREYHAVEN, 2 HOURS SOUTH. NORTH: THE MARCHES, NO WAGONS. Someone has hung a goose feather from the arm for luck.' },
  { id: 'bridgestone', pos: [0.2, -142.9], y: null, label: 'Bridge-stone', title: 'The Bridge-Stone', text: 'Cut in the stone: "Raised by the men of Harrowfield, the year of the long frost. Cross dry, cross kind." The newest cut beneath is a tally of nineteen strokes.' },
  { id: 'chapelchest', pos: [-58, -233.3], y: null, label: 'Moss-green chest', title: 'The Chapel Chest', text: 'Under the altar slab, wrapped in oilcloth: a handful of silver and an old carved relic. The chapel was abandoned long before the war; someone still comes to leave a candle.', flag: 'found_chapel', silver: 22, item: 'relic', after: 'Only a candle stub and a dry cloth remain.' },
  { id: 'barrowchest', pos: [-71.4, -150], y: null, label: 'Barrow chest', title: "The Barrow-Keeper's Chest", text: 'The outlaws who made their den at the old barrow kept their best plunder here: a coat of scale sewn onto boiled leather.', flag: 'found_barrow', item: 'mail', after: 'Empty but for gnawed straw.' },
  { id: 'lodgecache', pos: [51.6, -261.2], y: null, label: "Hob's chest", title: "Hunters' Chest", text: 'Arrows, tied in tens, and a purse. A note: "For whoever needs it more than I do. - H."', flag: 'found_lodge', item: 'arrows', count: 20, silver: 10, after: 'Nothing left but string and fletching glue.' },
  { id: 'skiffpouch', pos: [36.3, -171.2], y: null, label: 'Waterlogged pouch', title: 'The Drowned Skiff', text: 'Wedged under the stern thwart: a pouch, slimy but sound. Someone rowed out to fish and never rowed back.', flag: 'found_skiff', silver: 14, item: 'eel', after: 'The skiff creaks. Nothing else is left in it.' },
  { id: 'cairn', pos: [-90.1, -262], y: null, label: 'Windy cairn', title: 'The Windy Cairn', text: 'The wind up here pushes at you like a hand. South, the long road and the grey line of the sea; north, a ridge of snow with no road across it. Under the topmost stone, a leather purse.', flag: 'found_cairn', silver: 26, after: 'A hundred travellers have added a stone. You add one.' },
  { id: 'marchesstone', pos: [-1, -316.6], y: null, label: 'Marches Stone', title: 'The Marches Stone', text: 'KING ALDRIC, BY GRACE OF THE CROWN OF VEYR: THE PASS TO IRONHOLD IS CLOSED. A newer line is scratched below: "snow to the horse\'s belly, turn back." The road does not go on in this chapter of the journey.' },
  // Phase 9b
  { id: 'gullchest', pos: [-88.6, 211.2], y: null, label: 'Salt-crusted chest', title: 'The Gull Isle Chest', text: 'Between the ruined stones, a chest the tide has not reached. A castaway kept amber and a few coins in it, and a note: "Rowed here to wait out a storm. Did not leave."', flag: 'found_gull', silver: 18, item: 'amber', count: 3 },
  ...CAMPAIGN2_EXAMINE,
];

export const PICKUPS = [
  // Phase 8
  { id: 'n_h1', item: 'herbs', pos: [10, null, -118] }, { id: 'n_h2', item: 'herbs', pos: [-24, null, -160] }, { id: 'n_h3', item: 'herbs', pos: [30, null, -146] },
  { id: 'n_h4', item: 'herbs', pos: [-45, null, -205] }, { id: 'n_h5', item: 'herbs', pos: [60, null, -240] }, { id: 'n_h6', item: 'herbs', pos: [-86, null, -256] },
  { id: 'n_a1', item: 'apple', pos: [-26.5, null, -228] }, { id: 'n_a2', item: 'apple', pos: [-25, null, -233.5] }, { id: 'n_a3', item: 'apple', pos: [-27.5, null, -225] },
  { id: 'n_c1', item: 'cheese', pos: [5.6, null, -249] }, { id: 'n_s1', item: 'salt', pos: [44, null, -150] },
  { id: 'quest_rope', item: 'rope', pos: [-18.7, 1.32, 2.45], questStep: 1, flag: 'got_rope' },
  { id: 'a1', item: 'apple', pos: [-6.9, 1.2, 6.5] }, { id: 'a2', item: 'apple', pos: [5.3, 1.2, 6.4] }, { id: 'a3', item: 'apple', pos: [4.9, 1.2, -12.4] }, { id: 'a4', item: 'apple', pos: [-21.6, 1.2, 12] },
  { id: 'h1', item: 'herbs', pos: [-33, null, 7] }, { id: 'h2', item: 'herbs', pos: [-44, null, 9] }, { id: 'h3', item: 'herbs', pos: [4.6, null, -47] }, { id: 'h4', item: 'herbs', pos: [-6, null, -58] },
  { id: 'h5', item: 'herbs', pos: [-10.5, null, -70] }, { id: 'h6', item: 'herbs', pos: [5, null, -66] },
];
