import styled from "styled-components";

/** Fills the screen, so that the host's tools stay at its lower edge. */
export const Screen = styled.div`
  display: flex;
  flex-direction: column;
  @media (min-width: 75rem) {
    min-height: calc(100svh - clamp(1rem, 3vh, 3rem) - 1.5rem);
  }
`;

/** What only the host needs, out of the way of what everyone looks at. */
export const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.8rem;
  margin-top: auto;
  padding-top: 1.2rem;
  text-align: center;
  > span {
    color: #76596e;
    font-size: 1rem;
    font-weight: 600;
  }
`;
