/**
 * The address decides the language: everything below /zh is in Chinese. It
 * stays the same until the browser loads another page, and the code to join a
 * room takes its guests to the language of the host.
 */
const PREFIX = "/zh";

const inside = (path: string) =>
  path === PREFIX || path.startsWith(`${PREFIX}/`);

export const chinese =
  typeof window !== "undefined" && inside(window.location.pathname);

/** The address of a page in the current language. */
export const addressOf = (page: string) =>
  chinese ? PREFIX + (page === "/" ? "" : page) : page;

/** The page at an address, whatever its language. */
export const pageAt = (address: string) =>
  inside(address) ? address.slice(PREFIX.length) || "/" : address;
