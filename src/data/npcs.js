// Navigation graph and daily routines. Schedule rows: [fromHour, nodeName, activity, facingYaw?]
export const NODES = {
  square: [0, 1], south: [0, 8], quayC: [0, 12.4], quayW: [-9, 13], pierW0: [-9, 17], pierW1: [-9, 30], pierWT: [-9, 38],
  quayE: [10, 12.5], pierE0: [10, 17], darenPost: [10.8, 24.5], quayEE: [20, 10.5], netPost: [24.2, 11.2], fishRack: [21, 11.8], quayFar: [27, 10],
  hiW: [-12, 1.4], homeOut: [-14.3, 5.2], homeIn: [-18, 5.2], midW: [-12.6, 8.6], anvil: [-18.45, -2.55], forgeFront: [-15.2, -0.4], forgeSide: [-18.4, -0.7],
  bjornPost: [-8.5, 3.7], bjornSide: [-11.3, 3.1], vendorE: [7.2, 3.6], vendorSide: [4.6, 3.2], fishPost: [13.4, 4.6], fishSide: [11.2, 3.0], fishFront: [13.9, 8.2],
  eastSt: [15, 1.4], tavOut: [22, 2.6], tavDoor: [22, 0.9], tavIn: [22, -0.7], tavMid: [21.2, -2.4], tavTable: [20.7, -3.7], tavFire: [20.9, -5.5], tavSeatA: [18.8, -1.45], tavSeatB: [18.6, -6.1], barFront: [24.4, -2.2], barNorth: [24.4, -6.95], barBack: [26.05, -6.95], barPost: [26.0, -4.6],
  north1: [0, -5.5], north2: [0, -13.5], north3: [1, -24], north4: [2, -34], north5: [-1, -43],
  miraDoor: [-4.9, -23], miraGarden: [-11.6, -15.2], gardenWay: [-5, -14.6], eHouseDoor: [6.4, -22], doorA: [-8.5, -4.3], doorB: [9, -4.6], wayA: [-3.6, -4],
  vSquare: [-3.5, -221], vNorth: [-3.5, -216], vSouth: [-3.5, -231], wennaPost: [2.2, -215.6], wennaDoor: [4.4, -206], vHouseN: [-3.5, -206],
  innOut: [-10, -224], innDoor: [-11.7, -224], innIn: [-13.2, -224], innEnd: [-17.4, -224], innPost: [-17.6, -221.4],
  ingridPost: [113, 286.6], ingridDoor: [121, 290], hobPost: [45.4, -262.8], hobDoor: [51.4, -266.2], hobYard: [49, -265],
  hakonPost: [104, 287.5], isaurePost: [121, 283.5], stenPost: [119, 301], darenTooth: [-57.5, 366.5],
  dealerPost: [12.2, 22.4],
  lightDoor: [-55.6, 22.4], play1: [-2.4, 3.6], play2: [2.8, 5.2], play3: [2.2, -0.8], play4: [-1.5, 10],
};

export const EDGES = `square-south square-north1 south-quayC quayC-quayW quayC-quayE quayW-pierW0 pierW0-pierW1 pierW1-pierWT quayE-pierE0 pierE0-darenPost
quayE-quayEE quayEE-fishRack quayEE-netPost netPost-quayFar quayEE-fishFront fishFront-quayE
square-hiW hiW-midW midW-homeOut homeOut-homeIn midW-quayW hiW-forgeFront forgeFront-forgeSide forgeSide-anvil hiW-bjornSide bjornSide-bjornPost
square-vendorSide vendorSide-vendorE square-fishSide fishSide-fishPost square-eastSt eastSt-fishSide eastSt-tavOut tavOut-quayEE tavOut-tavDoor tavDoor-tavIn
tavIn-tavMid tavIn-tavSeatA tavMid-tavTable tavTable-tavFire tavFire-tavSeatB tavIn-barFront barFront-barNorth barNorth-barBack barBack-barPost barNorth-tavFire
north1-north2 north2-north3 north3-north4 north4-north5 north3-miraDoor north2-gardenWay gardenWay-miraGarden north3-eHouseDoor
north1-wayA wayA-doorA
ingridPost-ingridDoor vSquare-vNorth vSquare-vSouth vNorth-wennaPost vNorth-vHouseN vHouseN-wennaDoor vSquare-innOut innOut-innDoor innDoor-innIn innIn-innEnd innEnd-innPost hobPost-hobYard hobYard-hobDoor north1-doorB square-play1 square-play3 play1-play2 play2-play3 play4-south play4-play1`.split(/\s+/).map((e) => e.split('-'));

EDGES.push(['dealerPost', 'pierE0'], ['dealerPost', 'darenPost'], ['hakonPost', 'ingridPost'], ['isaurePost', 'ingridPost'], ['stenPost', 'ingridDoor']);

