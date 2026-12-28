import { useEffect, useState } from "react";

/** Becomes true when the component has been on screen this long. */
export function useLate(ms: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return late;
}
