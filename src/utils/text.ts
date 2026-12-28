/** Counts characters as a reader would, so that "𠮷" is one and not two. */
export const countCharacters = (text: string) => Array.from(text).length;

/** Drops the spaces around a text and keeps one where it has several. */
export const tidySpaces = (text: string) => text.trim().replace(/\s+/g, " ");

/** Roughly how many times its font size a name is wide. */
export const widthOf = (name: string) =>
  Array.from(name).reduce(
    (sum, letter) =>
      sum +
      (/[ -~À-ɏ]/.test(letter) ? (/[A-Zmw@%]/.test(letter) ? 0.85 : 0.6) : 1.1),
    0
  );
