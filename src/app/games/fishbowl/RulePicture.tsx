import styled from "styled-components";

/** In the order of the sheet, which has three rows of three. */
const sheet = [
  "sayAnything",
  "notTheName",
  "oneWord",
  "sameNames",
  "noWords",
  "noSounds",
  "write",
  "clock",
  "rounds",
] as const;

type Name = (typeof sheet)[number];

/** Its width comes from wherever it stands. */
export const Picture = styled.i`
  position: relative;
  flex: none;
  display: block;
  aspect-ratio: 1;
  background: url(/rule-icons.webp) 0 0 / 300% 300% no-repeat;
  > svg {
    position: absolute;
    top: 3%;
    right: 3%;
    width: 36%;
  }
`;

/** In a corner, because a line through the picture would hide its face. */
const Forbidden = () => (
  <svg viewBox="0 0 40 40">
    <circle
      cx="20"
      cy="20"
      r="17"
      fill="#d3265f"
      stroke="#401e36"
      strokeWidth="4"
    />
    <path
      d="m13.5 13.5 13 13M26.5 13.5l-13 13"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      strokeLinecap="round"
    />
  </svg>
);

export function RulePicture({ name }: { name: Name }) {
  const index = sheet.indexOf(name);
  return (
    <Picture
      aria-hidden="true"
      style={{
        backgroundPosition: `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`,
      }}
    >
      {name.startsWith("no") && <Forbidden />}
    </Picture>
  );
}

/** One picture for each tip of each round. */
const tips = [
  ["sayAnything", "notTheName"],
  ["oneWord", "sameNames"],
  ["noWords", "noSounds"],
] as const;

/** What a tip of a round means, for whoever only glances at it. */
export const TipPicture = ({
  round,
  index,
}: {
  round: number;
  index: number;
}) => <RulePicture name={tips[round]![index]!} />;
