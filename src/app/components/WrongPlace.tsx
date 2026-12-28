import { useEffect, useState } from "react";
import styled from "styled-components";

import { errorCodeOf, findRoom } from "@/app/lib/api.ts";
import { navigate } from "@/app/lib/router.ts";
import { text } from "@/app/text.ts";

import { Notice } from "./Notice.tsx";
import { Art, Connecting } from "./Scenes.tsx";
import { NameCard, Television } from "./Television.tsx";
import { Button } from "./ui.tsx";

/** The pictures have some space around them, which the page does not need. */
const Picture = styled(Art)`
  width: min(100%, 20rem, 44svh);
  margin: -1rem auto -0.5rem;
  @media (min-width: 48rem), (orientation: landscape) {
    width: min(100%, 80svh);
  }
`;

const BackHome = () => (
  <Button onClick={() => navigate("/")}>{text.backHome}</Button>
);

export const PageNotFound = () => (
  <Notice
    picture={<Picture $scene="lost" />}
    title={text.wrongPlace.page}
    hint={text.wrongPlace.pageHint}
  >
    <BackHome />
  </Notice>
);

export const GameNotReady = () => (
  <Notice
    picture={<Picture $scene="waiting" />}
    title={text.wrongPlace.game}
    hint={text.wrongPlace.gameHint}
  >
    <Button onClick={() => navigate("/")}>{text.wrongPlace.games}</Button>
  </Notice>
);

export const NoOpenRoom = () => (
  <Notice
    picture={<Picture $scene="bowl" />}
    title={text.wrongPlace.noRoom}
    hint={text.wrongPlace.noRoomHint}
  >
    <Button onClick={() => navigate("/new/fishbowl")}>
      {text.ended.newRoom}
    </Button>
    <BackHome />
  </Notice>
);

/** Someone opened the address of a host, who probably shared it by mistake. */
export function HostOnly({ pin }: { pin: string }) {
  const [room, setRoom] = useState<"checking" | "open" | "gone">("checking");
  // Nobody can join a room that has closed, so do not offer it.
  useEffect(() => {
    let left = false;
    const show = (found: "open" | "gone") => {
      if (!left) setRoom(found);
    };
    findRoom(pin).then(
      () => show("open"),
      (error: unknown) =>
        show(errorCodeOf(error) === "ROOM_NOT_FOUND" ? "gone" : "open")
    );
    return () => void (left = true);
  }, [pin]);

  if (room === "checking") return <Connecting />;
  if (room === "gone") return <NoOpenRoom />;
  return (
    <Notice
      picture={
        <Television>
          <p>{text.join.place}</p>
          <NameCard nickname={pin} />
        </Television>
      }
      title={text.wrongPlace.host}
      hint={text.wrongPlace.hostHint}
    >
      <Button onClick={() => navigate(`/r/${pin}`)}>
        {text.wrongPlace.join}
      </Button>
      <BackHome />
    </Notice>
  );
}
