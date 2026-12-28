import type { ErrorCode, ErrorDetails } from "@/types/protocol.ts";

/**
 * Every text that the web client shows, apart from the game catalog. Another
 * language can replace this object, provided it has the same shape.
 */

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

type Message = string | ((details: ErrorDetails) => string);

const errors: Partial<Record<ErrorCode, Message>> = {
  DUPLICATE_PROMPT: "Someone already wrote this name. Try another one.",
  FORBIDDEN: "You are not allowed to do that.",
  GAME_UNAVAILABLE: "This game does not exist or is not ready yet.",
  INSUFFICIENT_PROMPTS: ({ needed, available }) =>
    `Not enough names: ${needed} needed, ${available} so far.`,
  INVALID_COMMAND: "Something in that is not valid. Check it and try again.",
  INVALID_SETTINGS: ({ minimumMaxPrompts }) =>
    minimumMaxPrompts
      ? `Someone already sent ${count(Number(minimumMaxPrompts), "name")}, so the maximum cannot be lower than that.`
      : "A setting is out of range. Change it and try again.",
  INVALID_TEAMS: ({ minimumTeamSize }) =>
    `Check the teams. Each one needs at least ${minimumTeamSize ?? 2} players.`,
  QUOTA_EXCEEDED: ({ maxPrompts }) =>
    `You can send at most ${count(Number(maxPrompts), "name")}.`,
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
  ROOM_EXPIRED: "This room has closed.",
  ROOM_FULL: "This room is full.",
  ROOM_NOT_FOUND: "There is no such room. Check the room code.",
  SKIP_UNAVAILABLE: "You cannot skip now. Guess the skipped name first.",
  STALE_MATCH: "The game has changed. This screen will update by itself.",
  STALE_PROMPT: "The name just changed. Check the new one.",
  STALE_REVISION:
    "This name was changed somewhere else. Check it and try again.",
  STALE_VERSION: "Something just changed. Check the screen and try again.",
  TURN_CLOSED: "Time ran out before this arrived.",
  UNAUTHENTICATED: "This device is not in the room. Please join again.",
  UNAVAILABLE: "Could not reach the server. Try again in a moment.",
  WRONG_PHASE: "The game has moved on, so this can no longer be done.",
};

