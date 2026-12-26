// Data for Daren's Cove: the buildable settlement on Gull Isle. Everything is a plain table so costs and sites are easy to tune.
import { COVE } from './sea.js';

export const RESOURCES = {
  silver: { name: 'Silver' },
  timber: { name: 'Timber' },
  stone: { name: 'Stone' },
  iron: { name: 'Iron' },
  food: { name: 'Food' },
};

/** Fixed building plots on the shelf (placement is choosing a plot and a building for it). `dock` accepts only the dock. */
export const PLOTS = [
  { id: 'p1', x: COVE.x - 8, z: COVE.z - 6, yaw: 0.0 },
  { id: 'p2', x: COVE.x + 8, z: COVE.z - 6, yaw: 0.0 },
  { id: 'p3', x: COVE.x - 11, z: COVE.z + 1, yaw: Math.PI / 2 },
  { id: 'p4', x: COVE.x + 11, z: COVE.z + 1, yaw: -Math.PI / 2 },
  { id: 'p5', x: COVE.x - 6, z: COVE.z + 8, yaw: Math.PI },
  { id: 'p6', x: COVE.x + 6, z: COVE.z + 8, yaw: Math.PI },
  { id: 'p7', x: COVE.x, z: COVE.z + 11, yaw: Math.PI },
  { id: 'dock', x: COVE.x + 7, z: 178.5, yaw: 0, dock: true },
];

/** `hours` is game hours of labour for one worker; builders and your own help shorten it. `size` is the footprint [w, d]. */
export const BUILDINGS = {
  house: { name: 'Cottage', size: [5, 4.4], cost: { silver: 20, timber: 6, stone: 2 }, hours: 6, blurb: 'Two villagers can live here. More roofs, more hands.' },
  farm: { name: 'Farm', size: [6, 6], cost: { silver: 15, timber: 5 }, hours: 5, blurb: 'Barley and cabbages. Makes food every day; a farmer doubles the yield.' },
  warehouse: { name: 'Warehouse', size: [6.4, 5], cost: { silver: 25, timber: 10, stone: 6 }, hours: 8, blurb: 'Raises the stockpile limit by 60 of each resource.' },
  workshop: { name: 'Workshop', size: [5.6, 4.6], cost: { silver: 30, timber: 12, stone: 4 }, hours: 8, blurb: 'Craft arrows and a fishing rod from timber.' },
  smithy: { name: 'Blacksmith', size: [5.4, 4.6], cost: { silver: 45, timber: 6, stone: 10, iron: 4 }, hours: 10, blurb: 'Forge weapons and a shield from iron and timber.' },
  market: { name: 'Market', size: [5, 4], cost: { silver: 40, timber: 8, stone: 4 }, hours: 7, blurb: 'Buy timber, stone, iron and food by the bundle; sell surplus food.' },
  dock: { name: 'Fishing Dock', size: [3, 8], cost: { silver: 50, timber: 14, stone: 6 }, hours: 9, dock: true, blurb: 'A second pier, a net rack and a fishing boat. A fisher here brings in food and herring.' },
};

export const ROLES = {
  idle: { name: 'Idle', blurb: 'Waits near the lane.' },
  builder: { name: 'Builder', blurb: 'Works on construction: +60% speed each.' },
  farmer: { name: 'Farmer', blurb: 'Tends a farm (one per farm): +2 food a day.' },
  fisher: { name: 'Fisher', blurb: 'Needs the dock: +3 food a day.' },
  woodcutter: { name: 'Woodcutter', blurb: '+2 timber a day.' },
  quarryman: { name: 'Quarryman', blurb: '+2 stone a day.' },
};

export const VILLAGERS = [
  { id: 'brenn', name: 'Brenn', look: 'pell' },
  { id: 'sigrun', name: 'Sigrun', look: 'sunniva' },
  { id: 'toke', name: 'Toke', look: 'garrick' },
  { id: 'maren', name: 'Maren', look: 'wenna' },
  { id: 'ola', name: 'Ola', look: 'sailor1' },
  { id: 'hild', name: 'Hild', look: 'tilda' },
  { id: 'jorun', name: 'Jorun', look: 'sailor2' },
  { id: 'edda', name: 'Edda', look: 'ysolde' },
];

