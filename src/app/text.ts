import { chinese } from "./lib/language.ts";
import { en } from "./texts/en.ts";
import { zh } from "./texts/zh.ts";

/** Every text that the web client shows, in the language of the address. */
export const text = chinese ? zh : en;
