import { leaveCurtain } from "@/app/lib/curtain.ts";
import { navigate } from "@/app/lib/router.ts";
import { useLate } from "@/app/lib/useLate.ts";
import { text } from "@/app/text.ts";

import { Button } from "./ui.tsx";

/** After this, someone may prefer to leave. */
const STUCK_MS = 10_000;

/** The way out when a room does not connect. */
export function LateHomeButton() {
  if (!useLate(STUCK_MS)) return null;
  return (
    <Button
      onClick={() => {
        leaveCurtain();
        navigate("/");
      }}
    >
      {text.backHome}
    </Button>
  );
}
