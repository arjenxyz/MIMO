/**
 * Did a part of the app fail to arrive, or arrive from another version than the open page? Both are
 * mended by loading the page again. The second happens while a new version goes live: the open page
 * gets a new part that asks for pieces it doesn't have, and webpack then says "d[e] is not a function".
 */
export function isLoadError(message: string, stack = ""): boolean {
  if (/Loading (CSS )?chunk|ChunkLoadError|dynamically imported module/i.test(message)) return true;
  return /is not a function|reading 'call'/.test(message) && /^[^\n]*(?:\n| {2,})\s*at [^\n]*?\/chunks\/webpack-/.test(stack);
}
