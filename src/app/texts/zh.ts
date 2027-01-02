import type { en } from "./en.ts";
import type { ErrorCode, ErrorDetails } from "@/types/protocol.ts";

/**
 * Traditional Chinese, the way friends in Taiwan talk at a party. It says what
 * the English does, but it is not a translation of it. What goes into the bowl
 * is 題目 and never 名字, which would sound like the names of the players. A
 * game is 一局, because 開房間 also means to take a hotel room.
 */

type Message = { title: string; hint: string };

const errors: Partial<
  Record<ErrorCode, Message | ((details: ErrorDetails) => Message)>
> = {
  DUPLICATE_PROMPT: { title: "有人跟你想的一樣！", hint: "換一個寫吧" },
  FORBIDDEN: { title: "這個你不能按", hint: "重新整理看看" },
  GAME_UNAVAILABLE: { title: "這個還沒做好", hint: "先玩別的吧" },
  INSUFFICIENT_PROMPTS: ({ needed, available }) => ({
    title: "題目還不夠",
    hint: `要 ${needed} 題才能開始，現在才 ${available} 題`,
  }),
  INVALID_COMMAND: { title: "內容怪怪的", hint: "檢查一下再試" },
  INVALID_SETTINGS: ({ minimumMaxPrompts }) =>
    minimumMaxPrompts
      ? {
          title: `有人已經寫了 ${minimumMaxPrompts} 題`,
          hint: `不能設得比 ${minimumMaxPrompts} 少`,
        }
      : { title: "這個數字不行", hint: "換一個試試" },
  INVALID_TEAMS: ({ minimumTeamSize }) => ({
    title: "有一隊人不夠",
    hint: `一隊至少要 ${minimumTeamSize ?? 2} 個人`,
  }),
  QUOTA_EXCEEDED: ({ maxPrompts }) => ({
    title: "你已經寫滿了",
    hint: `一個人最多 ${maxPrompts} 題`,
  }),
  RATE_LIMITED: { title: "按太快了", hint: "休息一分鐘再試" },
  REMOVED: { title: "你被請出去了", hint: "是不是按錯？問一下主持人" },
  ROOM_EXPIRED: { title: "這一局已經結束了", hint: "跟主持人要新的房號" },
  ROOM_FULL: { title: "人滿了", hint: "坐旁邊看大螢幕也很好玩" },
  ROOM_NOT_FOUND: { title: "沒有這個房號", hint: "是不是打錯了？" },
  SKIP_UNAVAILABLE: { title: "現在不能跳過", hint: "先把剛剛跳過的猜完" },
  STALE_MATCH: { title: "遊戲往前走了", hint: "畫面等一下會自己跟上" },
  STALE_PROMPT: { title: "題目換了", hint: "看一下現在這題" },
  STALE_REVISION: { title: "這題剛剛改過了", hint: "看一下再改" },
  STALE_VERSION: { title: "慢了一步", hint: "看一下畫面再按一次" },
  TURN_CLOSED: { title: "時間到了", hint: "慢了一步，這題不算" },
  UNAUTHENTICATED: { title: "你還沒加入", hint: "重新加入就能玩" },
  UNAVAILABLE: { title: "連不上", hint: "等一下再試" },
  WRONG_PHASE: { title: "來不及了", hint: "遊戲已經往下走了" },
};

