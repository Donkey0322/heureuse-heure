import styled from "styled-components";

import { Stamp } from "@/app/components/Stamp.tsx";

/** Larger than a letter, but a line of text gets no higher. */
const Icon = styled(Stamp)`
  flex: none;
  width: 1.6em;
  margin: -0.3em -0.05em;
  vertical-align: -0.15em;
`;

/** Beside the color, for people who cannot tell the colors apart. */
export const TeamIcon = ({ team }: { team: number }) => (
  <Icon $picture={team === 0 ? "star" : "cloud"} />
);