export const text = {
  brand: "Heureuse Heure",
  confirming: "Saving…",
  connecting: "Connecting…",
  waking: {
    title: "Tidying up…",
    hint: "Getting the game room ready.",
    soon: "This can take about a minute.",
    late: "Almost there…",
  },
  backHome: "Back to home",

  menu: {
    close: "Close the room",
    confirm: "Close the room?",
    confirmHint: "The game ends for everyone, and nobody can return.",
    confirmed: "Yes, close it",
    closing: "Closing…",
    cancel: "Keep it open",
  },

  wrongPlace: {
    page: "Page not found",
    pageHint: "The link may be old or have a typo",
    game: "This game is not ready yet",
    gameHint: "Pick another one for now",
    games: "See the games",
    noRoom: "No room is open",
    noRoomHint: "Open one to start a game",
    host: "This page is for the host",
    hostHint: "Only the browser that opened the room can use it",
    join: "Join as a player",
  },
  offline: "Connection lost. Reconnecting…",
  disconnected: "Connection lost",
  reconnecting: "Reconnecting by itself…",
  checkNetwork: "Taking long? Check the Wi-Fi on this device.",

  ended: {
    bye: "See you soon!",
    closed: "The room is closed",
    thanks: "Thanks for playing!",
    notInRoom: "You are not in this room",
    joinAgain: "Join again to keep playing",
    newRoom: "Open a new room",
  },

  error(code: ErrorCode, details: ErrorDetails = {}) {
    const message = errors[code] ?? "Something went wrong. Please try again.";
    return typeof message === "string" ? message : message(details);
  },

  home: {
    roomCode: "Room code",
    roomCodeHint: "6 digits",
    returnTo: (pin: string) => `Return to room ${pin}`,
    join: "Join room",
    checking: "Checking…",
    comingSoon: "Coming soon",
    close: "Close",
    open: "Open a room",
  },

  /** About a game, before anyone opens a room for it. */
  preview: {
    write: "Write famous names",
    writeHint: "Keep them secret!",
    playHint: "Two teams take turns",
    needs: "4+ players · A phone each · A computer or TV for scores",
    zoom: "The photo zooms out step by step. Guess early to score more!",
  },

  newRoom: {
    description:
      "Write down famous names in secret. Guess the same names in three rounds!",
    equipment: "One phone each · A computer or TV for scores",
    nameStep: "1 name",
    timeStep: "5 seconds",
    decrease: (unit: string) => `Remove ${unit}`,
    increase: (unit: string) => `Add ${unit}`,
    existing: (pin: string) => `Last room · ${pin}`,
    returnToRoom: "Return",
    opening: "Opening…",
    open: "Open room",
  },

  join: {
    title: "What is your name?",
    purpose: "It pops up on the big screen",
    place: "Room",
    nobody: "You?",
    room: (pin: string) => `Room code ${pin}`,
    nickname: "Your nickname",
    join: "Join",
    joining: "Joining…",
    retry: "Try again",
    notFound: "Room not found",
    hint: "Check the code with your host",
    joinAgain: "Join again",
    safe: "Your place is safe.",
  },

  host: {
    safe: "Your game is safe.",
    scan: "Scan to join",
    qrCode: (pin: string) => `QR code to join room ${pin}`,
    orGoTo: "or go to",
    localhostWarning:
      "You opened this page as localhost, so phones cannot follow the code. Use this computer's network address instead.",
  },

  settings: {
    title: "Game settings",
    fields: {
      maxPrompts: "Names per person",
      turnSeconds: "Seconds per turn",
    },
    save: "Save settings",
    inBowl: (players: number, names: number) =>
      `${count(players, "player")}, up to ${count(names, "name")} in the bowl`,
    saved: "Saved.",
    unsaved: "The new settings are not saved yet",
  },

  teamNames: ["Team A", "Team B"],
  rounds: [
    {
      name: "Describe it",
      rule: "Say anything, except the name itself.",
      tips: ["Say anything", "Not the name"],
    },
    {
      name: "One word",
      rule: "Say one word only. Same names as before.",
      tips: ["One word only", "Same names"],
    },
    {
      name: "Act it out",
      rule: "No words, no sounds. Same names as before.",
      tips: ["No words", "No sounds"],
    },
  ],

  lobby: {
    title: "Join the game!",
    ready: "Ready to play!",
    joined: (n: number) => `${n} joined`,
    wanted: (n: number) => `${n} more to start`,
    howToSwitch: "Tap a name to switch teams",
    teamTooSmall: (minimum: number) =>
      `Each team needs at least ${minimum} players`,
    start: "Start",
    startWith: (n: number) => `Start with ${n} players`,
    everyoneIn: "Is everyone in?",
    wait: "Wait for more",
    lock: "Lock teams",
    startHint:
      "Teams cannot change after this. Anyone who joins later watches.",
    /** Below their number. */
    haveJoined: "joined",
    youAreIn: "You are in!",
    findName: "Find your name on the big screen",
    waiting: "Waiting for the host to start",
    rules: "How it works",
    write: (n: number) => `Write up to ${count(n, "name")}`,
    writeHint: "Famous people. Keep them secret!",
    play: "Give clues, or guess",
    playHint: (seconds: number) => `Teams take turns, ${seconds} seconds each`,
    rounds: (n: number) => `${n} rounds, same names`,
    startsSoon: "The game starts soon",
  },

  collecting: {
    title: "Write your names",
    onPhone: (maximum: number) => `On your phone · up to ${maximum} each`,
    inBowl: (n: number) => `${n === 1 ? "name" : "names"} in the bowl`,
    nothing: "nothing yet",
    sent: (n: number, maximum: number) => `${n} of ${maximum} sent`,
    wanted: (n: number) => `${count(n, "more name")} to start`,
    missing: (names: string[]) =>
      names.length === 1
        ? `${names[0]} has not sent any yet`
        : `${names.length} people have not sent any yet`,
    start: "Start",
    startWith: (n: number) => `Start with ${count(n, "name")}`,
    everyoneDone: "Is everyone done?",
    nothingFrom: "Nothing in the bowl yet from",
    lockHint: "Names and settings cannot change after this.",
    teammates: (names: string) => `with ${names}`,
    writeOne: "Write a name",
    howTo: "Famous people, characters, or someone in this room",
    another: "Another one?",
    orWait: "Or wait for the host to start",
    allDone: "All done!",
    wait: "Wait for the host to start",
    own: "Your names",
    onlyYou: "Only you see these",
    written: (done: number, total: number) =>
      `${done} of ${total} players have written names`,
    prompt: (n: number) => `Name ${n}`,
    /** Below the number of the name. */
    ofMaximum: (maximum: number) => `of ${maximum}`,
    example: "e.g. Yoda",
    tooLong: (maximum: number, length: number) =>
      `Too long: at most ${maximum} characters, this has ${length}.`,
    drop: "Drop it in the bowl",
    changeName: "Change name",
    change: "Change it",
    sending: "Sending…",
  },

  play: {
    round: (n: number, total: number) => `Round ${n} of ${total}`,
    secondsLeft: "Seconds left",
    timeUp: "Time is up!",
    score: "Score",
    you: "you",
    givesClues: "gives the clues",
    yourTeam: "your team",
    takeTurns: "Your team takes turns giving clues",
    shoutNow: "Shout your guesses!",
    quiet: "Shh…",
    otherTeamGuesses: (team: string) =>
      `${team} is guessing. Do not help them!`,
    youAreNext: "You give clues next!",
    getReady: "Get ready to guess!",
    waitingForClues: (name: string) =>
      `${name} gives the clues. Waiting for the clock…`,
    youWatch: "You are watching",
    nextGame: "You can play in the next game",
    nextTeam: (team: string) => `${team} is next`,
    waitingForStart: (name: string) =>
      `${name} starts the clock on their phone.`,
    youGuess: (team: string) => `${team}, you guess!`,
    shout: (team: string) => `${team}, shout your guesses!`,
    namesLeft: (n: number) => `${n === 1 ? "name" : "names"} left`,
    startOnPhone: "Start the clock on your phone",
    forHost: "For the host",
    replace: (name: string) => `${name} is away?`,
    replaceTitle: "Who gives the clues?",
    replaceHint: (name: string) => `Instead of ${name}, just for this turn`,

    yourTurn: "Your turn to give clues",
    yourTurnNow: (name: string) => `Your turn, ${name}!`,
    howToStart: "Hide your screen from the others. The clock starts at once.",
    start: "Start the clock",
    guessed: "Guessed",
    skip: "Skip for now",
    goBack: (name: string) => `Go back to “${name}”`,
    secret: "Name to describe",
    soFar: "guessed",
  },

  result: {
    earned: (team: string, points: number) =>
      `${team}: ${count(points, "point")}`,
    deadline: "Time ran out.",
    empty: "The bowl is empty!",
    roundOver: (n: number) => `Round ${n} is over`,
    backInBowl: (n: number) =>
      n === 1
        ? "The name goes back into the bowl"
        : `All ${n} names go back into the bowl`,
    fix: "Fix the score",
    fixTitle: "Which names count?",
    fixDone: "Done",
    fixHint: "Tap a name that should not count",
    fixedHint: "Crossed out names go back into the bowl",
    fixFinalHint: "Tap a name that should not count. The game then goes on.",
    /** Below their number. */
    points: (n: number) => (n === 1 ? "point" : "points"),
    askHost: "Tapped by mistake? Ask the host to fix the score.",
    counts: (name: string) => `${name} counts`,
    wins: (team: string) => `${team} wins!`,
    tie: "It’s a tie!",
    names: "The names in the bowl",
    seeNames: (n: number) => `See all ${n} names`,
    roundLabel: (round: number) => `R${round}`,
    previousPage: "Previous names",
    nextPage: "Next names",
    range: (first: number, last: number, total: number) =>
      `${first}–${last} of ${total}`,
    again: "Play again",
    starting: "Starting…",
    guestWaiting: "The host can start another game",
    final: "Final score",
    youWin: "You win!",
    goodGame: "Good game!",
    wellPlayed: (team: string) => `Well played, ${team}`,
    winsBy: (team: string, points: number) =>
      `${team} wins by ${count(points, "point")}`,
    everybodyWins: "Everybody wins",
    ownNames: "You wrote these",
  },
};
