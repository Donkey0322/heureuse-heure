import { shuffle } from "lodash";
import { useEffect, useState } from "react";
import styled from "styled-components";

import { imageList } from "@/app/assets/地標";

const Background = styled.div`
  background-color: black;
  width: 100vw;
  height: 100vh;
  position: fixed;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0px;
`;

const ImageContainer = styled.img`
  width: 70vmax;
  object-fit: cover;
  object-position: center;
`;

// Vite percent-encodes asset URLs, so decode them to keep the names readable.
const hint = (url: string) =>
  decodeURIComponent(url).match(/\/([^/]+)-\d+/)?.[1];

export default function Slideshow() {
  const [list, setList] = useState(["", ...shuffle(imageList)]);

  useEffect(() => {
    if (list.length === 1) {
      // oxlint-disable-next-line react/set-state-in-effect -- refills the queue once per cycle
      setList((prev) => [...prev, ...shuffle(imageList)]);
    } else {
      console.clear();
      console.log(list.length, hint(list[0]));
      console.log(list.length, hint(list[1]));
    }
  }, [list]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.code === "ArrowRight") setList((prev) => prev.slice(1));
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
    };
  }, []);

  return (
    <Background onClick={() => setList((prev) => prev.slice(1))}>
      <ImageContainer src={list[0]} alt="" />
    </Background>
  );
}
