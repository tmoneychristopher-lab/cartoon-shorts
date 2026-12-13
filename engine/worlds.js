// Locations ("sets") inside each 3D world. A set says where people stand, where the camera may go,
// which lights fit, and the world state the 3D scene needs. Positions are world metres; y is ground.
// spots: named stand marks [x, z] relative to `at`. cam: default camera side (unit vector, camera sits on
// this side of the subjects), limits keep the camera out of walls.
export const WORLDS = {
  egypt: {
    label: 'Ancient Egypt', module: './world_egypt.js', anim: true,
    base: { water: -0.35, dry: false, doors: [1, 0], heap: 1.4, trap: 0, shaft: 0, moon: 0, doorL: 0, brazier: 0, palKey: 0, grLamp: 0, birds: false, torch: false },
    fromLight: (L) => ({ shaft: L.shaft ?? 0, moon: L.moon ?? 0, doorL: L.doorL ?? 0, brazier: L.brazier ?? 0, palKey: L.palKey ?? 0, torch: !!L.torch, grLamp: L.grLamp ?? 0, birds: !!L.birds }),
    sets: {
      granaries: { label: 'Granaries by the Nile', at: [0.4, 0, 4.8], lights: ['gold', 'harsh', 'night', 'winter'], cam: [0.25, 0, 1], keywords: ['grain', 'store', 'granar', 'door', 'nile', 'egypt'],
        spots: { L: [-0.9, -0.2], C: [0.3, 0.1], R: [1.4, -0.2], BL: [-2.2, -1.0], BR: [2.4, -1.0], FL: [-1.6, 1.2], FR: [1.9, 1.2] }, crowd: [[-3, -0.8], [3.4, -0.6], [-4.2, 0.4], [4.4, 0.6], [-2.6, -1.6], [2.8, -1.7]], limits: { minDist: 2, maxDist: 16 } },
      market: { label: 'Market street', crowdAlways: true, at: [0.5, 0, 8.4], lights: ['gold', 'harsh', 'winter'], cam: [0, 0, -1], keywords: ['market', 'city', 'street', 'town', 'line', 'queue', 'people'],
        spots: { L: [-0.9, 0], C: [0.2, 0.3], R: [1.3, 0], BL: [-2.2, 1.4], BR: [2.4, 1.4], FL: [-1.4, -1.0], FR: [1.6, -1.0] }, crowd: [[-3, -1.4], [3.2, -1.2], [-1.8, -2.6], [1.6, -2.8], [0, -3.8], [-3.6, -3.4], [3.8, -3.6], [-0.8, -5]], limits: { minDist: 2, maxDist: 4.6 } },
      river: { label: 'Nile river bank', at: [-10, 0, -6], lights: ['gold', 'harsh', 'night'], cam: [0, 0, 1], keywords: ['river', 'water', 'flood', 'boat', 'bank'],
        spots: { L: [-1, 0], C: [0, 0.2], R: [1.1, 0], BL: [-2.2, -0.8], BR: [2.3, -0.8], FL: [-1.4, 1.2], FR: [1.5, 1.2] }, crowd: [[-3, -1], [3.2, -1], [-4, 0.6], [4, 0.6]], limits: { minDist: 2, maxDist: 12 } },
      drynile: { label: 'Dry Nile (famine)', at: [-10, 0, -5], lights: ['harsh', 'gold'], cam: [0, 0, 1], base: { water: -1.62, dry: true }, keywords: ['famine', 'dry', 'drought', 'hungry', 'no flood', 'harvest'],
        spots: { L: [-1, 0], C: [0, 0.2], R: [1.1, 0], BL: [-2.2, -0.8], BR: [2.3, -0.8], FL: [-1.4, 1.2], FR: [1.5, 1.2] }, crowd: [[-3, -1], [3.2, -1], [-4, 0.6], [4, 0.6]], limits: { minDist: 2, maxDist: 12 } },
      granaryIn: { label: 'Inside the granary (full)', at: [201.0, 0, 2.0], lights: ['inside', 'insideN', 'insideD'], cam: [-0.75, 0, 0.66], keywords: ['inside', 'packed', 'full', 'ceiling', 'trap'],
        spots: { L: [-0.65, 0], C: [0, 0.1], R: [0.65, 0], BL: [-1.1, -0.9], BR: [1.0, -0.9], FL: [-0.5, 0.8], FR: [0.6, 0.8] }, crowd: [], limits: { minDist: 1.8, maxDist: 3.2, circle: [200, 0, 4.3] } },
      granaryEmpty: { label: 'Inside the granary (empty)', at: [200.2, 0, 0.6], lights: ['insideD', 'insideN', 'inside'], cam: [-0.2, 0, 1], base: { heap: 0 }, keywords: ['empty', 'nothing'],
        spots: { L: [-0.7, 0], C: [0, 0.1], R: [0.7, 0], BL: [-1.4, -1.2], BR: [1.4, -1.2], FL: [-0.6, 0.9], FR: [0.7, 0.9] }, crowd: [], limits: { minDist: 1.8, maxDist: 3.6, circle: [200, 0, 4.3] } },
      palace: { label: 'Palace hall', at: [300, 0, -2.4], lights: ['palace'], cam: [0, 0, 1], keywords: ['palace', 'court', 'king', 'pharaoh', 'throne', 'royal', 'crime', 'law'],
        spots: { L: [-1.2, -0.1], C: [0, 0.1], R: [1.2, -0.1], BL: [-3.2, -2.4], BR: [3.0, -2.6], FL: [-1.8, 1.3], FR: [1.9, 1.3], THRONE: [0, -9.9, 1.1] }, crowd: [[-3.2, -2.4], [3.0, -2.6], [-2.4, -5.6], [3.4, -5.0], [-4.2, -0.6], [4.2, -0.8]], limits: { minDist: 2, maxDist: 11, box: [291, 309, -14, 12] } },
    },
  },
  japan: {
    label: 'Samurai Japan', module: './world_japan.js',
    base: { shojiGlow: 0.25, paperGlow: 0.4, goldSword: true },
    fromLight: (L) => ({ shojiGlow: L.shojiGlow ?? 0.2, paperGlow: L.paperGlow ?? 0.3 }),
    sets: {
      dojo: { label: 'Dojo', at: [0, 0, 0.2], lights: ['dojo', 'morning'], cam: [0, 0, 1], keywords: ['dojo', 'train', 'practice', 'student', 'sensei', 'bow'],
        spots: { L: [-0.9, 0], C: [0, 0.1], R: [0.9, 0], BL: [-2.4, -1.4], BR: [2.4, -1.4], FL: [-1.5, 1.2], FR: [1.5, 1.2] }, crowd: [[-4.6, -5.0, 0, 'sit'], [-2.4, -5.2, 0, 'sit'], [2.4, -5.2, 0, 'sit'], [4.6, -5.0, 0, 'sit'], [-6, -3.4, 0, 'sit'], [6, -3.4, 0, 'sit']], limits: { minDist: 1.6, maxDist: 8, box: [-7.4, 7.4, -5.4, 9.5] } },
      arena: { label: 'Tournament arena', crowdAlways: true, at: [200, 0, 0], lights: ['arena'], cam: [0, 0, 1], keywords: ['tournament', 'arena', 'crowd', 'emperor', 'final', 'fight', 'prize'],
        spots: { L: [-0.95, 0], C: [0, 0.1], R: [0.95, 0], BL: [-2.6, -1.6], BR: [2.6, -1.6], FL: [-1.6, 1.4], FR: [1.6, 1.4], THRONE: [0, -11, 1.22] }, crowd: [[-8.6, -6, 0.45, 'sit'], [-10, -3.6, 0.9, 'sit'], [-8.6, -1.2, 0.45, 'sit'], [-11.4, 1.2, 1.35, 'sit'], [-8.6, 3.4, 0.45, 'sit'], [-10, 5.6, 0.9, 'sit'], [8.6, -6, 0.45, 'sit'], [10, -3.6, 0.9, 'sit'], [8.6, -1.2, 0.45, 'sit'], [11.4, 1.2, 1.35, 'sit'], [8.6, 3.4, 0.45, 'sit'], [10, 5.6, 0.9, 'sit']], limits: { minDist: 2, maxDist: 16 } },
      garden: { label: 'Cherry blossom garden', at: [12.5, 0, 4.6], lights: ['day', 'morning'], cam: [0.2, 0, 1], keywords: ['garden', 'tree', 'blossom', 'pond', 'outside', 'castle'],
        spots: { L: [-0.9, 0], C: [0, 0.2], R: [1, 0], BL: [-2.2, -1.2], BR: [2.4, -1.2], FL: [-1.4, 1.2], FR: [1.5, 1.2] }, crowd: [[-3, 1], [3.2, 1.4], [-4, -1], [4.4, -1.4]], limits: { minDist: 2, maxDist: 14 } },
    },
  },
  pirate: {
    label: 'Pirate ship', module: './world_pirate.js',
    base: { sea: true, tship: null, hatchI: 40, lantern: false, lid: 0 },
    fromLight: () => ({}),
    sets: {
      deck: { label: 'Ship deck', at: [3.6, 'DECK', -0.3], lights: ['sea', 'sunset', 'morning'], cam: [-0.75, 0, 0.66], bob: true, keywords: ['deck', 'ship', 'sail', 'sea', 'crew', 'captain', 'pirate'],
        spots: { L: [-0.9, 0], C: [0.2, 0.2], R: [1.3, 0], BL: [-2.2, -1.2], BR: [2.6, -1.0], FL: [-1.6, 0.9], FR: [1.9, 0.9] }, crowd: [[-1.2, -2.6], [1.0, -3.2], [-0.9, -4.4], [0.8, -5.2]], limits: { minDist: 2, maxDist: 3.6, minH: 1.4 } },
      twoships: { label: 'Deck beside an enemy ship', at: [1.5, 'DECK', 0.2], lights: ['sea', 'sunset'], cam: [0.25, 0, 1], bob: true, base: { tship: [0, -9.6] }, keywords: ['enemy', 'attack', 'board', 'treasure ship', 'spotted'],
        spots: { L: [-0.9, 0], C: [0.2, 0.2], R: [1.3, 0], BL: [-2.2, -1.2], BR: [2.6, -1.0], FL: [-1.6, 0.9], FR: [1.9, 0.9] }, crowd: [[-3.2, -0.4], [3.4, -0.6]], limits: { minDist: 3, maxDist: 12, minH: 3.0 } },
      cabin: { label: "Captain's cabin", at: [298.4, 0, 0.4], lights: ['cabin'], cam: [0.35, 0, 0.94], base: { sea: false }, keywords: ['cabin', 'map', 'eat', 'sleep', 'bed', 'room'],
        spots: { L: [-0.9, 0], C: [0.1, 0.1], R: [1.1, 0], BL: [-1.6, -0.8], BR: [1.8, -0.8], FL: [-0.8, 0.9], FR: [0.9, 0.9] }, crowd: [], limits: { minDist: 1.6, maxDist: 3.0, box: [295.5, 304, -3, 3.5] } },
      hold: { label: 'Dark treasure hold', at: [199, 0, -0.6], lights: ['nv', 'cabin'], cam: [0.2, 0, 1], base: { sea: false, lantern: true }, keywords: ['hold', 'below', 'dark', 'treasure', 'chest', 'hidden'],
        spots: { L: [-0.9, 0], C: [0.1, -0.2], R: [1.2, -0.1], BL: [-1.8, -0.9], BR: [2, -0.9], FL: [-0.8, 0.7], FR: [1.0, 0.7] }, crowd: [], limits: { minDist: 1.6, maxDist: 3.4 } },
    },
  },
  road: {
    label: 'Road and cars', module: './world_road.js',
    base: { cars: {}, grooves: 0, warn: 1, crash: 40, limit: false },
    fromLight: () => ({}),
    sets: {
      roadside: { label: 'Roadside', road: [30, 2.5], lights: ['day', 'gold', 'night'], cam: 'across', camSide: 'road', keywords: ['road', 'drive', 'car', 'street', 'speed', 'police'],
        spots: { L: [-1, 0], C: [0, 0.1], R: [1.1, 0], BL: [-2.2, -0.8], BR: [2.2, -0.8], FL: [-1.4, 0.8], FR: [1.4, 0.8] }, crowd: [[-3.2, -0.4], [3.4, -0.3]], limits: { minDist: 2.2, maxDist: 6, minH: 1.1 } },
      driving: { label: 'Driving on the road', road: [60, 1.75], drive: true, lights: ['day', 'gold', 'night'], cam: 'chase', keywords: ['driving', 'drove', 'raced', 'car'],
        spots: { C: [0, 0] }, crowd: [], limits: { minDist: 3, maxDist: 14 } },
      hall: { label: 'Town hall meeting', at: [200, 0.4, -3.4], lights: ['hall'], cam: [0, 0, 1], keywords: ['meeting', 'hall', 'mayor', 'vote', 'council'],
        spots: { L: [-1, 0], C: [0, 0.1], R: [1.1, 0], BL: [-2.2, -0.8], BR: [2.2, -0.8], FL: [-1.4, 0.8], FR: [1.4, 0.8] }, crowd: [], limits: { minDist: 2.4, maxDist: 6, minH: 1.4 } },
    },
  },
  castle: {
    label: 'Medieval castle', module: './world_castle.js',
    base: {}, fromLight: () => ({}),
    sets: {
      courtyard: { label: 'Castle courtyard', at: [0, 0, 1.5], lights: ['day', 'sunset', 'night'], cam: [0.12, 0, 1], keywords: ['castle', 'courtyard', 'knight', 'soldier', 'guard', 'wall', 'siege', 'tournament', 'sword'],
        spots: { L: [-0.9, 0], C: [0, 0.1], R: [1.0, 0], BL: [-2.4, -1.4], BR: [2.5, -1.4], FL: [-1.5, 1.2], FR: [1.6, 1.2] }, crowd: [[-3.4, -1.2], [3.6, -1.0], [-4.6, -2.6], [4.8, -2.8], [-2.2, -3.4], [2.0, -3.6], [-5.6, -0.6], [5.8, -0.4]], crowdAlways: false, limits: { minDist: 2, maxDist: 16 } },
      gate: { label: 'Castle gate', at: [0, 0, -8.6], lights: ['day', 'sunset', 'night'], cam: [0.1, 0, 1], keywords: ['gate', 'door', 'locked', 'enter', 'entrance', 'drawbridge', 'attack'],
        spots: { L: [-0.9, 0], C: [0, 0.1], R: [1.0, 0], BL: [-2.2, -1.2], BR: [2.2, -1.2], FL: [-1.5, 1.2], FR: [1.6, 1.2] }, crowd: [[-3.2, 0.6], [3.4, 0.4], [-4.4, -0.8], [4.6, -0.9]], limits: { minDist: 2, maxDist: 12 } },
      well: { label: 'By the well', at: [-6.2, 0, -1.6], lights: ['day', 'sunset', 'night'], cam: [0.35, 0, 1], keywords: ['well', 'water', 'poison', 'bucket', 'thirst'],
        spots: { L: [-0.9, 0], C: [0, 0.1], R: [1.0, 0], BL: [-1.9, -1.4], BR: [2.2, -1.2], FL: [-1.5, 1.2], FR: [1.6, 1.2] }, crowd: [[3.2, -1], [3.8, 0.6], [-3.4, 0.8]], limits: { minDist: 2, maxDist: 10 } },
      hall: { label: 'Great hall (throne)', at: [200, 0, -6.4], lights: ['hall', 'hallNight'], cam: [0, 0, 1], keywords: ['king', 'queen', 'throne', 'royal', 'court', 'crown', 'palace', 'law', 'order', 'reward'],
        spots: { L: [-1.1, 0], C: [0, 0.1], R: [1.1, 0], BL: [-2.6, -1.0], BR: [2.6, -1.0], FL: [-1.6, 1.3], FR: [1.7, 1.3], THRONE: [0, -3.8, 1.18] }, crowd: [[-3.6, 0.4], [3.6, 0.4], [-3.2, -1.6], [3.3, -1.7], [-2.4, 2.4], [2.6, 2.2]], crowdAlways: true, limits: { minDist: 2, maxDist: 12, box: [192, 208, -10.5, 11.5] } },
      feast: { label: 'Feast tables', at: [205.9, 0, 1.4], lights: ['hall', 'hallNight'], cam: [-1, 0, 0.12], crowdAbs: true, keywords: ['feast', 'food', 'eat', 'dinner', 'banquet', 'hungry', 'bread', 'meal', 'cook'],
        spots: { L: [-0.8, 0], C: [0, 0], R: [0.8, 0], BL: [-1.6, -0.6], BR: [1.6, -0.6], FL: [-0.9, 0.6], FR: [0.9, 0.6] }, crowd: [[-0.05, -3.4, 0.48, 'sit'], [-0.05, -2.2, 0.48, 'sit'], [-0.05, 2.6, 0.48, 'sit'], [-0.05, 3.8, 0.48, 'sit']], crowdAlways: true, limits: { minDist: 3.6, maxDist: 5, box: [199.5, 208, -10.5, 11.5] } },
      village: { label: 'Village street', at: [-60, 0, 0.6], lights: ['day', 'sunset', 'night'], cam: [0, 0, 1], keywords: ['village', 'peasant', 'farmer', 'town', 'house', 'market', 'people', 'tax', 'poor'],
        spots: { L: [-0.9, 0], C: [0, 0.1], R: [1.0, 0], BL: [-2.4, -1.6], BR: [2.6, -1.6], FL: [-1.5, 1.2], FR: [1.6, 1.2] }, crowd: [[-3.4, -1.6], [3.6, -1.8], [-5, -0.8], [5.2, -0.6], [-1.6, -2.6], [1.8, -2.8]], limits: { minDist: 2, maxDist: 14 } },
    },
  },
};
export const CAMERAS = { auto: 'Auto', wide: 'Wide', medium: 'Medium', close: 'Close-up', low: 'Low hero angle', high: 'High angle', side: 'Side angle', orbit: 'Slow orbit' };
export const ACTIONS = { idle: 'Stand', talk: 'Talk', laugh: 'Laugh', shock: 'Shocked', think: 'Think', point: 'Point', wave: 'Wave', cheer: 'Cheer', angry: 'Angry', sly: 'Sly smile', sad: 'Worried', bow: 'Bow', walkin: 'Walk in', walkout: 'Walk out', fall: 'Fall down', sit: 'Sit', sleep: 'Sleep', strike: 'Strike / swing', drive: 'Drive car' };
export const FX = { none: 'None', sparkle: 'Sparkle', stars: 'Dizzy stars', confetti: 'Confetti', puff: 'Dust puff', text: 'Big text', rings: 'Ripple rings' };