/** Gathering spots. Each gives `n` of its resource and is picked clean until the next dawn. */
export const NODES = [
  { id: 't1', res: 'timber', x: COVE.x - 14, z: COVE.z + 1, label: 'Gather driftwood' },
  { id: 't2', res: 'timber', x: COVE.x - 4, z: COVE.z + 14, label: 'Cut timber' },
  { id: 't3', res: 'timber', x: COVE.x + 13, z: COVE.z + 8, label: 'Cut timber' },
  { id: 's1', res: 'stone', x: COVE.x + 14, z: COVE.z - 2, label: 'Break stone' },
  { id: 's2', res: 'stone', x: COVE.x + 3, z: COVE.z + 13, label: 'Break stone' },
  { id: 's3', res: 'stone', x: COVE.x - 12, z: COVE.z + 9, label: 'Break stone' },
];
export const NODE_YIELD = 3;

export const RECIPES = {
  workshop: [
    { id: 'arrows', name: 'Arrows × 20', give: { item: 'arrows', n: 20 }, cost: { timber: 1, silver: 2 } },
    { id: 'rod', name: 'Fishing Rod', give: { item: 'rod', n: 1 }, cost: { timber: 1, silver: 3 }, unique: true },
  ],
  smithy: [
    { id: 'axe', name: 'War Axe', give: { item: 'axe', n: 1 }, cost: { iron: 3, timber: 1, silver: 6 }, unique: true },
    { id: 'spear', name: 'Ash Spear', give: { item: 'spear', n: 1 }, cost: { iron: 2, timber: 2, silver: 5 }, unique: true },
    { id: 'shield', name: 'Round Shield', give: { item: 'shield', n: 1 }, cost: { iron: 2, timber: 2, silver: 4 }, unique: true },
  ],
};

/** The market: bundle size, price in silver (before reputation) and what it gives. */
export const TRADES = [
  { id: 'timber', name: 'Timber × 5', n: 5, price: 12, res: 'timber' },
  { id: 'stone', name: 'Stone × 5', n: 5, price: 14, res: 'stone' },
  { id: 'iron', name: 'Iron × 2', n: 2, price: 16, res: 'iron' },
  { id: 'food', name: 'Food × 5', n: 5, price: 8, res: 'food' },
];

export const STOCK_BASE_CAP = 30, STOCK_PER_WAREHOUSE = 60;
export const START_STOCK = { timber: 6, stone: 4, iron: 0, food: 6 };

/** Growth: what the settlement looks like at each stage. */
export const STAGES = [
  { name: 'Camp', need: { buildings: 0, villagers: 0 } },
  { name: 'Hamlet', need: { buildings: 2, villagers: 0 } },
  { name: 'Village', need: { buildings: 4, villagers: 3 } },
  { name: 'Haven', need: { buildings: 6, villagers: 5 } },
];

export const VILLAGER_LINES = {
  idle: ['Tell me where I am needed and I will be there.', 'The gulls here are bolder than the ones at Skall.'],
  builder: ['Another beam and this one stands. It is slow work but it stays up.', 'Give me enough timber and I will roof the whole cove.'],
  farmer: ['The soil is thin, but barley does not care about pride.', 'If it does not rain, I carry water. If it does, I carry thanks.'],
  fisher: ['Cod near the rocks at dawn. The eels are cleverer than they look.', 'The boat leaks only a little. It is a good boat.'],
  woodcutter: ['Driftwood is salty and burns green. Real timber is further in.', 'My axe is old. So am I. We understand each other.'],
  quarryman: ['The rock splits clean along the old fault. Somebody quarried here before.', 'Stone does not argue. I like that about it.'],
};
