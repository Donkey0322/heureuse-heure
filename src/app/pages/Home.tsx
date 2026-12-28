import { useCallback, useRef, useState } from "react";

import type { Game } from "@/constants/catalog.ts";
import type { ErrorCode } from "@/types/protocol.ts";
import type { FormEvent } from "react";

import { catalog } from "@/constants/catalog.ts";

import { ErrorNotice } from "@/app/components/ui.tsx";
import { errorCodeOf, findRoom } from "@/app/lib/api.ts";
import { behindCurtainIfAsleep, LeftError } from "@/app/lib/curtain.ts";
import { enterRoom, navigate } from "@/app/lib/router.ts";
import {
  readGuest,
  readLatestGuest,
  readLatestHost,
} from "@/app/lib/session.ts";
import { text } from "@/app/text.ts";

import { Lobby, ScreenSize } from "./Home.styles.ts";

const stars = [
  [13, 28, 2],
  [83, 25, 1.6],
  [25, 11, 1.25],
  [75, 8, 2.3],
  [6, 74, 1.45],
  [92, 63, 2.2],
  [76, 92, 1.45],
  [17, 88, 1.7],
] as const;

function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      {stars.map(([left, top, size], i) => (
        <span
          className="twinkle"
          key={left}
          style={{
            left: left + "%",
            top: top + "%",
            width: size + "rem",
            animationDelay: -i * 0.76 + "s",
          }}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 1Q14 10 22 12Q14 14 12 23Q10 14 2 12Q10 10 12 1Z" />
          </svg>
        </span>
      ))}
    </div>
  );
}

const Arrow = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="M4 12h16M13 5l7 7-7 7" />
  </svg>
);

function GameCard({ game }: { game: Game }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => navigate(`/new/${game.id}`);
  const fish = game.id === "fishbowl";
  return (
    <div>
      <article
        className={`card ${fish ? "fish" : "quiz"} ${game.available ? "playable" : ""}`}
      >
        <div className="art" aria-hidden="true">
          {fish &&
            [6, 87, 17, 71, 10, 92, 80].map((left, i) => {
              const size = 8 + (i % 3) * 6;
              return (
                <i
                  key={left}
                  className="bubble"
                  style={{
                    width: size,
                    height: size,
                    left: left + "%",
                    animationDelay: -i * 1.36 + "s",
                  }}
                />
              );
            })}
        </div>
        <div className="caption">
          <div>
            <h2>
              <button
                aria-haspopup="dialog"
                onClick={() => dialog.current?.showModal()}
              >
                {game.title}
              </button>
            </h2>
            <div className="meta">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <circle cx="8" cy="7" r="4" />
                <circle cx="17.5" cy="8" r="3" />
                <path d="M1 20v-3a7 6 0 0 1 14 0v3zm16 0v-3a8 8 0 0 0-1-4q7-1 7 6v1z" />
              </svg>
              {game.players}
            </div>
          </div>
          {game.available ? (
            <button className="action" onClick={open}>
              {text.home.open}
              <Arrow />
            </button>
          ) : (
            <span className="tag">{text.home.comingSoon}</span>
          )}
        </div>
      </article>
      <dialog
        ref={dialog}
        aria-label={game.title}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            event.currentTarget.close();
        }}
      >
        <button
          className="close"
          aria-label={text.home.close}
          onClick={() => dialog.current?.close()}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </button>
        {fish && <div className="scene" aria-hidden="true" />}
        <h2>{game.title}</h2>
        <p>{game.description}</p>
        {game.available && (
          <button className="action" onClick={open}>
            {text.home.setup}
            <Arrow />
          </button>
        )}
      </dialog>
    </div>
  );
}

