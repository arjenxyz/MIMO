/**
 * The things that float on the pond at the top of a page, one per page. Like lib/pond.ts this is SVG
 * text made of our own numbers and colours; nothing a person typed goes into it. They are drawn
 * around the water line (y = 34) and fit SPOT_BOX.
 */
export const SPOT_BOX: [number, number, number, number] = [-84, -126, 168, 164];

const word = (x: number, y: number, t: string, size = 17, fill = "#1d30ae") =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${fill}" style="font-family:var(--font-show),sans-serif">${t}</text>`;
const hull = (a: string, b: string) => `<path d="M-74 0H74C68 26 50 34 36 34H-36C-50 34-68 26-74 0Z" fill="${a}"/><path d="M-74 0H74L71 9H-71Z" fill="${b}"/>`;

/** A boat with an irregular verb on its sails. */
export const SAIL = `<rect x="-3" y="-122" width="6" height="124" rx="3" fill="#c04c3c"/><path d="M-9-114V-14H-64C-58-54-38-92-9-114Z" fill="#fff"/><path d="M9-108V-14H68C62-52 42-86 9-108Z" fill="#e9ff5e"/><path d="M3-122l22 7-22 8Z" fill="#ff8a70"/>${word(-31, -28, "go")}${word(35, -28, "went")}${hull("#ff8a70", "#ffb09c")}`;
/** Word cards on a raft. */
export const CARDS = `<g transform="translate(-26 -6) rotate(-14)"><rect x="-22" y="-66" width="44" height="62" rx="7" fill="#a9b7ff"/></g><g transform="translate(26 -6) rotate(14)"><rect x="-22" y="-66" width="44" height="62" rx="7" fill="#ffb3c4"/></g><rect x="-26" y="-84" width="52" height="76" rx="8" fill="#fff"/><rect x="-16" y="-72" width="32" height="8" rx="4" fill="#1d30ae"/><path d="M-14-52H14M-14-40H14M-14-28H8" stroke="#ff8a70" stroke-width="5" stroke-linecap="round"/><rect x="-78" y="-6" width="156" height="14" rx="7" fill="#e0634e"/><rect x="-70" y="6" width="140" height="13" rx="6.5" fill="#c04c3c"/>`;
export const BOOK = `<path d="M0-34C-22-54-54-54-76-46V-2C-54-10-22-8 0 8Z" fill="#fff"/><path d="M0-34C22-54 54-54 76-46V-2C54-10 22-8 0 8Z" fill="#dfe6ff"/><path d="M-62-32q22-5 44 6M-62-20q22-5 44 6M18-26q22-11 44-6" stroke="#8294f5" stroke-width="4.5" fill="none" stroke-linecap="round"/><rect x="20" y="-19" width="34" height="11" rx="4" fill="#e9ff5e" transform="rotate(-6 37 -13)"/><path d="M-82-2C-54-14-20-10 0 6 20-10 54-14 82-2L76 14C50 4 20 8 0 20-20 8-50 4-76 14Z" fill="#2b44d6"/><path d="M50-50v-22l9 7 9-7v20Z" fill="#ff8a70"/>`;
/** A letter in a bottle. */
export const BOTTLE = `<g transform="rotate(-24)"><rect x="-12" y="-48" width="24" height="14" rx="4" fill="#c04c3c"/><path d="M-10-36H10V-22C24-14 24-4 24 6V34q0 8-8 8H-16q-8 0-8-8V6C-24-4-24-14-10-22Z" fill="#cfe6ff" opacity=".85"/><rect x="-11" y="-2" width="22" height="34" rx="5" fill="#fff"/><path d="M-6 8H6M-6 16H6M-6 24H2" stroke="#8294f5" stroke-width="3"/></g>`;
/** The treasure on the floor of the Progress page. */
export const CHEST = `<path d="M-46-34C-46-66 46-66 46-34L40-44H-40Z" fill="#c04c3c"/><path d="M-40-36C-30-54-16-46-8-54 4-46 16-56 24-46 34-46 38-40 40-34Z" fill="#e9ff5e"/><circle cx="-18" cy="-44" r="5" fill="#fff"/><circle cx="12" cy="-46" r="5" fill="#ffb3c4"/><rect x="-46" y="-36" width="92" height="42" rx="6" fill="#e0634e"/><rect x="-46" y="-36" width="92" height="9" rx="4" fill="#ff8a70"/><rect x="-9" y="-38" width="18" height="20" rx="5" fill="#e9ff5e"/><circle cy="-29" r="3" fill="#c04c3c"/>`;
/** The treasure box on the water. */
export const CHEST_SPOT = `<g transform="translate(0 18)">${CHEST}</g>`;

