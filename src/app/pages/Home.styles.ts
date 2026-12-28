import styled, { createGlobalStyle } from "styled-components";

import { look } from "@/app/components/look.ts";

export const ScreenSize = createGlobalStyle`
  html { font-size: clamp(16px,min(1.4vw,2.26svh),40px); }
`;

export const Lobby = styled.main`
  ${look}
  background: #fff8e9;
  font-size: 1rem;
  line-height: 1.22;
  &,
  * {
    box-sizing: border-box;
  }

  button,
  input {
    font: inherit;
    color: inherit;
  }
  button {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    border: none;
    padding: 0;
    background: none;
  }
  *:focus-visible {
    outline: 4px solid #8850cd;
    outline-offset: 6px;
  }
  svg {
    display: block;
    height: 1.15em;
    width: 1.15em;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }
  & {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100svh;
    padding: 1rem 0 1.5rem;
    overflow: clip;
  }
  .sky,
  .sky:before,
  .sky:after {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: -2;
  }
  .sky:before,
  .sky:after {
    content: "";
    background: center/100% 100% no-repeat;
    transform-origin: top;
    animation: tide 8s ease-in-out infinite alternate;
  }
  .sky:before {
    background-image: url(/waves-top.svg);
    bottom: 79%;
  }
  .sky:after {
    background-image: url(/waves-bottom.svg);
    top: 75%;
    transform-origin: bottom;
    animation-delay: -5s;
  }
  @keyframes tide {
    to {
      transform: scale(1.08, 0.85);
    }
  }

  .close {
    border: 2.5px solid;
    border-radius: 50%;
    background: #fffdf4;
    box-shadow: 0 3px;
    display: grid;
    place-items: center;
    width: 2.65rem;
    height: 2.65rem;
    transition: transform 0.16s;
  }
  .close:hover {
    transform: rotate(-10deg) translateY(-3px);
  }
  .logo {
    width: min(29rem, 57vw, 53svh);
    aspect-ratio: 2000/768;
    margin: 0 0 1.05rem;
  }
  .logo img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    animation: breathe 5s ease-in-out infinite;
  }
  @keyframes breathe {
    50% {
      transform: translateY(-4px) rotate(-0.7deg);
    }
  }
  .bar {
    position: relative;
    margin: 0 0 1.9rem;
  }
  form {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.95rem;
    border: var(--edge);
    border-radius: 1.65rem;
    padding: 0.68rem 0.8rem 0.68rem 1.28rem;
    background: #fffdf6;
    box-shadow: var(--lift);
    font-size: 1.18rem;
    font-weight: 650;
  }
  .pal {
    position: absolute;
    width: 12rem;
    height: 12rem;
    bottom: -2.95rem;
    pointer-events: none;
  }
  .pal:before {
    content: "";
    position: absolute;
    inset: 0;
    background: url(/friends.webp) 0 center/200% auto no-repeat;
    animation: peek 6s ease-in-out infinite;
    transform-origin: 65% 75%;
  }
  .dog {
    right: 95%;
  }
  .bunny {
    left: 95%;
  }
  .bunny:before {
    background-position: 100% center;
    animation-delay: -3s;
    transform-origin: 35% 75%;
  }
  @keyframes peek {
    0%,
    66%,
    100% {
      transform: rotate(0);
    }
    76%,
    86% {
      transform: rotate(-7deg) translateY(-0.35rem);
    }
  }
  .bar:focus-within .pal:before {
    animation-duration: 1.6s;
  }
  .code {
    min-width: 0;
    position: relative;
    display: flex;
    gap: 0.23rem;
    width: 12.91rem;
    container-type: inline-size;
    cursor: text;
  }
  .code i {
    flex: 1 1 0;
    height: 2.65rem;
    border-radius: 0.62rem;
    background: #f7efdf;
    display: grid;
    place-items: center;
    font-size: 1.55rem;
    font-style: normal;
    border: 2px solid transparent;
  }
  .code i:empty:before {
    content: "";
    background: #baa7a3;
    width: 0.5rem;
    height: 3px;
    border-radius: 4px;
  }
  .code:focus-within i.next {
    border-color: var(--ink);
    background: #fff5a4;
  }
  .code input {
    position: absolute;
    inset: 0;
    width: 100%;
    /* Match the native text hit areas to the six visible cells. */
    font-family: monospace;
    letter-spacing: calc(100cqw / 6 - 1ch);
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: text;
  }
  .action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    min-height: 2.9rem;
    background: var(--lemon);
    border: var(--edge);
    border-radius: 1rem;
    box-shadow: 0 3px var(--ink);
    font-weight: 700;
    font-size: 1.12rem;
    padding: 0.3rem 1.05rem;
    transition:
      transform 0.15s,
      box-shadow 0.15s;
  }
  form button.action {
    background: var(--berry);
  }
  .action:hover {
    transform: translateY(-2px);
    box-shadow: 0 5px var(--ink);
  }
  .action:active {
    transform: translateY(3px);
    box-shadow: none;
  }
  .games {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.55rem;
    width: min(88%, 62rem, 140svh);
  }
  .games > div {
    min-width: 0;
  }
  .card {
    width: 100%;
    height: 100%;
    position: relative;
    display: block;
    text-align: left;
    border: var(--edge);
    border-radius: 1.75rem;
    box-shadow: 0 0.42rem var(--ink);
    background: #fffdf5;
    overflow: hidden;
    transition:
      transform 0.25s cubic-bezier(0.2, 1.6, 0.45, 1),
      box-shadow 0.25s;
  }
  .art {
    position: relative;
    overflow: hidden;
    display: block;
    aspect-ratio: 2.05;
    border-bottom: var(--edge);
    background: #9af6d2;
  }
  .art:before {
    content: "";
    position: absolute;
    inset: 0;
    background: url(/covers.webp) top center/100% auto no-repeat;
    transition: transform 0.45s cubic-bezier(0.2, 1.55, 0.5, 1);
  }
  .quiz .art:before {
    background-position: bottom center;
  }
  .quiz .art {
    background: #d49bf8;
  }
  .caption {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.92rem 1.1rem 1rem;
  }
  .caption h2 {
    margin: 0;
    font-size: 2.05rem;
    letter-spacing: -0.035em;
    line-height: 1.1;
  }
  .meta {
    display: flex;
    gap: 0.36rem;
    align-items: center;
    font-size: 0.98rem;
    font-weight: 550;
    margin-top: 0.35rem;
  }
  .meta svg {
    fill: currentColor;
    stroke-width: 1.2;
  }
  .tag {
    border-radius: 5rem;
    font-size: 0.95rem;
    padding: 0.5rem 0.78rem;
    background: #efe0ff;
    font-weight: 650;
    white-space: nowrap;
  }
  @media (hover: hover) {
    .playable:hover {
      transform: translateY(-7px) rotate(-1deg);
      box-shadow: 0 0.66rem var(--ink);
    }
    .playable:hover .art:before {
      transform: scale(1.055) translateY(-2%);
    }
    .playable:hover .action svg {
      transform: translateX(3px);
    }
  }
  .playable:active {
    transform: scale(0.98);
  }
  .card .art:after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
      120deg,
      transparent 35%,
      #ffffff66 49%,
      transparent 64%
    );
    transform: translateX(-100%);
  }
  .card:hover .art:after {
    transform: translateX(100%);
    transition: transform 0.75s;
  }
  .bubble {
    position: absolute;
    bottom: -2rem;
    border: 2px solid #fff;
    border-radius: 50%;
    box-shadow: inset 2px 2px #fff9;
    background: #9decff88;
    animation: rise 4s infinite ease-in;
  }
  @keyframes rise {
    0%,
    38% {
      opacity: 0;
    }
    42%,
    85% {
      opacity: 1;
    }
    100% {
      transform: translate(12px, -11rem);
      opacity: 0;
    }
  }
  .twinkle {
    position: absolute;
    z-index: -1;
    animation: wink 3s ease-in-out infinite;
    pointer-events: none;
  }
  .twinkle svg {
    height: 100%;
    width: 100%;
    stroke-width: 1.6;
    fill: var(--lemon);
  }
  @keyframes wink {
    0%,
    100% {
      transform: scale(0.7) rotate(-12deg);
    }
    50% {
      transform: scale(1.04) rotate(8deg);
    }
  }
  dialog {
    color: inherit;
    background: #fff8e9;
    width: min(93%, 27rem);
    border: var(--edge);
    border-radius: 1.8rem;
    box-shadow: 0 8px var(--ink);
    padding: 1.5rem;
    text-align: center;
  }
  dialog::backdrop {
    background: #32172e77;
    backdrop-filter: blur(5px);
  }
  dialog[open] {
    animation: pop 0.32s ease-out;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(20px) scale(0.86);
    }
    65% {
      transform: scale(1.03);
    }
  }
  .close {
    position: absolute;
    top: 1rem;
    right: 1rem;
    width: 2.2rem;
    height: 2.2rem;
  }
  .scene {
    background: url(/scenes.webp) 100% 0/300% 200%;
    width: 10rem;
    aspect-ratio: 1;
    margin: auto;
  }
  dialog h2 {
    font-size: 2rem;
    margin: 0.35rem 0;
  }
  dialog p {
    line-height: 1.45;
    margin: 0.5rem 0 1.2rem;
  }
  @media (max-width: 900px) {
    .pal {
      width: 9rem;
      height: 9rem;
      bottom: -2rem;
    }
    .games {
      width: 93%;
      gap: 1rem;
    }
    .caption {
      padding: 0.85rem;
    }
    .caption h2 {
      font-size: 1.7rem;
    }
    .tag {
      font-size: 0.85rem;
    }
    .caption .action {
      padding: 0.35rem 0.7rem;
    }
  }
  @media (min-width: 731px) and (max-width: 825px) {
    .meta {
      font-size: 0.86rem;
    }
    .caption .action {
      font-size: 1rem;
    }
  }
  @media (max-width: 730px) {
    .logo {
      width: min(56vw, 33svh);
      margin-bottom: 0.8rem;
    }
    & {
      padding: 1.2rem 0 1.45rem;
    }

    .bar,
    .games {
      width: min(92%, 27rem);
    }
    .bar {
      margin-bottom: 1.35rem;
    }
    form {
      padding: 0.67rem 0.48rem 0.48rem;
      gap: 0.45rem;
      justify-content: space-between;
      border-radius: 1.2rem;
    }
    form > label:first-child {
      position: absolute;
      top: -0.65rem;
      left: 50%;
      transform: translateX(-50%);
      border-radius: 1rem;
      background: #fffdf6;
      padding: 0 0.6rem;
      font-size: 0.84rem;
      white-space: nowrap;
    }
    form button.action {
      white-space: nowrap;
    }

    .code {
      gap: 3px;
      flex: 1;
    }
    .code i {
      min-width: 0;
      font-size: 1.32rem;
      height: 2.48rem;
    }
    .action {
      font-size: 1rem;
      padding: 0.2rem 0.62rem;
      min-height: 2.56rem;
      gap: 0.28rem;
      border-radius: 0.8rem;
    }
    .pal {
      width: 23%;
      height: auto;
      aspect-ratio: 1;
      bottom: 74%;
    }
    .dog {
      right: 78%;
    }
    .bunny {
      left: 78%;
    }
    .games {
      grid-template-columns: 1fr;
      gap: 1.18rem;
    }
    .art {
      aspect-ratio: 2.2;
    }
    .caption {
      padding: 0.69rem 0.8rem;
    }
    .meta {
      font-size: 0.88rem;
      margin-top: 0.18rem;
    }
    .caption h2 {
      margin: 0;
      font-size: 1.58rem;
    }
    .tag {
      font-size: 0.84rem;
    }
    .card {
      border-radius: 1.4rem;
    }
    .sky:before {
      bottom: 86%;
    }
    .sky:after {
      top: 82%;
    }
    .twinkle {
      display: none;
    }
  }
  @media (max-width: 730px) and (max-height: 760px) {
    .art {
      aspect-ratio: 2.7;
    }
    .logo {
      width: min(48vw, 31svh);
    }
    .caption {
      padding: 0.55rem 0.75rem;
    }
    & {
      padding: 0.8rem 0 1rem;
    }

    .bunny,
    .dog {
      width: 20%;
      bottom: 72%;
    }
  }
  @media (max-width: 360px) {
    .caption .action {
      font-size: 0.9rem;
      padding: 0.25rem 0.48rem;
    }
    .caption {
      padding: 0.5rem;
    }
    .caption h2 {
      margin: 0;
      font-size: 1.35rem;
    }
    .tag {
      padding: 0.38rem 0.52rem;
    }
    .meta {
      font-size: 0.8rem;
    }
    .games {
      gap: 1rem;
    }
    .bar {
      margin-bottom: 1rem;
    }
  }
  @media (min-width: 731px) and (max-height: 640px) {
    .art {
      aspect-ratio: 2.7;
    }
    .games {
      width: min(89%, 54rem);
    }
  }

  .card h2 button {
    text-align: left;
    font-weight: inherit;
    letter-spacing: inherit;
  }
  .card h2 button::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  .card h2 button:focus-visible {
    outline: 0;
  }
  .card:has(h2 button:focus-visible) {
    outline: 4px solid #8850cd;
    outline-offset: 5px;
  }
  .caption .action {
    position: relative;
    white-space: nowrap;
  }
  .games:has(> :nth-child(3)) {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  }
  .games:has(> :nth-child(3)) .caption {
    flex-wrap: wrap;
  }
  .code:focus-within {
    outline: 2px solid #8850cd;
    outline-offset: 3px;
    border-radius: 0.62rem;
  }
  .code:has([aria-invalid="true"]) i {
    background: #ffe2ea;
  }
  .code:focus-within i.selected {
    background: var(--lilac);
  }
  .code i:not(:empty) {
    animation: digit 0.22s ease-out;
  }
  @keyframes digit {
    from {
      transform: translateY(4px) scale(0.82);
    }
    60% {
      transform: translateY(-3px) scale(1.08);
    }
  }
  .action:disabled {
    cursor: default;
    background: #eee3ef;
    box-shadow: none;
    transform: none;
  }
  .return {
    position: absolute;
    left: 1rem;
    top: 1rem;
    font-size: 0.92rem;
    background: var(--lilac);
  }
  .error {
    max-width: 90%;
    margin: -1rem auto 0.8rem;
  }
  .error p {
    margin: 0;
  }
  @media (max-width: 56rem) {
    .return {
      position: static;
      margin: 0 0 1.1rem;
      min-height: 2.15rem;
    }
  }
  @media (max-width: 730px) {
    &:has(.return) .art {
      aspect-ratio: 2.85;
    }
  }
  @media (max-width: 360px) {
    &:has(.return) .art {
      aspect-ratio: 3.5;
    }
    form button.action svg {
      display: none;
    }
  }
  @media (min-width: 560px) and (max-width: 730px) and (max-height: 500px) {
    .games {
      grid-template-columns: 1fr 1fr;
      gap: 0.8rem;
    }
    .caption .action {
      font-size: 0.86rem;
      padding: 0.2rem 0.5rem;
    }
    .caption h2 {
      font-size: 1.3rem;
    }
    .meta {
      font-size: 0.78rem;
    }
    .caption .action svg {
      display: none;
    }
    .bar {
      width: 52%;
    }
    .pal {
      height: auto;
      width: 26%;
      bottom: -0.85rem;
    }
    .dog {
      right: 96%;
    }
    .bunny {
      left: 96%;
    }
    .return {
      font-size: 0.78rem;
      padding: 0.25rem;
    }
  }
  @media (min-width: 560px) and (max-height: 500px) {
    & {
      padding: 0.4rem 0 0.7rem;
    }
    .logo {
      width: 30svh;
      margin-bottom: 0.35rem;
    }
    .bar {
      margin-bottom: 0.85rem;
    }
    form {
      padding: 0.25rem 0.6rem;
    }
    .games {
      width: min(95%, 200svh);
    }
    .art {
      aspect-ratio: 3;
    }
    .caption {
      padding: 0.42rem 0.7rem;
    }
    @media (min-width: 731px) {
      .pal {
        width: 7rem;
        height: 7rem;
        bottom: -1.3rem;
      }
    }
    .return {
      position: absolute;
      top: 0.45rem;
      left: 0.6rem;
    }
  }
`;
