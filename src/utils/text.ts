/** Counts characters as a reader would, so that "𠮷" is one and not two. */
export const countCharacters = (text: string) => Array.from(text).length;

/** Drops the spaces around a text and keeps one where it has several. */
export const tidySpaces = (text: string) => text.trim().replace(/\s+/g, " ");
