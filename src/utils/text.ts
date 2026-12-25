/** Counts characters as a reader would, so that "𠮷" is one and not two. */
export const countCharacters = (text: string) => Array.from(text).length;
