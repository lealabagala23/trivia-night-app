"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import type { Game, User, AdminAction } from "@/types";

const SOCKET_SERVER_URL = process.env.NEXT_PUBLIC_SOCKET_SERVER_URL!;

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
const DOUBLE_EVENT = "doubleEvent";
const CLUE_EVENT = "clueEvent";

let tickingAudio: HTMLAudioElement | null = null;
let bellAudio: HTMLAudioElement | null = null;

function getTickingAudio() {
  if (!tickingAudio)
    tickingAudio = new Audio(
      "https://www.soundjay.com/clock/sounds/clock-ticking-5.mp3"
    );
  return tickingAudio;
}

function getBellAudio() {
  if (!bellAudio)
    bellAudio = new Audio(
      "https://www.soundjay.com/misc/sounds/small-bell-ring-01a.mp3"
    );
  return bellAudio;
}

interface UseChatArgs {
  roomId: string;
  user: string;
}

export default function useChat({ roomId, user }: UseChatArgs) {
  const [userName, setUserName] = useState<string>("");
  const [users, setUsers] = useState<User[]>([]);
  const [game, setGame] = useState<Game>({} as Game);
  const [ownAnswer, setOwnAnswer] = useState<string | null>("");
  const socketRef = useRef<Socket | null>(null);

  const setQRef = useRef<(q: string) => void>(() => {});
  const buzzRef = useRef<(a: string | null) => void>(() => {});
  const checkRef = useRef<(uname: string, isCorrect: boolean) => void>(
    () => {}
  );
  const endRef = useRef<() => void>(() => {});
  const setCRef = useRef<(c: string) => void>(() => {});
  const adminRef = useRef<(data: AdminAction) => void>(() => {});
  const doubleRef = useRef<(uname: string) => void>(() => {});
  const clueRef = useRef<(action: string) => void>(() => {});

  useEffect(() => {
    setUserName(user);
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!game.started || game.timeleft === 0) {
      getTickingAudio().pause();
    } else if (game.started) {
      getTickingAudio().play();
    }
    if (game.started && game.timeleft === 0) {
      getBellAudio().play();
    }
  }, [game.started, game.timeleft]);

  useEffect(() => {
    if (!userName) return;

    socketRef.current = io(SOCKET_SERVER_URL, {
      query: { roomId, userName },
    });

    setQRef.current = (question: string) => {
      socketRef.current?.emit(ADMIN_SETQ_EVENT, {
        body: question,
        senderId: socketRef.current.id,
      });
    };

    setCRef.current = (category: string) => {
      socketRef.current?.emit(ADMIN_SETC_EVENT, { body: category });
    };

    buzzRef.current = (answer: string | null) => {
      socketRef.current?.emit(BUZZ_EVENT, { userName, answer });
    };

    endRef.current = () => {
      socketRef.current?.emit(END_ROUND_EVENT);
    };

    checkRef.current = (uname: string, isCorrect: boolean) => {
      socketRef.current?.emit(CHECK_EVENT, { userName: uname, isCorrect });
    };

    doubleRef.current = (uname: string) => {
      socketRef.current?.emit(DOUBLE_EVENT, uname);
    };

    clueRef.current = (action: string) => {
      socketRef.current?.emit(CLUE_EVENT, { action, userName });
    };

    adminRef.current = (data: AdminAction) => {
      if (data?.action === "change_host" && data?.value !== userName) {
        (window as unknown as Record<string, unknown>).triviaAdmin = () => {};
      }
      if (data?.action) {
        socketRef.current?.emit(ADMIN_EVENT, data);
      }
    };

    socketRef.current.on(NEW_GAME_EVENT, (newGame: Game) => {
      setGame(newGame);
    });

    socketRef.current.on(NEW_USER_EVENT, (updatedUsers: User[]) => {
      setUsers(Object.values(updatedUsers));
    });

    socketRef.current.on(USERNAME_TAKEN_EVENT, (sId: string) => {
      if (socketRef.current?.id === sId) {
        setUserName("");
        localStorage.removeItem("username");
        alert("Username taken");
        window.location.reload();
      }
    });

    socketRef.current.on(KICKED_EVENT, (sId: string) => {
      if (socketRef.current?.id === sId) {
        setUserName("");
        localStorage.removeItem("username");
        alert("You have been kicked");
        window.location.reload();
      }
    });

    socketRef.current.on(
      OWN_ANSWER_EVENT,
      (data: { sId: string; ownAnswer: string | null }) => {
        if (
          socketRef.current?.id === data.sId ||
          data.sId === "all"
        ) {
          setOwnAnswer(data.ownAnswer);
        }
      }
    );

    return () => {
      socketRef.current?.disconnect();
    };
  }, [roomId, userName]);

  const buzz = useCallback(
    (a: string | null) => buzzRef.current(a),
    []
  );
  const setQ = useCallback((q: string) => setQRef.current(q), []);
  const setC = useCallback((c: string) => setCRef.current(c), []);
  const check = useCallback(
    (uname: string, isCorrect: boolean) => checkRef.current(uname, isCorrect),
    []
  );
  const end = useCallback(() => endRef.current(), []);
  const admin = useCallback((data: AdminAction) => adminRef.current(data), []);
  const double = useCallback((uname: string) => doubleRef.current(uname), []);
  const clue = useCallback((action: string) => clueRef.current(action), []);

  return {
    buzz,
    game,
    setQ,
    setC,
    userName,
    users,
    me: users.find((u) => u.userName === userName),
    ownAnswer,
    check,
    end,
    admin,
    double,
    clue,
  };
}
