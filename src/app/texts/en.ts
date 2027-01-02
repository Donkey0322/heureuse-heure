import type { ErrorCode, ErrorDetails } from "@/types/protocol.ts";

/**
 * Every text that the web client shows, in English. The other languages have
 * the same shape.
 */

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** What went wrong, and what to do now. */
type Message = { title: string; hint: string };

const errors: Partial<
  Record<ErrorCode, Message | ((details: ErrorDetails) => Message)>
> = {
  DUPLICATE_PROMPT: {
    title: "Someone already wrote this",
    hint: "Try another name",
  },
  FORBIDDEN: {
    title: "You are not allowed to do that",
    hint: "Reload the page and check",
  },
  GAME_UNAVAILABLE: {
    title: "This game is not ready yet",
    hint: "Pick another one for now",
  },
  INSUFFICIENT_PROMPTS: ({ needed, available }) => ({
    title: "Not enough names yet",
    hint: `${needed} needed, ${available} so far`,
  }),
  INVALID_COMMAND: {
    title: "Something in that is not valid",
    hint: "Check it and try again",
  },
  INVALID_SETTINGS: ({ minimumMaxPrompts }) =>
    minimumMaxPrompts
      ? {
          title: `Someone already sent ${count(Number(minimumMaxPrompts), "name")}`,
          hint: `Choose ${minimumMaxPrompts} or more`,
        }
      : {
          title: "A setting is out of range",
          hint: "Change it and try again",
        },
  INVALID_TEAMS: ({ minimumTeamSize }) => ({
    title: "Check the teams",
    hint: `Each one needs at least ${minimumTeamSize ?? 2} players`,
  }),
  QUOTA_EXCEEDED: ({ maxPrompts }) => ({
    title: "You have sent enough names",
    hint: `Everyone can send up to ${maxPrompts}`,
  }),
  RATE_LIMITED: {
    title: "Too many attempts",
    hint: "Wait a minute and try again",
  },
  REMOVED: {
    title: "The host removed you",
    hint: "Was it a mistake? Ask the host",
  },
  ROOM_EXPIRED: {
    title: "This room has closed",
    hint: "Ask the host for a new code",
  },
  ROOM_FULL: {
    title: "This room is full",
    hint: "You can still watch the big screen",
  },
  ROOM_NOT_FOUND: {
    title: "There is no such room",
    hint: "Check the room code",
  },
  SKIP_UNAVAILABLE: {
    title: "You cannot skip now",
    hint: "Guess the skipped name first",
  },
  STALE_MATCH: {
    title: "The game has changed",
    hint: "This screen updates by itself",
  },
  STALE_PROMPT: {
    title: "The name just changed",
    hint: "Check the new one",
  },
  STALE_REVISION: {
    title: "This name was changed elsewhere",
    hint: "Check it and try again",
  },
  STALE_VERSION: {
    title: "Something just changed",
    hint: "Check the screen and try again",
  },
  TURN_CLOSED: {
    title: "Time ran out",
    hint: "This came too late to count",
  },
  UNAUTHENTICATED: {
    title: "This device is not in the room",
    hint: "Join again to play",
  },
  UNAVAILABLE: {
    title: "Could not reach the server",
    hint: "Try again in a moment",
  },
  WRONG_PHASE: {
    title: "The game has moved on",
    hint: "Too late for that now",
  },
};

export const en = {
  brand: "Heureuse Heure",
  wordmark: "/wordmark.webp",
  games: {
    fishbowl: { title: "Fishbowl", players: "4+ players · 2 teams" },
    "picture-quiz": { title: "Picture Quiz", players: "1 host + players" },
  },
  confirming: "Saving…",
  connecting: "Connecting…",
  waking: {
    title: "Tidying up…",
    soon: "This can take about a minute",
    late: "Almost there…",
    meanwhile: "While you wait",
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
    removed: "The host removed you",
    removedHint: "Was it a mistake? Ask the host",
    newRoom: "Open a new room",
  },

  error(code: ErrorCode, details: ErrorDetails = {}): Message {
    const message = errors[code] ?? {
      title: "Something went wrong",
      hint: "Please try again",
    };
    return typeof message === "function" ? message(details) : message;
  },

  home: {
    roomCode: "Room code",
    roomCodeHint: "6 digits",
    join: "Join room",
    checking: "Checking…",
    comingSoon: "Coming soon",
    close: "Close",
    open: "Open a room",
  },

  lastRoom: {
    title: "Last room",
    returnTo: (pin: string) => `Return to ${pin}`,
    returnToRoom: (pin: string) => `Return to room ${pin}`,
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
    localhost: "Phones cannot open localhost",
    localhostHint: "Open this page at your computer’s network address",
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
    saved: "Saved!",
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
    remove: "Remove a player",
    removeTitle: "Remove a player",
    removeHint: "Who should leave the room?",
    removeConfirm: (name: string) => `Remove ${name}?`,
    removeConfirmHint: "They can still join again with the room code.",
    removeConfirmed: "Yes, remove",
    removing: "Removing…",
    keep: "Keep them",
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
    tooLong: (maximum: number, length: number): Message => ({
      title: "This name is too long",
      hint: `At most ${maximum} characters, this has ${length}`,
    }),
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
    /** For a turn that goes on in the next round with the time it had left. */
    goOn: (name: string) => `Keep going, ${name}!`,
    goOnHint: (seconds: number) =>
      `You have ${count(seconds, "second")} left. The clock waits for you.`,
    goOnSoon: (name: string, seconds: number) =>
      `${name} goes on with ${count(seconds, "second")} left.`,
    teamGoesOn: (team: string) => `${team} goes on`,
    goOnPhone: (seconds: number) =>
      `${count(seconds, "second")} left. Go on with your phone`,
    howToStart: "Hide your screen from the others. The clock starts at once.",
    start: "Start the clock",
    guessed: "Guessed",
    skip: "Skip for now",
    goBack: (name: string) => `Go back to “${name}”`,
    /** Where the button to skip would be. */
    lastName: "Last one in the bowl!",
    secret: "Name to describe",
    soFar: "guessed",
  },

  result: {
    earned: (team: string, points: number) =>
      `${team}: ${count(points, "point")}`,
    deadline: "Time ran out.",
    empty: "The bowl is empty!",
    roundOver: (n: number) => `Round ${n} is over`,
    roundOverLoud: (n: number) => `Round ${n} is over!`,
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
    points: (n: number): string => (n === 1 ? "point" : "points"),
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
