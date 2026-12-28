import styled from "styled-components";

import { text } from "@/app/text.ts";

import { Icon, Rounds } from "./RuleParts.tsx";
import { RulePicture } from "./RulePicture.tsx";

const Steps = styled.ol`
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  text-align: left;
  li {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    line-height: 1.2;
  }
  strong {
    display: block;
    font-size: 1.2rem;
    text-wrap: balance;
  }
  small {
    color: #76596e;
    font-size: 1rem;
    font-weight: 600;
  }
  /* Side by side, with the pictures on top. */
  @media (min-width: 44rem) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    text-align: center;
    li {
      flex-direction: column;
      justify-content: start;
      gap: 0.6rem;
    }
    ${Rounds} {
      justify-content: center;
    }
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    gap: 1.5rem;
    ${Icon} {
      width: 6rem;
      border-radius: 1.6rem;
    }
    strong {
      margin-bottom: 0.3rem;
      font-size: 1.7rem;
    }
    small {
      font-size: 1.35rem;
    }
    ${Rounds} {
      gap: 0.4rem;
      span {
        padding: 0.05rem 0.7rem;
        border-radius: 1rem;
        font-size: 1.15rem;
      }
    }
  }
`;

/** For someone who has never played, before anything is set up. */
export const HowToPlay = () => (
  <Steps>
    <li>
      <Icon style={{ background: "var(--lemon)" }}>
        <RulePicture name="write" />
      </Icon>
      <div>
        <strong>{text.preview.write}</strong>
        <small>{text.preview.writeHint}</small>
      </div>
    </li>
    <li>
      <Icon style={{ background: "#a9dcff" }}>
        <img src="/cheer.webp" alt="" />
      </Icon>
      <div>
        <strong>{text.lobby.play}</strong>
        <small>{text.preview.playHint}</small>
      </div>
    </li>
    <li>
      <Icon style={{ background: "var(--lilac)" }}>
        <RulePicture name="rounds" />
      </Icon>
      <div>
        <strong>{text.lobby.rounds(text.rounds.length)}</strong>
        <Rounds>
          {text.rounds.map(({ name }) => (
            <span key={name}>{name}</span>
          ))}
        </Rounds>
      </div>
    </li>
  </Steps>
);
