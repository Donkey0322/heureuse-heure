import type { Part } from "../modules/games/fishbowl/limits.ts";
import type { ErrorCode, ErrorDetails } from "../types/protocol.ts";

/**
 * Every text that the web client shows, apart from the game catalog. Another
 * language can replace this object, provided it has the same shape.
 */

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

const partNames: Record<Part, string> = { place: "Place", action: "Action" };

type Message = string | ((details: ErrorDetails) => string);

const errors: Partial<Record<ErrorCode, Message>> = {
  ALREADY_CREDITED: "That part already counts.",
  DUPLICATE_PROMPT: ({ part }) =>
    `Someone already used this ${part === "action" ? "action" : "place"}. Try another one.`,
  FORBIDDEN: "You are not allowed to do that.",
  GAME_UNAVAILABLE: "This game does not exist or is not ready yet.",
  INSUFFICIENT_PROMPTS: ({ needed, available }) =>
    `Not enough prompts: ${needed} needed, ${available} usable so far.`,
  INVALID_COMMAND: "Something in that is not valid. Check it and try again.",
  INVALID_SETTINGS: ({ minimumMaxPairs }) =>
    minimumMaxPairs
      ? `Someone already sent ${count(Number(minimumMaxPairs), "prompt")}, so the maximum cannot be lower than that.`
      : "A setting is out of range. Change it and try again.",
  INVALID_TEAMS: ({ minimumTeamSize }) =>
    `Check the teams. Each one needs at least ${minimumTeamSize ?? 2} players.`,
  NOT_READY: "The clue giver is not ready yet.",
  PASS_UNAVAILABLE: "You cannot pass now.",
  QUOTA_EXCEEDED: ({ maxPairs }) =>
    `You can send at most ${count(Number(maxPairs), "prompt")}.`,
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
  ROOM_EXPIRED: "This room has closed.",
  ROOM_FULL: "This room is full.",
  ROOM_NOT_FOUND: "There is no such room. Check the room code.",
  STALE_MATCH: "The game has changed. This screen will update by itself.",
  STALE_REVISION:
    "This prompt was changed somewhere else. Check it and try again.",
  STALE_SCENE: "The scene just changed. Check the new one and try again.",
  STALE_VERSION: "Something just changed. Check the screen and try again.",
  TURN_CLOSED: "This turn is already over.",
  UNAUTHENTICATED: "This device is not in the room. Please join again.",
  UNAVAILABLE: "Could not reach the server. Try again in a moment.",
  WRONG_PHASE: "The game has moved on, so this can no longer be done.",
};

