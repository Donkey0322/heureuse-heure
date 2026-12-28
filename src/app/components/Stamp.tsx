import styled from "styled-components";

const places = {
  star: "0 0",
  cloud: "100% 0",
  crown: "0 100%",
  alert: "100% 100%",
};

/** One of the small pictures, which are still clear at the size of a letter. */
export const Stamp = styled.i.attrs({ "aria-hidden": true })<{
  $picture: keyof typeof places;
}>`
  display: inline-block;
  aspect-ratio: 1;
  background: url(/team-icons.webp) ${({ $picture }) => places[$picture]} / 200%
    auto no-repeat;
`;
