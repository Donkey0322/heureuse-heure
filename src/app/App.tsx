import { useEffect, useState } from "react";
import { Problem, Transition } from "./components/Scenes.tsx";
import { usePath } from "./lib/router.ts";
import { GuestRoom } from "./pages/GuestRoom.tsx";
import { Home } from "./pages/Home.tsx";
import { HostRoom, LatestHostRoom } from "./pages/HostRoom.tsx";
import { NewRoom } from "./pages/NewRoom.tsx";

export default function App() {
  const path = usePath();
  const [shown, setShown] = useState(path);
  /** Page changes so far. The first page opens without a transition. */
  const [moves, setMoves] = useState(0);
  if (path !== shown) {
    setShown(path);
    setMoves(moves + 1);
  }
  useEffect(() => {
    // The first transition is over before a picture could load.
    new Image().src = "/scenes.webp";
  }, []);
  return (
    <>
      <Route path={path} />
      {moves > 0 && (path === "/" || path.startsWith("/new/")) && <Transition key={moves} />}
    </>
  );
}

function Route({ path }: { path: string }) {
  if (path === "/") return <Home />;
  if (path === "/host") return <LatestHostRoom />;

  const [, page, argument] = /^\/(new|r|host)\/([^/]+)\/?$/.exec(path) ?? [];
  if (page === "new" && argument) return <NewRoom gameId={argument} />;
  if (page === "host" && argument) return <HostRoom key={argument} pin={argument} />;
  if (page === "r" && argument) return <GuestRoom key={argument} pin={argument} />;

  return <Problem />;
}
