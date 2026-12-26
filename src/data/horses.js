// The two horses of the northern country. Bramble is a bay gelding sold from a paddock at Harrowfield's west end.
// Ash is a wild grey mare that bolts from strangers; she can be calmed by creeping up on her with food in the satchel.
export const HORSES = [
  { id: 'bramble', name: 'Bramble', coat: 0x7a4a2b, mane: 0x241812, socks: null, blaze: true, tack: true, home: [-22, -201], yaw: 1.2, leash: 3.2, price: 60, wild: false },
  { id: 'ash', name: 'Ash', coat: 0x9aa0a6, mane: 0x4a4d52, socks: 0x585c61, blaze: false, tack: false, home: [12, -194], yaw: 3.4, leash: 7, wild: true, calmWith: ['apple', 'cheese'] },
];

export const PADDOCK = { x: -22, z: -201, fences: [[-22, -205.5, 9, 0], [-22, -196.5, 9, 0], [-26.5, -201, 9, Math.PI / 2]] };

/** Speeds in metres per second. */
export const GAIT = { walk: 2.1, trot: 5.4, gallop: 10.2 };