const RAFT = `<rect x="-78" y="8" width="156" height="14" rx="7" fill="#e0634e"/><rect x="-70" y="20" width="140" height="13" rx="6.5" fill="#c04c3c"/>`;

/** The bottle, lying on the water. */
export const LETTER = `<g transform="translate(4 -14) rotate(68) scale(1.5)">${BOTTLE}</g>`;
/** A small boat with a flag of its own. */
export const BOAT = `<rect x="-3" y="-104" width="6" height="106" rx="3" fill="#c04c3c"/><path d="M8-98V-12H66C60-50 42-80 8-98Z" fill="#fff"/><path d="M-8-84V-12H-52C-46-46-32-70-8-84Z" fill="#ffb3c4"/><path d="M3-104l24 8-24 8Z" fill="#e9ff5e"/><circle cx="30" cy="-40" r="9" fill="#2b44d6"/><path d="M14-14c2-17 30-17 32 0Z" fill="#2b44d6"/>${hull("#ff8a70", "#ffb09c")}`;
/** A buoy with a ring and a light. */
export const BUOY = `<path d="M-12-88H12L30 6H-30Z" fill="#fff"/><path d="M-17-62H17L22-36H-22Z" fill="#ff8a70"/><rect x="-15" y="-96" width="30" height="10" rx="5" fill="#1d30ae"/><path d="M-10-96v-12a10 10 0 0 1 20 0v12Z" fill="#e9ff5e"/><ellipse cy="10" rx="56" ry="17" fill="#ff8a70"/><path d="M-56 10a56 17 0 0 0 22 13.5l7-13a28 7 0 0 1-9-4L-48 1Q-56 5-56 10ZM56 10a56 17 0 0 1-22 13.5l-7-13a28 7 0 0 0 9-4L48 1Q56 5 56 10Z" fill="#fff"/><ellipse cy="6" rx="30" ry="7.5" fill="#1a40b4"/><path d="M-29 1H29L30 7Q0 15-30 7Z" fill="#fff"/>`;
/** A lighthouse on its rock. */
export const LIGHTHOUSE = `<path d="M-14-96L-82-116V-82ZM14-96L82-116V-82Z" fill="#e9ff5e" opacity=".4"/><path d="M-62 32C-56 8-38 12-26 0H26C42 6 58 8 64 32Z" fill="#8294f5"/><path d="M-15-80H15L24 6H-24Z" fill="#fff"/><path d="M-17.5-56H17.5L20-32H-20ZM-22.5-10H22.5L24 6H-24Z" fill="#ff8a70"/><rect x="-21" y="-84" width="42" height="8" rx="4" fill="#1d30ae"/><rect x="-12" y="-108" width="24" height="26" rx="3" fill="#e9ff5e"/><path d="M-18-106Q0-130 18-106Z" fill="#c04c3c"/><path d="M-6 6V-4a6 6 0 0 1 12 0V6Z" fill="#1d30ae"/>`;
/** The big screen of a live game, on a raft. */
export const SCREEN = `<path d="M-30 10L-22-20M30 10L22-20" stroke="#c04c3c" stroke-width="7" stroke-linecap="round"/><rect x="-70" y="-98" width="140" height="86" rx="11" fill="#12297c"/><rect x="-61" y="-89" width="122" height="68" rx="5" fill="#fff"/>${word(0, -66, "A or B?", 19)}<rect x="-52" y="-55" width="48" height="26" rx="6" fill="#ff8a70"/><rect x="4" y="-55" width="48" height="26" rx="6" fill="#e9ff5e"/>${word(-28, -36, "A")}${word(28, -36, "B")}${RAFT}`;
/** A magnifier on a raft. */
export const LENS = `<path d="M22-32L52 6" stroke="#c04c3c" stroke-width="15" stroke-linecap="round"/><circle cx="-8" cy="-66" r="46" fill="#ff8a70"/><circle cx="-8" cy="-66" r="36" fill="#eaf2ff"/>${word(-8, -57, "word", 25)}<path d="M-36-76a31 31 0 0 1 18-20" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>${RAFT}`;