export const text = {
  brand: "Heureuse Heure",
  confirming: "Saving…",
  connecting: "Connecting…",
  backHome: "Back to home",
  pageNotFound: "This page does not exist.",
  reconnecting: "Connection lost. Reconnecting…",

  error(code: ErrorCode, details: ErrorDetails = {}) {
    const message = errors[code] ?? "Something went wrong. Please try again.";
    return typeof message === "string" ? message : message(details);
  },

  home: {
    intro: "Pick a game and open a room. Everyone joins by phone.",
    roomCode: "Room code",
    roomCodeHint: "6 digits",
    join: "Join room",
    comingSoon: "Coming soon",
    players: "Players",
    equipment: "You need",
    open: "Open a room",
  },

  newRoom: {
    existing: "You already have a room open. If you open another, you can no longer manage the first.",
    returnToRoom: "Return to my room",
    opening: "Opening…",
    open: "Open room",
  },

  join: {
    title: "Join the room",
    room: (pin: string) => `Room code ${pin}`,
    nickname: "Your nickname",
    join: "Join",
    joining: "Joining…",
    enterAgain: "Enter the code again",
    joinAgain: "Join again",
  },

  host: {
    noRoom: "This device has no open room.",
    scan: "Scan to join",
    qrCode: (pin: string) => `QR code to join room ${pin}`,
    orEnter: "or enter this room code on the home page",
    localhostWarning:
      "You opened this page as localhost, so phones cannot follow the code. Use this computer's network address instead.",
  },

  projector: {
    title: "Projector",
    explain: "A view for everyone in the room. It never shows hidden answers.",
    create: "Create a projector link",
    open: "Open the projector view",
    elsewhere: "To use another computer, open this link there:",
    noLink: "Open this page with the projector link from the host.",
  },

  settings: {
    title: "Game settings",
    fields: {
      maxPairs: "Prompts per person, at most",
      turnsPerTeam: "Turns per team",
      turnSeconds: "Seconds per turn",
    },
    maxPairsHint: "A prompt is one place and one action. People may send fewer.",
    estimate: (turns: number, minutes: number) =>
      `${count(turns, "turn")} in total, about ${count(minutes, "minute")} on the clock.`,
    save: "Save settings",
    saved: "Saved.",
    unsaved: "You changed the settings but have not saved them. Save them first.",
  },

  teamNames: ["Team A", "Team B"],
  partNames,

  lobby: {
    title: "Waiting for players",
    joined: (n: number) => `${n} joined`,
    nobody: (minimum: number) =>
      `Nobody has joined yet. You need at least ${minimum} players.`,
    howToSwitch: "Tap a name to switch teams.",
    teamTooSmall: (minimum: number) =>
      `Each team needs at least ${minimum} players.`,
    clueGivers: (givers: number, players: number) =>
      `With these settings, ${givers} of ${players} players will give clues.`,
    moreTurns: "Add turns to include more of them.",
    notEnough: (needed: number, possible: number) =>
      `There will not be enough prompts: ${needed} needed, but at most ${possible} possible. Allow more prompts per person or play fewer turns.`,
    start: "Lock teams and collect prompts",
    startHint:
      "Teams cannot change after this. Anyone who joins later watches this game.",
    guestWaiting: "you are in. Waiting for the host to start.",
    rules: "This game",
    maxPairs: (n: number) => `Up to ${count(n, "prompt")} per person`,
    turns: (n: number) => `${count(n, "turn")} per team`,
    seconds: (n: number) => `${n} seconds per turn`,
  },

  collecting: {
    title: "Collecting prompts",
    usable: (available: number, needed: number) =>
      `Usable prompts: ${available} of ${needed}`,
    explain: "One for every turn, plus a spare for each team.",
    sent: (n: number) => (n === 0 ? "nothing yet" : `${n} sent`),
    enough: "There are enough prompts to play.",
    missing: (n: number) =>
      `${n} ${n === 1 ? "person has" : "people have"} not sent any. You can wait for them.`,
    notEnough: "Not enough prompts yet.",
    askForMore: "Ask everyone to send more.",
    raiseMaximum:
      "Even if everyone sends the maximum, it will not be enough. Allow more prompts per person or play fewer turns.",
    fewerTurns:
      "Even if everyone sends the maximum, it will not be enough. Play fewer turns.",
    affordable: (turns: number) =>
      `There is enough for ${count(turns, "turn")} per team.`,
    whyUnusable:
      "A scene mixes two people's prompts, so some cannot be used until more people send theirs.",
    lock: "Lock prompts",
    lockHint: "Prompts and settings cannot change after this.",
    yourTeam: (team: string) => `You are in ${team}`,
    teammates: (names: string) => `With ${names}`,
    howTo:
      "Each prompt is one place and one action. The game mixes them with other people's to make scenes to act out.",
    progress: (own: number, maximum: number) =>
      `You sent ${own} of at most ${maximum}.`,
    private: "Nobody else can see what you write, not even the host.",
    optional: "Send more if you like. You do not have to fill them all.",
    others: (sent: number, total: number) =>
      `${sent} of ${total} players have sent something.`,
    prompt: (n: number) => `Prompt ${n}`,
    examples: { place: "e.g. Movie theater", action: "e.g. Brushing teeth" },
    tooLong: (maximum: number, length: number) =>
      `Too long: at most ${maximum} characters, this has ${length}.`,
    send: "Send",
    sending: "Sending…",
    update: "Update",
    stored: "Sent. You can change it until the host locks the prompts.",
    edited: "Your change has not been sent yet.",
  },

  play: {
    ready: "Ready to play",
    readyHint: (turns: number) =>
      `${count(turns, "turn")}. Prompts are locked and mixed.`,
    begin: "Go to the first turn",
    guestReady: "Prompts are ready. Waiting for the host.",
    watching: "You are watching this game. You can play in the next one.",
    turn: (n: number, total: number) => `Turn ${n} of ${total}`,
    performer: (name: string, team: string) => `${name} (${team}) gives the clues`,
    score: "Score",
    you: "you",
    points: (n: number) => count(n, "point"),

    waitingForPerformer: (name: string) => `Waiting for ${name} to tap “I’m ready”.`,
    performerReady: (name: string) => `${name} is ready.`,
    keepPrivate:
      "Once the clock starts, this screen shows the answer. Do not let players see it.",
    start: "Start the clock",
    replace: "Someone else gives the clues",
    yourTurn: "Your turn to give clues",
    howToGive:
      "You will see a place and an action. Describe them or act them out, but never say the words themselves.",
    imReady: "I’m ready",
    waitForHost: "You are ready. The scene appears when the host starts the clock.",
    nextUp: (name: string, team: string) => `Next: ${name} (${team})`,

    secondsLeft: "Seconds left",
    bonus: "Guess both parts by halfway for a bonus point",
    timeUp: "Time is up",
    scene: "Scene",
    hidden: "?",
    guessed: "Guessed",
    notGuessed: "Not guessed",
    credit: (part: Part) => `${partNames[part]} guessed`,
    passed: "The clue giver passed. This is a new scene.",
    end: "End this turn",
    guess: "Your team is guessing. Shout your answers!",
    listen: (team: string) => `${team} is guessing. Keep the answer to yourself!`,
    doNotSay: "Do not say these words.",
    pass: "Pass and get another scene",
    passHint: "Once per game for your team, and only before anything is guessed.",
  },

  result: {
    earned: (team: string, points: number) => `${team}: ${count(points, "point")}`,
    reasons: {
      complete: "Both parts were guessed.",
      deadline: "Time ran out.",
      host: "The host ended the turn.",
    },
    bonus: "Includes a bonus point for speed.",
    corrected: (part: Part, credited: boolean, reason: string) =>
      `Corrected: ${partNames[part]} ${credited ? "counts" : "does not count"}. ${reason}`,
    correct: "Something wrong?",
    count: (part: Part) => `Count ${partNames[part]}`,
    remove: (part: Part) => `Do not count ${partNames[part]}`,
    reason: "Reason, shown to everyone",
    save: "Save correction",
    cancel: "Cancel",
    lastChance: "You cannot correct this turn after moving on.",
    next: "Next turn",
    finish: "Show the final result",
    wins: (team: string) => `${team} wins!`,
    tie: "It’s a tie!",
    recap: "All turns",
    again: "Play again",
    againHint: "Same room and teams. Everyone writes new prompts.",
    starting: "Starting…",
    guestWaiting: "The host can start another game in this room.",
  },
};
