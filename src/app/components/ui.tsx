import type { ReactNode } from "react";
import styled from "styled-components";
import type { Rejected } from "../../types/protocol.ts";
import { text } from "../text.ts";

const Background = styled.main`
  box-sizing: border-box;
  min-height: 100vh;
  padding: 2rem 1.25rem 3rem;
  background-color: #14213d;
  color: #fdf6e3;
  font-family: system-ui, "PingFang TC", "Noto Sans TC", sans-serif;
  line-height: 1.6;

  a {
    color: #fca311;
    font-weight: 600;
  }

  *:focus-visible {
    outline: 3px solid #fca311;
    outline-offset: 2px;
  }
`;

const Content = styled.div<{ $wide: boolean }>`
  max-width: ${({ $wide }) => ($wide ? "64rem" : "56rem")};
  margin: 0 auto;
`;

type PageProps = { children: ReactNode; wide?: boolean };

export const Page = ({ children, wide = false }: PageProps) => (
  <Background>
    <Content $wide={wide}>{children}</Content>
  </Background>
);

export const Title = styled.h1`
  margin: 0;
  font-size: clamp(2rem, 8vw, 3.25rem);
  line-height: 1.2;
`;

export const Card = styled.section`
  padding: 1.25rem;
  border: 1px solid #52618a;
  border-radius: 0.75rem;

  h2 {
    margin: 0 0 0.5rem;
  }
`;

export const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: 1rem;
  align-items: start;
  margin-top: 1.5rem;
`;

export const Button = styled.button`
  min-height: 3rem;
  padding: 0.5rem 1.5rem;
  border: none;
  border-radius: 0.5rem;
  background-color: #fca311;
  color: #14213d;
  font: inherit;
  font-weight: 700;
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;

/** For actions other than the screen's main one. */
export const PlainButton = styled.button`
  width: 100%;
  min-height: 2.75rem;
  padding: 0.25rem 0.75rem;
  border: 1px solid #52618a;
  border-radius: 0.5rem;
  background-color: #2b3d6b;
  color: inherit;
  font: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
`;

export const Field = styled.label`
  display: block;
  margin-bottom: 1rem;
  font-weight: 600;

  input {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 3rem;
    margin-top: 0.25rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid #52618a;
    border-radius: 0.5rem;
    background-color: #fdf6e3;
    color: #14213d;
    font: inherit;
  }

  small {
    color: #c5cde3;
    font-weight: 400;
  }
`;

const Notice = styled.p`
  padding: 0.75rem 1rem;
  border-left: 4px solid #fca311;
  background-color: #1f2f55;
`;

export const ErrorNotice = ({ children }: { children: ReactNode }) => (
  <Notice role="alert">{children}</Notice>
);

export const StatusNotice = ({ children }: { children: ReactNode }) => (
  <Notice role="status">{children}</Notice>
);

/** Explains why the server refused a command. Renders nothing without one. */
export const RejectionNotice = ({ rejection }: { rejection: Rejected | null }) =>
  rejection && (
    <ErrorNotice>{text.error(rejection.code, rejection.details)}</ErrorNotice>
  );
