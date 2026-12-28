import { useEffect } from "react";
import { Curtain, Problem } from "./components/Scenes.tsx";
import { usePath } from "./lib/router.ts";
import { GuestRoom } from "./pages/GuestRoom.tsx";
import { Home } from "./pages/Home.tsx";
import { HostRoom, LatestHostRoom } from "./pages/HostRoom.tsx";
import { NewRoom } from "./pages/NewRoom.tsx";

export default function App() {
  const path = usePath();
  useEffect(() => {
    // The first curtain would close before its pictures could load.
    for (const picture of ["/scenes.webp", "/sweep.svg"]) new Image().src = picture;
  }, []);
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
  if (page === "host" && argument) return <HostRoom key={argument} pin={argument} />;
  if (page === "r" && argument) return <GuestRoom key={argument} pin={argument} />;

  return <Problem />;
}