// Keep one native input for paste, selection and the numeric keyboard.
function RoomCode({
  pin,
  busy,
  invalid,
  onChange,
}: {
  pin: string;
  busy: boolean;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  const [[start, end], setSelection] = useState<[number, number]>([0, 0]);
  return (
    <>
      <label htmlFor="pin">{text.home.roomCode}</label>
      <div className="code">
        {Array.from({ length: 6 }, (_, i) => (
          <i
            aria-hidden="true"
            key={i}
            className={
              i >= start && i < end
                ? "selected"
                : i === Math.min(start, 5)
                  ? "next"
                  : undefined
            }
          >
            {pin[i]}
          </i>
        ))}
        <input
          id="pin"
          required
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{6}"
          maxLength={6}
          title={text.home.roomCodeHint}
          placeholder={text.home.roomCodeHint}
          readOnly={busy}
          aria-invalid={invalid}
          value={pin}
          onSelect={({ currentTarget }) =>
            setSelection([
              currentTarget.selectionStart ?? 0,
              currentTarget.selectionEnd ?? 0,
            ])
          }
          onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        />
      </div>
    </>
  );
}

// Shorten the intro on return visits until the page reloads.
let visited = false;

function intro(root: HTMLElement, fast: boolean) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const animations: Animation[] = [];
  function show(
    target: Element | null,
    delay: number,
    duration: number,
    from: string,
    peak: string
  ) {
    if (!target) return;
    animations.push(
      target.animate(
        [
          { opacity: 0, transform: from },
          { opacity: 1, transform: peak, offset: 0.72 },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: fast ? 360 : duration,
          delay: fast ? 0 : delay,
          easing: "cubic-bezier(.22,.72,.38,1)",
          fill: "backwards",
        }
      )
    );
  }
  show(root.querySelector(".sky"), 0, 580, "scale(1.65)", "scale(.98)");
  show(
    root.querySelector(".logo"),
    65,
    610,
    "translateY(-80%) scale(.58) rotate(-10deg)",
    "translateY(4%) scale(1.05) rotate(2deg)"
  );
  show(
    root.querySelector(".dog"),
    310,
    530,
    "translate(55%,20%) rotate(24deg) scale(.4)",
    "translateX(-4%) rotate(-4deg)"
  );
  show(
    root.querySelector(".bunny"),
    385,
    520,
    "translate(-55%,20%) rotate(-24deg) scale(.4)",
    "translateX(4%) rotate(4deg)"
  );
  show(
    root.querySelector("form"),
    465,
    460,
    "translateY(8px) scale(.84,.54)",
    "scale(1.025,1.05)"
  );
  root.querySelectorAll(".games>div").forEach((card, i) => {
    const tilt = i % 2 ? 1 : -1;
    show(
      card,
      605 + Math.min(i, 3) * 110,
      525,
      `translateY(4rem) rotate(${tilt * 5}deg) scale(.89)`,
      `translateY(-5px) rotate(${tilt * -0.65}deg)`
    );
  });
  return animations;
}

/** The way back for someone who left a room that is still open. */
function ReturnToRoom() {
  const [hosted] = useState(readLatestHost);
  const [joined] = useState(readLatestGuest);
  const pin = hosted ?? joined;
  if (!pin) return null;
  return (
    <button
      className="action return"
      onClick={() => enterRoom(`/${hosted ? "host" : "r"}/${pin}`)}
    >
      {text.home.returnTo(pin)}
    </button>
  );
}

export function Home() {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);

  const join = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Someone who is in already may return, even to a full room.
      if (readGuest(pin)?.joined) return enterRoom(`/r/${pin}`);
      await behindCurtainIfAsleep(() => findRoom(pin));
      navigate(`/r/${pin}`);
    } catch (caught) {
      if (!(caught instanceof LeftError)) setError(errorCodeOf(caught));
      setBusy(false);
    }
  };

  const animations = useRef<Animation[]>([]);
  const mount = useCallback((element: HTMLElement | null) => {
    if (element) {
      animations.current = intro(element, visited);
      visited = true;
    }
  }, []);
  function finishIntro() {
    for (const animation of animations.current) animation.cancel();
    animations.current = [];
  }

  return (
    <Lobby
      ref={mount}
      onPointerDownCapture={(event) => {
        // Keep the click on the same button as the cards settle into place.
        if (
          event.target instanceof Element &&
          animations.current.some((a) => a.playState === "running")
        ) {
          event.target.closest("button")?.setPointerCapture(event.pointerId);
        }
      }}
      onFocusCapture={finishIntro}
    >
      <ScreenSize />
      <Sky />
      <h1 className="logo">
        <img src="/wordmark.webp" alt={text.brand} />
      </h1>
      <div className="bar">
        <span className="dog pal" aria-hidden="true" />
        <span className="bunny pal" aria-hidden="true" />
        <form onSubmit={(event) => void join(event)}>
          <RoomCode
            pin={pin}
            busy={busy}
            invalid={error === "ROOM_NOT_FOUND"}
            onChange={(value) => {
              setPin(value);
              setError(null);
            }}
          />
          <button className="action" type="submit" disabled={busy}>
            {busy ? text.home.checking : text.home.join}
            <Arrow />
          </button>
        </form>
      </div>
      {error && (
        <div className="error">
          <ErrorNotice>{text.error(error)}</ErrorNotice>
        </div>
      )}
      <ReturnToRoom />
      <div className="games">
        {catalog.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </Lobby>
  );
}
