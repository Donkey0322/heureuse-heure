import { Button, ErrorNotice, Page } from "./components/ui.tsx";
import { navigate, usePath } from "./lib/router.ts";
import { DisplayRoom } from "./pages/DisplayRoom.tsx";
import { GuestRoom } from "./pages/GuestRoom.tsx";
import { Home } from "./pages/Home.tsx";
import { HostRoom } from "./pages/HostRoom.tsx";
import { NewRoom } from "./pages/NewRoom.tsx";
import { text } from "./text.ts";

export default function App() {
  const path = usePath();
  if (path === "/") return <Home />;
  if (path === "/host") return <HostRoom />;
  if (path === "/display") return <DisplayRoom />;

  const [, page, argument] = /^\/(new|r)\/([^/]+)\/?$/.exec(path) ?? [];
  if (page === "new" && argument) return <NewRoom gameId={argument} />;
  if (page === "r" && argument) return <GuestRoom key={argument} pin={argument} />;

  return (
    <Page>
      <ErrorNotice>{text.pageNotFound}</ErrorNotice>
      <Button onClick={() => navigate("/")}>{text.backHome}</Button>
    </Page>
  );
}
