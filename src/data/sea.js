// The southern sea: islands, ports and sailing constants. Coordinates are shared by terrain, world builders and the ship.
export const ISLES = [
  { id: 'gull', name: 'Gull Isle', x: -95, z: 215, r: 38, peak: 10 },
  { id: 'skall', name: 'Skall Isle', x: 130, z: 352, r: 78, peak: 17 },
  { id: 'tooth', name: 'The Hollow Tooth', x: -60, z: 395, r: 30, peak: 15 },
];

/** Where ships can tie up. `moor` is the ship's resting position and heading (bow toward +z at yaw 0); `land` is where you step off. */
export const PORTS = {
  greyhaven: { name: 'Greyhaven Quay', moor: { x: 15.3, z: 29, yaw: 0.02 }, land: { x: 11.2, z: 24.5, y: 1.15 }, board: { x: 11.2, z: 29.5, y: 1.15 }, reach: 12 },
  cove: { name: "Daren's Cove", moor: { x: -100.8, z: 168, yaw: 0 }, land: { x: -96, z: 181, y: 1.15 }, reach: 12 },
  tooth: { name: 'The Hollow Tooth', moor: { x: -64.8, z: 350, yaw: 0 }, land: { x: -60, z: 363, y: 1.15 }, reach: 12 },
  skall: { name: 'Skall Landing', moor: { x: 107.2, z: 248, yaw: 0 }, land: { x: 112, z: 256, y: 1.15 }, reach: 12 },
};

/** Skall Landing: a flattened shelf above the beach, with the pier running north into the sea. */
export const SKALL = { pier: { x: 112, z0: 238, z1: 268 }, village: { x: 112, z: 293, y: 2.6, r: 20 } };

/** The cove on Gull Isle's north shore: a flattened shelf for the settlement, with a pier running north. */
export const COVE = { x: -96, z: 200, y: 2.6, r: 15, pier: { x: -96, z0: 158, z1: 190 } };

/** The Hollow Tooth: a sea-stack isle in the far outer sea with an old signal station. */
export const TOOTH = { x: -60, z: 395, pier: { x: -60, z0: 340, z1: 372 }, station: { x: -60, z: 384 } };

export const SEA = { x0: -360, x1: 360, z0: 44, z1: 430 };

/** The wind is a slow drift around a prevailing south-westerly. Direction is where it blows FROM, in radians (forward = sin, cos). */
export function windFrom(t) { return 3.7 + 0.35 * Math.sin(t / 240) + 0.18 * Math.sin(t / 71 + 1.3); }

export const CREW = [
  { id: 'marn', name: 'Marn', role: 'Bosun', look: 'marn', local: [1.5, 0.05, 2.6], yaw: 3.2, lines: [
    'Wind is {wind}. {advice}',
    'The Wren is a cog, not a gull. She hates the wind in her face; give her a beam or a stern wind and she will run all day.',
    'Raise sail with W, lower it with S. Steer with A and D. She answers slowly, so start your turns early.',
    'Skall Landing lies south-east, past Gull Isle. Keep the isle on your right hand and you cannot miss it.',
  ] },
  { id: 'tilda', name: 'Tilda', role: 'Deckhand', look: 'tilda', local: [-1.4, 0.05, 6.1], yaw: 0, lines: [
    'I watch the water ahead. Pale water means shallows; she draws four feet and will ground there.',
    'Rain brings a stronger wind and a bigger swell. Good for speed, bad for the stomach.',
    'If you lose the coast, the lighthouse west of the quay burns all night.',
  ] },
];
