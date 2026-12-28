import styled from "styled-components";

/** What the host is asked, in a dialog that the whole room may see. */
export const Question = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.1rem;
  && p {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.35;
    text-wrap: balance;
  }
  @media (max-height: 26rem) {
    gap: 0.75rem;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    gap: 1.4rem;
    && p {
      font-size: 1.7rem;
    }
  }
`;

/** The ways out of a question, side by side. */
export const Answers = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.9rem;
  button {
    width: auto;
    min-height: 3rem;
    padding-inline: 1.4rem;
    font-size: 1.15rem;
    font-weight: 700;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    gap: 1.2rem;
    button {
      min-height: 3.7rem;
      padding-inline: 1.9rem;
      border-radius: 1.2rem;
      font-size: 1.6rem;
    }
  }
`;

/** Few names are large. Many share the same space. */
const sizeFor = (count: number) =>
  count <= 6 ? 1 : count <= 12 ? 0.76 : count <= 24 ? 0.6 : 0.52;

/** Names to choose from, or only to read. */
export const Names = styled.ul<{ $count: number }>`
  --size: ${({ $count }) => sizeFor($count)};
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.45em;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: max(0.9rem, 1.3rem * var(--size));
  font-weight: 700;
  line-height: 1.2;
  li {
    max-width: 100%;
  }
  @media (min-width: 60rem) and (min-height: 35rem) {
    font-size: calc(1.65rem * var(--size));
  }
`;

export const Tag = styled.li`
  padding: 0.12em 0.65em 0.16em;
  border: var(--edge);
  border-radius: 0.6em;
  background: #fffdf6;
`;