export const NPCS = [
  { id: 'daren', name: 'Daren', role: 'Your brother', look: 'daren', mood: 'neutral',
    schedule: [[0, 'homeIn', 'inside'], [6, 'darenPost', 'work', 1.57], [18.5, 'tavTable', 'idle', 1.0], [22.5, 'homeIn', 'inside']] },
  { id: 'mira', name: 'Mira', role: 'Healer', look: 'mira', mood: 'warm',
    schedule: [[0, 'miraDoor', 'inside'], [6.5, 'miraGarden', 'work', -1.9], [13, 'vendorSide', 'idle', 1.2], [15, 'miraGarden', 'work', -1.9], [19, 'tavFire', 'idle', 0.3], [22, 'miraDoor', 'inside']] },
  { id: 'bjorn', name: 'Bjorn', role: 'Travelling merchant', look: 'bjorn', mood: 'sly',
    schedule: [[0, 'doorA', 'inside'], [7, 'bjornPost', 'arms', 0], [19.5, 'tavSeatB', 'sit', 0], [23.5, 'doorA', 'inside']] },
  { id: 'oskar', name: 'Oskar', role: 'Blacksmith', look: 'oskar', mood: 'stern',
    schedule: [[0, 'doorA', 'inside'], [6.5, 'anvil', 'hammer', 1.74], [19, 'forgeFront', 'arms', 0.8], [21, 'doorA', 'inside']] },
  { id: 'hedda', name: 'Hedda', role: 'Keeper of the Salt Lantern', look: 'hedda', mood: 'warm',
    schedule: [[0, 'barPost', 'inside'], [7, 'barPost', 'work', -1.57]] },
  { id: 'pell', name: 'Old Pell', role: 'Fisherman', look: 'pell', mood: 'neutral',
    schedule: [[0, 'doorB', 'inside'], [5, 'pierWT', 'work', 0], [12, 'fishRack', 'work', 0], [15, 'netPost', 'work', 0.5], [18, 'tavSeatA', 'sit', Math.PI], [21.5, 'doorB', 'inside']] },
  { id: 'sunniva', name: 'Sunniva', role: 'Greengrocer', look: 'sunniva', mood: 'warm',
    schedule: [[0, 'eHouseDoor', 'inside'], [7.2, 'vendorE', 'work', 0], [18.5, 'eHouseDoor', 'inside']] },
  { id: 'wace', name: 'Corporal Wace', role: 'Harbour watch', look: 'wace', mood: 'stern',
    patrols: { day: ['quayW', 'quayC', 'quayFar', 'tavOut', 'square', 'hiW'], night: ['quayW', 'pierW1', 'quayC', 'darenPost', 'quayEE', 'north2', 'square'] } },
  { id: 'courier', name: 'Ser Corvin', role: "The King's courier", look: 'courier', mood: 'worried', schedule: [[0, 'doorA', 'inside'], [25, 'pierE0', 'rest', 1.57]] },
  { id: 'astrid', name: 'Astrid', role: 'Navigator', look: 'astrid', mood: 'neutral', schedule: [[0, 'doorA', 'inside']] },
  { id: 'garrick', name: 'Garrick', role: 'Keeper of the Harrow Arms', look: 'garrick', mood: 'warm',
    schedule: [[0, 'innPost', 'inside'], [7, 'innPost', 'work', 1.57], [23, 'innPost', 'inside']] },
  { id: 'wenna', name: 'Wenna', role: 'Shepherd and weaver', look: 'wenna', mood: 'neutral',
    schedule: [[0, 'wennaDoor', 'inside'], [7.5, 'wennaPost', 'work', 0], [18, 'wennaDoor', 'inside']] },
  { id: 'hob', name: 'Old Hob', role: 'Hunter', look: 'hob', mood: 'stern',
    schedule: [[0, 'hobDoor', 'inside'], [6, 'hobPost', 'idle', 1.4], [20, 'hobDoor', 'inside']] },
  { id: 'ingrid', name: 'Ingrid', role: 'Harbour-wife of Skall Landing', look: 'ingrid', mood: 'warm',
    schedule: [[0, 'ingridDoor', 'inside'], [7, 'ingridPost', 'work', 3.14], [19, 'ingridDoor', 'inside']] },
  { id: 'tam', name: 'Tam', role: 'Harbour child', look: 'tam', mood: 'surprised', speed: 2.9,
    schedule: [[0, 'eHouseDoor', 'inside'], [8, 'play', 'idle'], [18, 'eHouseDoor', 'inside']] },
  { id: 'hakon', name: 'Hakon', role: 'Retired chartmaster', look: 'hakon', mood: 'neutral', schedule: [[0, 'hakonPost', 'idle', 1.2]] },
  { id: 'isaure', name: 'Isaure', role: 'Envoy of the Free Ports League', look: 'isaure', mood: 'neutral', schedule: [[0, 'isaurePost', 'idle', 3.14]] },
  { id: 'sten', name: 'Sten', role: 'Stranger from Vaskar', look: 'sten', mood: 'neutral', schedule: [[0, 'stenPost', 'idle', 0.5]] },
  { id: 'marten', name: 'Marten', role: 'Ship dealer', look: 'marten', mood: 'sly',
    schedule: [[0, 'doorA', 'inside'], [7, 'dealerPost', 'arms', -0.59], [19, 'doorA', 'inside']] },
  { id: 'ysolde', name: 'Ysolde', role: 'Weaver', look: 'ysolde', mood: 'worried',
    schedule: [[0, 'wayA', 'inside'], [7.5, 'bjornSide', 'idle', 1.1], [9, 'fishFront', 'idle', 3.14], [11, 'miraGarden', 'idle', 1.2], [12.5, 'quayC', 'idle', 0], [16, 'play2', 'idle', 3.9], [20, 'wayA', 'inside']] },
];
