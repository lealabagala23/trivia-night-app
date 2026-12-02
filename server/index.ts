import { createServer } from "http";
import { Server } from "socket.io";
import { setObjectToRedis, getObjectFromRedis } from "./redis.js";

interface User {
  userId: string;
  userName: string;
  isOnline: boolean;
  isOwner?: boolean;
  ranking?: number;
  assigned?: string;
  double?: boolean;
}

interface Answer {
  answer: string;
  correct?: boolean;
}

interface Game {
  timeleft: number;
  question: string;
  answers: Record<string, Answer>;
  started: boolean;
  scores: Record<string, number>;
  category: string;
  winners: Record<string, string[]>;
  timeLimit: number;
  showQ: boolean;
  clues: Record<string, string>;
  spinWheelAngle?: { startAngle: number; endAngle: number };
}

interface Room {
  game: Game;
  users: User[];
}

const PORT = Number(process.env.PORT) || 4000;
const allowedOrigins = (
  process.env.CLIENT_ORIGIN ?? "http://localhost:3000,http://localhost:3001"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const NEW_USER_EVENT = "newUserEvent";
const USERNAME_TAKEN_EVENT = "userNameTaken";
const KICKED_EVENT = "kickedEvent";
const ADMIN_SETQ_EVENT = "adminSetQ";
const ADMIN_SETC_EVENT = "adminSetC";
const NEW_GAME_EVENT = "newGameEvent";
const BUZZ_EVENT = "newBuzzEvent";
const OWN_ANSWER_EVENT = "ownAnswerEvent";
const CHECK_EVENT = "checkEvent";
const END_ROUND_EVENT = "endRoundEvent";
const ADMIN_EVENT = "adminEvent";
const CLUE_EVENT = "clueEvent";
const DOUBLE_EVENT = "doubleEvent";
const ROOM = "room";

const server = createServer();
const io = new Server(server, { cors: { origin: allowedOrigins } });

io.on("connection", async (socket) => {
  const { roomId, userName } = socket.handshake.query as Record<string, string>;
  socket.join(roomId);
  console.log(`Client ${socket.id} connected in room ${roomId}`);

  const ROOM_KEY = `${ROOM}-${roomId}`;
  const currentSession = await getObjectFromRedis<Room>(ROOM_KEY);
  let timeInterval: ReturnType<typeof setInterval>;

  const initGame = async () => {
    const newGame: Game = {
      timeleft: 0,
      question: "",
      answers: {},
      started: false,
      scores: {},
      category: "",
      winners: {},
      timeLimit: 20,
      showQ: false,
      clues: {},
    };
    const hostUser: User = {
      userId: socket.id,
      userName,
      isOnline: true,
      isOwner: true,
    };
    const newRoom: Room = { game: newGame, users: [hostUser] };
    await setObjectToRedis(ROOM_KEY, newRoom);
    io.in(roomId).emit(NEW_GAME_EVENT, newRoom.game);
    io.in(roomId).emit(NEW_USER_EVENT, newRoom.users);
  };

  if (!currentSession) {
    await initGame();
  } else {
    const { game, users } = currentSession;
    const existingUser = users.find((u) => u.userName === userName);

    if (
      existingUser &&
      existingUser.isOnline &&
      existingUser.userId !== socket.id
    ) {
      io.in(roomId).emit(USERNAME_TAKEN_EVENT, socket.id);
    } else {
      const playerUser: User = {
        userId: socket.id,
        userName,
        isOnline: true,
      };
      const userReconnected = existingUser && !existingUser.isOnline;
      const updatedUser = userReconnected
        ? { ...existingUser, ...playerUser }
        : playerUser;
      const updatedUsers = [
        ...users.filter((u) => u.userName !== userName),
        updatedUser,
      ];
      const updatedRoom: Room = { game, users: updatedUsers };
      await setObjectToRedis(ROOM_KEY, updatedRoom);
      io.in(roomId).emit(NEW_GAME_EVENT, updatedRoom.game);
      io.in(roomId).emit(NEW_USER_EVENT, updatedRoom.users);
    }
  }

  socket.on(ADMIN_SETQ_EVENT, async (data: { body: string }) => {
    const room = await getObjectFromRedis<Room>(ROOM_KEY);
    if (!room) return;
    let timer = room.game.timeLimit;

    timeInterval = setInterval(async () => {
      const seconds = parseInt(String(timer), 10);
      const current = await getObjectFromRedis<Room>(ROOM_KEY);
      if (!current) return;

      const updatedGame: Game = {
        ...current.game,
        winners: {},
        question: data.body,
        started: true,
        timeleft: seconds,
      };
      await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: current.users });
      io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);

      if (--timer < 0) {
        clearInterval(timeInterval);
        updatedGame.timeleft = 0;
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: current.users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
      }
    }, 1000);
  });

  socket.on(ADMIN_SETC_EVENT, async (data: { body: string }) => {
    const room = await getObjectFromRedis<Room>(ROOM_KEY);
    if (!room) return;
    const updatedGame = { ...room.game, category: data.body };
    await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: room.users });
    io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
  });

  socket.on(
    BUZZ_EVENT,
    async (data: { userName: string; answer: string }) => {
      const room = await getObjectFromRedis<Room>(ROOM_KEY);
      if (!room) return;
      const updatedGame = {
        ...room.game,
        answers: {
          ...room.game.answers,
          [data.userName]: { answer: data.answer },
        },
      };
      await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: room.users });
      io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
      io.in(roomId).emit(OWN_ANSWER_EVENT, {
        sId: socket.id,
        ownAnswer: data.answer,
      });
    }
  );

  socket.on(
    CHECK_EVENT,
    async (data: { userName: string; isCorrect: boolean }) => {
      const room = await getObjectFromRedis<Room>(ROOM_KEY);
      if (!room) return;
      const checkedAnswer = {
        ...room.game.answers[data.userName],
        correct: data.isCorrect,
      };
      const updatedGame = {
        ...room.game,
        answers: { ...room.game.answers, [data.userName]: checkedAnswer },
      };
      await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: room.users });
      io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
    }
  );

  socket.on(END_ROUND_EVENT, async () => {
    const room = await getObjectFromRedis<Room>(ROOM_KEY);
    if (!room) return;
    const { game, users } = room;
    const updatedScores = { ...game.scores };

    Object.keys(game.answers).forEach((key) => {
      if (game.answers[key].correct) {
        const user = users.find((u) => u.userName === key);
        updatedScores[key] = (updatedScores[key] || 0) + (user?.double ? 2 : 1);
      } else {
        updatedScores[key] = updatedScores[key] || 0;
      }
    });

    const updatedGame: Game = {
      ...game,
      question: "",
      started: false,
      answers: {},
      clues: {},
      scores: updatedScores,
    };

    const sortedUsers = [...users].sort((a, b) => {
      if (a.isOwner) return -1;
      if (b.isOwner) return 1;
      return (updatedScores[b.userName] || 0) - (updatedScores[a.userName] || 0);
    });

    const updatedUsers: User[] = [];
    sortedUsers.forEach((user, idx) => {
      if (user.isOwner) {
        updatedUsers.push({ ...user, ranking: 0 });
      } else {
        const previous = updatedUsers[idx - 1];
        const previousScore = updatedScores[previous.userName];
        const ranking =
          previousScore !== undefined &&
          updatedScores[user.userName] === previousScore
            ? previous.ranking
            : (previous.ranking ?? 0) + 1;
        updatedUsers.push({ ...user, ranking });
      }
    });

    await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: updatedUsers });
    io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
    io.in(roomId).emit(NEW_USER_EVENT, updatedUsers);
    io.in(roomId).emit(OWN_ANSWER_EVENT, { sId: "all", ownAnswer: null });
  });

  socket.on(ADMIN_EVENT, async (data: { action: string; value?: unknown }) => {
    const room = await getObjectFromRedis<Room>(ROOM_KEY);
    if (!room) return;
    const { game, users } = room;
    let updatedGame: Game;

    switch (data.action) {
      case "play_timer": {
        let timer = game.timeleft;
        timeInterval = setInterval(async () => {
          const seconds = parseInt(String(timer), 10);
          const current = await getObjectFromRedis<Room>(ROOM_KEY);
          if (!current) return;
          updatedGame = { ...current.game, started: true, timeleft: seconds };
          await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: current.users });
          io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
          if (--timer < 0) {
            clearInterval(timeInterval);
            updatedGame.timeleft = 0;
            await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: current.users });
            io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
          }
        }, 1000);
        break;
      }
      case "pause_timer":
        clearInterval(timeInterval);
        updatedGame = { ...game, started: false };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "kick_user": {
        const kickedUser = users.find((u) => u.userName === data.value);
        const updatedUsers = users.filter((u) => u.userName !== data.value);
        await setObjectToRedis(ROOM_KEY, { game, users: updatedUsers });
        io.in(roomId).emit(NEW_USER_EVENT, updatedUsers);
        io.in(roomId).emit(KICKED_EVENT, kickedUser?.userId);
        break;
      }
      case "assign_names": {
        const host = users.find((u) => u.isOwner)!;
        const players = users.filter((u) => !u.isOwner);
        const usersWithAssigned: User[] = [];
        players.forEach((u) => {
          const choices = players.filter(
            (n) =>
              n.userName !== u.userName &&
              (usersWithAssigned.length === 0 ||
                !usersWithAssigned.find((a) => a.assigned === n.userName))
          );
          let assigned: string | undefined;
          if (choices.length > 0) {
            assigned =
              choices[Math.floor(Math.random() * choices.length)].userName;
          }
          usersWithAssigned.push({ ...u, assigned });
        });
        usersWithAssigned.unshift(host);
        await setObjectToRedis(ROOM_KEY, { game, users: usersWithAssigned });
        io.in(roomId).emit(NEW_USER_EVENT, usersWithAssigned);
        break;
      }
      case "declare_winner": {
        const winners: Record<string, string[]> = {};
        const first = users.filter((u) => u.ranking === 1);
        winners.first = first.map((u) => u.userName);
        winners.second = users
          .filter((u) => u.ranking === 2)
          .map((u) => u.userName);
        winners.third = users
          .filter((u) => u.ranking === 3)
          .map((u) => u.userName);
        winners.consolation = users
          .filter((u) => (u.ranking ?? 0) > 3)
          .map((u) => u.userName);
        winners.losers = first
          .filter((u) => !!u.assigned)
          .map((u) => u.assigned!);
        updatedGame = { ...game, winners };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      }
      case "undeclare_winner":
        updatedGame = { ...game, winners: {} };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "set_time":
        updatedGame = { ...game, timeLimit: data.value as number };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "show_q":
        updatedGame = { ...game, showQ: data.value as boolean };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "reset_score":
        updatedGame = { ...game, scores: {} };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "update_score":
        updatedGame = {
          ...game,
          scores: { ...game.scores, ...(data.value as Record<string, number>) },
        };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      case "set_spin_wheel_angle":
        updatedGame = {
          ...game,
          spinWheelAngle: data.value as { startAngle: number; endAngle: number },
        };
        await setObjectToRedis(ROOM_KEY, { game: updatedGame, users });
        io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
        break;
      default:
        await initGame();
        break;
    }

    io.in(roomId).emit(KICKED_EVENT, data);
  });

  socket.on(
    CLUE_EVENT,
    async (data: { action: string; userName: string }) => {
      const room = await getObjectFromRedis<Room>(ROOM_KEY);
      if (!room) return;
      const updatedClues = { ...room.game.clues, [data.userName]: data.action };
      const updatedGame = { ...room.game, clues: updatedClues };
      await setObjectToRedis(ROOM_KEY, { game: updatedGame, users: room.users });
      io.in(roomId).emit(NEW_GAME_EVENT, updatedGame);
    }
  );

  socket.on(DOUBLE_EVENT, async (targetUserName: string) => {
    const room = await getObjectFromRedis<Room>(ROOM_KEY);
    if (!room) return;
    const userIdx = room.users.findIndex((u) => u.userName === targetUserName);
    const user = room.users[userIdx];
    const updatedUsers = [...room.users];
    updatedUsers.splice(userIdx, 1, { ...user, double: !user.double });
    await setObjectToRedis(ROOM_KEY, { game: room.game, users: updatedUsers });
    io.in(roomId).emit(NEW_USER_EVENT, updatedUsers);
  });

  socket.on("disconnect", async () => {
    console.log(`Client ${socket.id} disconnected on room ${roomId}`);
    const session = await getObjectFromRedis<Room>(ROOM_KEY);
    if (session) {
      const disconnectedUser = session.users.find(
        (u) => u.userId === socket.id
      );
      if (disconnectedUser?.isOnline) {
        const offlineUser = { ...disconnectedUser, isOnline: false };
        const updatedUsers = [
          ...session.users.filter((u) => u.userId !== socket.id),
          offlineUser,
        ];
        await setObjectToRedis(ROOM_KEY, {
          game: session.game,
          users: updatedUsers,
        });
        io.in(roomId).emit(NEW_USER_EVENT, updatedUsers);
      }
    }
    socket.leave(roomId);
  });
});

server.listen(PORT, () => {
  console.log(`Listening on port ${PORT}`);
});
