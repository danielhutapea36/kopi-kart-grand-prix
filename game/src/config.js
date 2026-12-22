// Kopi Kart — Grand Prix Warung: shared constants.
// One small file per job; this one only holds numbers and names.

/** Fixed simulation step, seconds. The loop advances the world in these. */
export const STEP = 1 / 60;
/** Laps to finish a race. */
export const LAPS = 3;
/** The world the track lives in, in pixels. */
export const WORLD = { width: 2600, height: 1700 };
/** Half the drivable width of the track, in pixels. */
export const TRACK_HALF = 58;
/** Kart collision radius, in pixels. */
export const KART_RADIUS = 15;
/** Player top speed on tarmac, pixels per second. */
export const PLAYER_TOP_SPEED = 430;
/** How fast a kart speeds up / slows down, pixels per second squared. */
export const ACCEL = 620;
export const BRAKE = 900;
export const REVERSE_TOP = 140;
/** Steering: radians per second at full lock, scaled down at top speed. */
export const STEER_RATE = 2.4;
/** Off-tarmac top speed is this fraction of the on-tarmac one. */
export const OFFTRACK_FACTOR = 0.45;
/** Seconds a turbo boost lasts, and its top-speed multiplier. */
export const TURBO_SECONDS = 2.5;
export const TURBO_MULTIPLIER = 1.55;
/** Seconds a Gula Batu shield lasts. */
export const SHIELD_SECONDS = 6;
/** Seconds a kart spins after hitting an oil slick. */
export const SPIN_SECONDS = 1.2;
/** Seconds an item box takes to come back after being picked up. */
export const BOX_RESPAWN_SECONDS = 4;
/** Seconds an oil slick stays on the track. */
export const SLICK_SECONDS = 12;
/** Countdown length before the lights go out. */
export const COUNTDOWN_SECONDS = 3.2;

/**
 * The eight karts on the grid. Names, kart names and colours are all original:
 * a warung kopi menu turned into a racing grid. `skill` (0..1) scales an AI
 * kart's top speed and how sharply it takes corners.
 */
export const RACERS = [
  { name: 'Kamu', kart: 'Tubruk', color: '#e33f2f', accent: '#ffffff', skill: 0.97 },
  { name: 'Sari', kart: 'Es Kopi Susu', color: '#f2d8a7', accent: '#7a4a21', skill: 0.94 },
  { name: 'Bimo', kart: 'V60', color: '#ff8c1a', accent: '#3d2200', skill: 0.96 },
  { name: 'Rani', kart: 'Gula Aren', color: '#8a5a2b', accent: '#ffe9b0', skill: 0.92 },
  { name: 'Dedi', kart: 'Kopi Luwak', color: '#6c4fd8', accent: '#ffffff', skill: 0.95 },
  { name: 'Maya', kart: 'Cold Brew', color: '#1fa8a0', accent: '#062f2c', skill: 0.93 },
  { name: 'Agus', kart: 'French Press', color: '#3fae4e', accent: '#0c2f12', skill: 0.91 },
  { name: 'Lina', kart: 'Moka Pot', color: '#e86aa8', accent: '#3d0a24', skill: 0.9 },
];

/** The three pickups. `label` is what the HUD and the results show. */
export const ITEMS = {
  turbo: { key: 'turbo', label: 'Biji Kopi Turbo', short: 'TURBO', color: '#ffb400', hint: 'Boost!' },
  shield: { key: 'shield', label: 'Gula Batu', short: 'GULA', color: '#7fd4ff', hint: 'Shield!' },
  oil: { key: 'oil', label: 'Es Batu', short: 'ES BATU', color: '#9be8ff', hint: 'Slick!' },
};
export const ITEM_KEYS = ['turbo', 'shield', 'oil'];