export const zh: typeof en = {
  brand: "痾呵痾呵",
  wordmark: "/wordmark-zh.webp",
  games: {
    fishbowl: { title: "誰啦 bro", players: "4 人就能玩 · 兩隊對決" },
    "picture-quiz": { title: "看圖猜猜", players: "一人主持 · 大家搶答" },
  },
  confirming: "等一下…",
  connecting: "連線中…",
  waking: {
    title: "等等，還在打掃…",
    soon: "太久沒人來，大概要掃一分鐘",
    late: "快好了快好了…",
    meanwhile: "先偷看規則",
  },
  backHome: "回首頁",

  menu: {
    close: "結束這局",
    confirm: "真的要結束嗎？",
    confirmHint: "大家都會離開，而且回不來喔",
    confirmed: "結束",
    closing: "收拾中…",
    cancel: "繼續玩",
  },

  wrongPlace: {
    page: "這頁不見了",
    pageHint: "連結可能過期，或是打錯字了",
    game: "這個還沒做好",
    gameHint: "先玩別的吧",
    games: "看看有什麼好玩的",
    noRoom: "你還沒開局",
    noRoomHint: "開一局，找大家來玩",
    host: "這頁是主持人在用的",
    hostHint: "只有開局的那台才看得到",
    join: "我是來玩的",
  },
  offline: "斷線了，正在連回去…",
  disconnected: "斷線了",
  reconnecting: "正在幫你連回去…",
  checkNetwork: "連很久了？看一下 Wi-Fi 有沒有開",

  ended: {
    bye: "下次再約！",
    closed: "這一局結束了",
    thanks: "謝謝你來玩",
    notInRoom: "你還沒加入",
    joinAgain: "重新加入，接著玩",
    removed: "你被請出去了",
    removedHint: "是不是按錯？問一下主持人",
    newRoom: "再開一局",
  },

  error(code, details = {}) {
    const message = errors[code] ?? {
      title: "怪怪的，出錯了",
      hint: "再試一次看看",
    };
    return typeof message === "function" ? message(details) : message;
  },

  home: {
    roomCode: "房號",
    roomCodeHint: "6 個數字",
    join: "加入",
    checking: "找找看…",
    comingSoon: "敬請期待",
    close: "關閉",
    open: "開一局",
  },

  lastRoom: {
    title: "剛剛那局",
    returnTo: (pin) => `回到 ${pin}`,
    returnToRoom: (pin) => `回到剛剛那局 ${pin}`,
  },

  preview: {
    write: "偷偷寫幾個名人",
    writeHint: "別被旁邊的人看到！",
    playHint: "兩隊輪流上場",
    needs: "4 人以上 · 一人一支手機 · 大螢幕看分數",
    zoom: "照片會越拉越遠，越早猜到，分數越高！",
  },

  newRoom: {
    description: "偷偷寫下幾個名人，再想辦法讓隊友猜出來！",
    equipment: "一人一支手機 · 大螢幕看分數",
    nameStep: "1 題",
    timeStep: "5 秒",
    decrease: (unit) => `減 ${unit}`,
    increase: (unit) => `加 ${unit}`,
    opening: "準備中…",
    open: "開一局",
  },

  join: {
    title: "怎麼稱呼？",
    purpose: "等等會出現在大螢幕上",
    place: "房號",
    nobody: "你誰啦？",
    room: (pin) => `房號 ${pin}`,
    nickname: "你的暱稱",
    join: "加入",
    joining: "加入中…",
    retry: "再試一次",
    notFound: "沒有這個房號",
    hint: "是不是打錯了？跟主持人對一下",
    joinAgain: "重新加入",
    safe: "位子還幫你留著",
  },

  host: {
    safe: "放心，分數都還在",
    scan: "掃我加入",
    qrCode: (pin) => `加入 ${pin} 的 QR code`,
    orGoTo: "或打開",
    localhost: "手機連不到 localhost",
    localhostHint: "改用這台電腦的區網位址打開這頁",
  },

  settings: {
    title: "遊戲設定",
    fields: { maxPrompts: "一人寫幾題", turnSeconds: "一次幾秒" },
    save: "存起來",
    inBowl: (players, names) => `${players} 個人，最多 ${names} 題`,
    saved: "存好了！",
    unsaved: "設定改了還沒存",
  },

  teamNames: ["A 隊", "B 隊"],
  rounds: [
    {
      name: "用講的",
      rule: "怎麼講都行，別講出答案就好",
      tips: ["怎麼講都行", "別講出答案"],
    },
    {
      name: "一個詞",
      rule: "只能講一個詞，題目跟剛剛一樣",
      tips: ["只講一個詞", "題目沒變"],
    },
    {
      name: "用演的",
      rule: "不能講話、不能出聲，用力演就對了",
      tips: ["不能講話", "不能出聲"],
    },
  ],

  lobby: {
    title: "快來加入！",
    ready: "可以開始囉！",
    joined: (n) => `${n} 個人到了`,
    wanted: (n) => `再 ${n} 個人就能開始`,
    howToSwitch: "點名字就能換隊",
    teamTooSmall: (minimum) => `一隊至少要 ${minimum} 個人`,
    start: "開始",
    startWith: (n) => `${n} 個人，開始！`,
    everyoneIn: "大家都到了嗎？",
    wait: "再等一下",
    lock: "都到了，開始",
    remove: "請人離開",
    removeTitle: "要請誰離開？",
    removeHint: "點一下名字",
    removeConfirm: (name) => `要請 ${name} 離開嗎？`,
    removeConfirmHint: "有房號的話，還是可以再加入",
    removeConfirmed: "掰掰",
    removing: "掰掰中…",
    keep: "算了，留著",
    startHint: "開始後就不能換隊，晚到的只能先看",
    haveJoined: "人到了",
    youAreIn: "進來了！",
    findName: "看大螢幕，你的名字在上面",
    waiting: "等主持人開始",
    rules: "怎麼玩",
    write: (n) => `偷偷寫名人，最多 ${n} 個`,
    writeHint: "別被旁邊的人看到！",
    play: "一個人提示，全隊一起猜",
    playHint: (seconds) => `兩隊輪流，一次 ${seconds} 秒`,
    rounds: (n) => `同一批題目，玩 ${n} 回合`,
    startsSoon: "馬上開始",
  },

  collecting: {
    title: "大家來出題！",
    onPhone: (maximum) => `拿起手機寫，一人最多 ${maximum} 題`,
    inBowl: () => "題進魚缸了",
    nothing: "還在想",
    sent: (n, maximum) => `寫了 ${n} 題，最多 ${maximum} 題`,
    wanted: (n) => `再 ${n} 題就能開始`,
    missing: (names) =>
      names.length === 1
        ? `${names[0]} 一題都還沒寫`
        : `${names.length} 個人一題都還沒寫`,
    start: "開始",
    startWith: (n) => `${n} 題，開始！`,
    everyoneDone: "都寫好了嗎？",
    nothingFrom: "這些人一題都還沒寫",
    lockHint: "開始後就不能再改題目了",
    teammates: (names) => `跟 ${names} 同隊`,
    writeOne: "你要出誰？",
    howTo: "名人、卡通人物，在場的人也行",
    another: "再出一個？",
    orWait: "想不到了，就等主持人開始",
    allDone: "寫好寫滿！",
    wait: "等主持人開始",
    own: "你出的題",
    onlyYou: "只有你看得到",
    written: (done, total) => `${total} 人中有 ${done} 人寫了`,
    prompt: (n) => `第 ${n} 題`,
    ofMaximum: (maximum) => `/ ${maximum} 題`,
    example: "像是尤達大師",
    tooLong: (maximum, length) => ({
      title: "太長了啦",
      hint: `最多 ${maximum} 個字，你打了 ${length} 個`,
    }),
    drop: "丟進魚缸",
    changeName: "換一個",
    change: "改好了",
    sending: "丟進去了…",
  },

  play: {
    round: (n, total) => `第 ${n} / ${total} 回合`,
    secondsLeft: "剩下幾秒",
    timeUp: "時間到啦 bro！",
    score: "分數",
    you: "你",
    givesClues: "提示中",
    yourTeam: "你這隊",
    takeTurns: "你們這隊的上場順序",
    shoutNow: "快猜快猜！",
    quiet: "噓…",
    otherTeamGuesses: (team) => `${team}在猜，你知道也別講！`,
    youAreNext: "下一個就是你，準備！",
    getReady: "準備開猜！",
    waitingForClues: (name) => `等 ${name} 按開始`,
    youWatch: "你先看戲",
    nextGame: "下一場再一起玩",
    nextTeam: (team) => `換 ${team}上場`,
    waitingForStart: (name) => `等 ${name} 按開始`,
    youGuess: (team) => `${team}，換你們了！`,
    shout: (team) => `${team}，快猜！`,
    namesLeft: () => "題還在缸裡",
    startOnPhone: "拿起手機，按開始",
    forHost: "主持人看這裡",
    replace: (name) => `${name} 不在？`,
    replaceTitle: "換誰上場？",
    replaceHint: (name) => `幫 ${name} 代打一次`,

    yourTurn: "換你上場",
    yourTurnNow: (name) => `${name}，換你上場！`,
    goOn: (name) => `${name}，繼續！`,
    goOnHint: (seconds) => `還剩 ${seconds} 秒，準備好再按，不急`,
    goOnSoon: (name, seconds) => `${name} 還剩 ${seconds} 秒`,
    teamGoesOn: (team) => `${team}還沒完！`,
    goOnPhone: (seconds) => `還剩 ${seconds} 秒，拿起手機繼續`,
    howToStart: "手機別給人看到！一按就開始倒數",
    start: "開始",
    guessed: "猜到了！",
    skip: "先跳過",
    goBack: (name) => `回到「${name}」`,
    lastName: "最後一題了！",
    secret: "現在的題目",
    soFar: "猜對",
  },

  result: {
    earned: (team, points) => `${team}拿下 ${points} 分`,
    deadline: "時間到",
    empty: "魚缸清空了！",
    roundOver: (n) => `第 ${n} 回合結束`,
    roundOverLoud: (n) => `第 ${n} 回合結束！`,
    backInBowl: (n) => `${n} 題全部丟回魚缸，再猜一次！`,
    fix: "改分數",
    fixTitle: "這些都算嗎？",
    fixDone: "好了",
    fixHint: "不算的點一下",
    fixedHint: "劃掉的會丟回魚缸",
    fixFinalHint: "不算的點一下，遊戲會接著玩",
    points: () => "分",
    askHost: "按錯了？叫主持人改分數",
    counts: (name) => `${name} 算分`,
    wins: (team) => `${team}贏了！`,
    tie: "平手！",
    names: "這場的題目",
    seeNames: (n) => `看全部 ${n} 題`,
    roundLabel: (round) => `R${round}`,
    previousPage: "上一頁",
    nextPage: "下一頁",
    range: (first, last, total) => `${first}–${last}，共 ${total} 題`,
    again: "再來一場",
    starting: "準備中…",
    guestWaiting: "還想玩？叫主持人再來一場",
    final: "比賽結果",
    youWin: "贏了啦！",
    goodGame: "下次贏回來！",
    wellPlayed: (team) => `${team}太強了`,
    winsBy: (team, points) => `${team}多你們 ${points} 分`,
    everybodyWins: "不分上下，兩隊都強",
    ownNames: "你出的題",
  },
};
