import { useEffect } from "react";

import { Curtain } from "./components/Scenes.tsx";
import { PageNotFound } from "./components/WrongPlace.tsx";
import { usePath } from "./lib/router.ts";
import { wakeServer } from "./lib/server.ts";
import { GuestRoom } from "./pages/GuestRoom.tsx";
import { Home } from "./pages/Home.tsx";
import { HostRoom, LatestHostRoom } from "./pages/HostRoom.tsx";
import { NewRoom } from "./pages/NewRoom.tsx";

export default function App() {
  const path = usePath();
  useEffect(() => {
    // The first curtain would close before its pictures could load.
    for (const picture of [
      "/scenes.webp",
      "/sweep.svg",
      "/tidying-up.webp",
      "/swimming-fish.webp",
      "/rule-icons.webp",
      "/team-icons.webp",
    ]) {
      new Image().src = picture;
    }
  }, []);
  // Whatever the page needs next, the server has a head start.
  useEffect(() => void wakeServer(), [path]);
  return (
    <>
      <Route path={path} />
      <Curtain />
    </>
  );
}

function Route({ path }: { path: string }) {
  if (path === "/") return <Home />;
  if (path === "/host") return <LatestHostRoom />;

  const [, page, argument] = /^\/(new|r|host)\/([^/]+)\/?$/.exec(path) ?? [];
  if (page === "new" && argument) return <NewRoom gameId={argument} />;
  if (page === "host" && argument)
    return <HostRoom key={argument} pin={argument} />;
  if (page === "r" && argument)
    return <GuestRoom key={argument} pin={argument} />;

  return <PageNotFound />;
}
