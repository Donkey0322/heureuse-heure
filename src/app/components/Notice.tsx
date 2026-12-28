import styled from "styled-components";

import type { ReactNode } from "react";

import { LargeText, Page } from "./ui.tsx";

const Layout = styled.div`
  display: grid;
  align-content: center;
  max-width: 24rem;
  min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  margin: 0 auto;
  padding: 0 0.5rem;
  text-align: center;
  h1 {
    margin: 0;
    font-size: clamp(2rem, 10vw, 2.6rem);
    line-height: 1.08;
  }
  h1 + p {
    margin: 0.5rem 0 0;
    font-size: 1.2rem;
    font-weight: 600;
    text-wrap: balance;
  }
  @media (min-width: 48rem), (orientation: landscape) {
    grid-template-columns: 19rem auto;
    align-items: center;
    justify-content: center;
    gap: 3rem;
    max-width: none;
    text-align: left;
    h1,
    h1 + p {
      text-align: left;
    }
    /* Text on two lines would otherwise push everything to the left. */
    h1 {
      max-width: 7em;
    }
    h1 + p {
      max-width: 14em;
    }
  }
  /* A TV. The television on it grows with everything else. */
  @media (min-width: 60rem) and (min-height: 35rem) {
    grid-template-columns: auto auto;
    gap: 3.5rem;
    > :first-child {
      width: 19rem;
      zoom: 1.6;
    }
    h1 {
      font-size: 3.6rem;
    }
    h1 + p {
      font-size: 1.6rem;
    }
  }
`;

const Actions = styled.div`
  display: grid;
  gap: 0.9rem;
  margin-top: 1.7rem;
  button {
    min-height: 3.75rem;
    border-radius: 1.2rem;
    font-size: 1.4rem;
  }
  button + button {
    min-height: 2.75rem;
    border-radius: 1rem;
    background: #fffdf6;
    font-size: 1.1rem;
  }
  @media (min-width: 48rem), (orientation: landscape) {
    justify-items: start;
  }
`;

type Props = {
  picture: ReactNode;
  title: string;
  /** What this means, or what to do now. */
  hint: string;
  /** The buttons, with the most likely one first. */
  children: ReactNode;
};

/** A page with nothing to do but to go on somewhere else. */
export const Notice = ({ picture, title, hint, children }: Props) => (
  <Page wide beside>
    <LargeText />
    <Layout>
      <div>{picture}</div>
      <div>
        <div role="alert">
          <h1>{title}</h1>
          <p>{hint}</p>
        </div>
        <Actions>{children}</Actions>
      </div>
    </Layout>
  </Page>
);
