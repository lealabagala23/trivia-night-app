"use client";

import { useState, useEffect, useRef, use } from "react";
import useChat from "@/hooks/useChat";
import * as fireworks from "@/lib/fireworks";
import type { Answer, AdminAction } from "@/types";

interface PageProps {
  params: Promise<{ roomId: string }>;
}

export default function ChatRoom({ params }: PageProps) {
  const { roomId } = use(params);
  const userName =
    typeof window !== "undefined"
      ? (localStorage.getItem("username") ?? "")
      : "";

  const {
    buzz,
    me,
    game,
    users,
    setQ,
    setC,
    ownAnswer,
    check,
    end,
    admin,
    double,
    clue,
  } = useChat({ roomId, user: userName });

  const [adminQ, setAdminQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [adminC, setAdminC] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [showWinners, setShowWinners] = useState(false);
  const [resetAction, setResetAction] = useState<string | null>(null);
  const [editScores, setEditScores] = useState(false);
  const [showConfirmAssign, setShowConfirmAssign] = useState<
    boolean | undefined
  >();
  const [timeLimit, setTimeLimit] = useState(game.timeLimit || 0);
  const [editedScores, setEditedScores] = useState<Record<string, number>>({});
  const theWheel = useRef<{
    startAnimation: () => void;
    getIndicatedSegment: () => { startAngle: number; endAngle: number };
  } | null>(null);

  const handleSendQuestion = () => {
    setQ(adminQ);
    setAdminQ("");
  };

  const getWinWheel = async (spinWheelAngle: Record<string, number> = {}) => {
    const { default: Winwheel } = await import("winwheel");
    const colors = ["#f5b550", "#748c6c", "#ff6961"];
    return new Winwheel({
      canvasId: "myCanvas",
      numSegments: users.length,
      segments: users.map((u, key) => ({
        fillStyle: colors[key % 3],
        text: u.userName,
      })),
      animation: {
        type: "spinToStop",
        duration: 5,
        spins: 15,
        ...spinWheelAngle,
      },
    });
  };

  useEffect(() => {
    if (!userName) {
      localStorage.setItem("room", roomId);
      window.location.replace("/");
    }
  }, [userName, roomId]);

  useEffect(() => {
    if (me?.isOwner) {
      (window as unknown as Record<string, unknown>).triviaAdmin = admin;
    }
  }, [me, admin]);

  useEffect(() => {
    if (game.winners && Object.keys(game.winners).length > 0) {
      setShowWinners(true);
      fireworks.show();
    }
  }, [game.winners]);

  useEffect(() => {
    if (!showWinners) fireworks.hide();
  }, [showWinners]);

  useEffect(() => {
    if (game?.timeLimit) setTimeLimit(game.timeLimit);
    if (game?.spinWheelAngle && !me?.isOwner) {
      getWinWheel(
        game.spinWheelAngle as unknown as Record<string, number>,
      ).then((wheel) => {
        theWheel.current = wheel;
        wheel.startAnimation();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  const onSpinWheel = async () => {
    if (document.getElementById("myCanvas")) {
      const wheel = await getWinWheel();
      theWheel.current = wheel;
      wheel.startAnimation();
      setTimeout(() => {
        const { startAngle, endAngle } = wheel.getIndicatedSegment();
        admin({
          action: "set_spin_wheel_angle",
          value: { startAngle, endAngle },
        });
      }, 5000);
    }
  };

  const checkClass = (ans?: Answer) => {
    if (ans?.correct === undefined) return "";
    return ans.correct ? " bg-success text-white" : " bg-coral text-white";
  };

  const handleLeaveRoom = () => {
    localStorage.removeItem("room");
    localStorage.removeItem("username");
    window.location.replace("/");
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value ? Number(e.target.value) : 0;
    const cur = timeLimit;
    setTimeLimit(val);
    if (val && val > 4 && val !== cur) {
      admin({ action: "set_time", value: val });
    }
  };

  const handleEditScores = () => {
    if (editScores) {
      admin({ action: "update_score", value: editedScores });
      end();
      setEditScores(false);
    } else {
      setEditScores(true);
    }
  };

  const onScoreChange =
    (uname: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setEditedScores((prev) => ({ ...prev, [uname]: Number(e.target.value) }));
    };

  const renderResult = () => {
    if (me?.isOwner) return "Here are your winners:";
    if (game.winners?.first?.includes(me?.userName ?? ""))
      return "You're the\nTrivia Night Champ!";
    if (game.winners?.second?.includes(me?.userName ?? ""))
      return "You won 2nd place!";
    if (game.winners?.third?.includes(me?.userName ?? ""))
      return "You won 3rd place!";
    return "Better luck next time!";
  };

  const getAnswerArr = () =>
    Object.keys(game.answers).map((uname) => ({
      name: uname,
      answer: game.answers[uname],
    }));

  const pAnswers = !game.timeleft && game.started ? getAnswerArr() : null;

  const btnBase =
    "cursor-pointer rounded-lg shadow-[0_3px_3px_-2px_black,0_3px_4px_0_black,0_1px_8px_0_black]";
  const endBtn = `${btnBase} mt-2.5 p-3 text-[28px] bg-gold text-black font-semibold text-center w-full hover:bg-gold-hover disabled:bg-gray-500 disabled:cursor-default`;
  const optBtn = `${btnBase} mt-2.5 p-2 text-base bg-sage text-black text-center w-full hover:bg-sage-dark disabled:bg-gray-500! disabled:cursor-default`;
  const settingBtn = "w-full p-2.5 mt-2.5 cursor-pointer rounded-lg";

  return (
    <div className="flex flex-col flex-1 p-2.5 relative">
      {/* Answers overlay */}
      {pAnswers && pAnswers.length > 0 && (
        <div className="absolute inset-0 bg-black/50 flex justify-center items-center z-12">
          <div className="max-h-full overflow-auto">
            {pAnswers.map((ans) => {
              const unchecked = pAnswers.filter(
                (a) => a.answer?.correct === undefined,
              );
              return (
                <div
                  key={ans.name}
                  className={`bg-white text-black p-2.5 mb-1.5 w-[300px] rounded-lg${checkClass(
                    ans.answer,
                  )}`}
                >
                  <span className="flex text-center flex-1 font-chalkaholic">
                    {me?.isOwner && (
                      <span
                        className="w-5 h-5 rounded-[5px] bg-red-600 flex justify-center items-center text-white cursor-pointer"
                        onClick={() => check(ans.name, false)}
                      >
                        ✘
                      </span>
                    )}
                    <span className="flex-1">{ans.name}</span>
                    {me?.isOwner && (
                      <span
                        className="w-5 h-5 rounded-[5px] bg-green-700 flex justify-center items-center text-white cursor-pointer"
                        onClick={() => check(ans.name, true)}
                      >
                        ✓
                      </span>
                    )}
                  </span>
                  <span className="flex items-center justify-center text-[40px] text-center">
                    {ans.answer?.answer}
                  </span>
                </div>
              );
            })}
            {me?.isOwner &&
              !pAnswers.filter((a) => a.answer?.correct === undefined)
                .length && (
                <button onClick={() => end()} className={endBtn}>
                  End Round
                </button>
              )}
          </div>
        </div>
      )}

      {/* Room header */}
      <div className="mt-0 absolute -top-[70px] right-5 max-sm:top-[-15px] max-sm:right-auto max-sm:left-5 max-sm:flex max-sm:items-center">
        <h1 className="m-0 max-md:text-2xl max-sm:text-base max-sm:whitespace-nowrap max-sm:mr-2.5">
          Room: <b className="text-gold">{roomId}</b>
        </h1>
        <button
          className={`${optBtn} w-1/2 float-right p-1 text-xs mt-0.5 bg-coral`}
          onClick={handleLeaveRoom}
        >
          Leave
        </button>
      </div>

      {/* Main content */}
      <div className="flex flex-row flex-1 justify-center max-md:flex-col">
        {/* Scoreboard */}
        <div className="flex-1 m-2.5 flex flex-col max-w-[600px] max-md:max-w-none">
          <div className="flex justify-end items-center gap-2">
            <h3 className="mt-0 mr-auto">Scoreboard</h3>
            {me?.isOwner && (
              <button
                className="cursor-pointer rounded-lg bg-sage text-black text-[11px] px-2 py-0.5 hover:bg-sage-dark"
                style={{ backgroundColor: editScores ? "gold" : undefined }}
                onClick={handleEditScores}
              >
                {editScores ? "Save" : "Edit"} Scores
              </button>
            )}
          </div>

          {[...users]
            .sort((a, b) => {
              if (a.isOwner) return -1;
              if (b.isOwner) return 1;
              if (a.ranking && b.ranking) return a.ranking - b.ranking;
              return 0;
            })
            .map((userItem) => {
              const isOwner = userItem.isOwner;
              const userClue = (game.clues || {})[userItem.userName];
              return (
                <div
                  key={userItem.userName}
                  className={`border-2 border-dashed border-white p-[14px_20px_14px_30px] mb-1.5 rounded-[5px] flex justify-between relative
                    ${userItem.isOnline ? "opacity-100" : "opacity-50"}
                    ${isOwner ? "text-sage" : ""}
                    ${userItem.double ? "text-gold" : ""}`}
                >
                  {!isOwner && me?.isOwner && !userItem.isOnline && (
                    <span
                      className="w-5 h-5 rounded-[5px] bg-red-600 flex justify-center items-center text-white cursor-pointer absolute right-0 top-0"
                      onClick={() =>
                        admin({
                          action: "kick_user",
                          value: userItem.userName,
                        })
                      }
                    >
                      ✘
                    </span>
                  )}
                  <span
                    className="text-left self-start font-chalkaholic text-[30px] max-sm:text-xl"
                    onClick={() => {
                      if (me?.isOwner && !isOwner) double(userItem.userName);
                    }}
                    style={{ cursor: me?.isOwner ? "pointer" : undefined }}
                  >
                    {userItem.userName}
                    {userName === userItem.userName ? " (you)" : ""}
                  </span>

                  {!isOwner && (
                    <>
                      {userItem.ranking && (
                        <span
                          className="absolute top-0.5 left-1 font-chalkboard"
                          style={{
                            color:
                              userItem.ranking === 1
                                ? "gold"
                                : userItem.ranking === 2
                                  ? "silver"
                                  : userItem.ranking === 3
                                    ? "#ABCDEF"
                                    : "white",
                          }}
                        >
                          #{userItem.ranking}
                        </span>
                      )}
                      {userItem.assigned && (
                        <span className="text-xs absolute bottom-0.5 left-1">
                          ({userItem.assigned})
                        </span>
                      )}
                      {userItem.double && (
                        <span className="text-xs absolute top-0.5 right-1">
                          x2
                        </span>
                      )}
                    </>
                  )}

                  {isOwner && (
                    <span className="font-bold font-chalkaholic text-[30px] max-sm:text-xl max-sm:text-right">
                      GAME MASTER
                    </span>
                  )}
                  {!isOwner &&
                    (editScores ? (
                      <input
                        className="font-bold font-chalkaholic text-[30px] max-w-[50px] text-right bg-gold text-slate-dark border-0 rounded max-sm:text-xl"
                        defaultValue={game.scores?.[userItem.userName] ?? 0}
                        type="number"
                        onChange={onScoreChange(userItem.userName)}
                      />
                    ) : (
                      <span className="font-bold font-chalkaholic text-[30px] max-sm:text-xl max-sm:text-right">
                        {game.scores?.[userItem.userName] ?? 0}
                      </span>
                    ))}

                  {userClue && (
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 z-10 max-md:right-0 max-md:text-xs ${
                        userClue === "no_clue"
                          ? "right-[-161px]"
                          : "right-[-140px]"
                      }`}
                    >
                      <div
                        className={`bubble ${
                          userClue === "clue" ? "bubble-sage" : "bubble-coral"
                        }`}
                      >
                        {userClue === "clue" ? "Clue" : "No Clue"}!
                      </div>
                    </span>
                  )}
                </div>
              );
            })}
        </div>

        {/* Trivia question panel */}
        {game.showQ && (
          <div className="flex-1 text-center m-2.5 flex flex-col">
            <h3 className="text-left mt-0">Trivia Question</h3>
            {me?.isOwner ? (
              <>
                <input
                  placeholder={
                    game.timeleft ? game.category : "Enter topic/category"
                  }
                  value={adminC}
                  className="p-2.5 text-xl rounded-lg text-black bg-white"
                  onChange={(e) => setAdminC(e.target.value)}
                  onBlur={() => setC(adminC)}
                  disabled={!!game.timeleft}
                />
                <br />
                <textarea
                  value={adminQ}
                  onChange={(e) => setAdminQ(e.target.value)}
                  placeholder={
                    game.timeleft
                      ? game.question
                      : "Write the question, or show the question using screenshare"
                  }
                  className="h-[200px] max-h-1/2 text-xl p-[8px_12px] resize-none rounded-lg focus:outline-none text-black bg-white"
                  disabled={!!game.timeleft}
                />
              </>
            ) : (
              <div className="p-[30px_20px_20px] border border-white text-[30px] rounded-[5px] flex-1 flex items-center justify-center flex-col relative">
                <span className="absolute top-2.5 text-gold text-xl font-bold">
                  {game.category || "NO TOPIC"}
                </span>
                <span>
                  {game.question || "Waiting for host to start the round"}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Game controls */}
      <div className="flex-1 flex justify-center items-center">
        {me?.isOwner ? (
          <div>
            {game.timeleft ? (
              <>
                <span className="h-[78px] w-[78px] text-[40px] p-5 bg-gold text-black flex justify-center items-center mx-auto rounded-lg">
                  {game.timeleft}
                </span>
                <button
                  className={optBtn}
                  onClick={() =>
                    admin({
                      action: game.started ? "pause_timer" : "play_timer",
                    })
                  }
                >
                  {game.started ? "Pause" : "Play"} timer
                </button>
              </>
            ) : (
              <div className="flex flex-col">
                <button
                  className={endBtn}
                  onClick={handleSendQuestion}
                  disabled={!!game.timeleft}
                >
                  Start timer
                </button>
                <button
                  className={optBtn}
                  onClick={
                    showConfirmAssign === undefined
                      ? () => {
                          admin({ action: "assign_names" });
                          setShowConfirmAssign(false);
                        }
                      : () => setShowConfirmAssign(true)
                  }
                  disabled={!!game.timeleft || users.length < 3}
                >
                  Assign Names
                </button>
                <button
                  className={optBtn}
                  onClick={() => admin({ action: "declare_winner" })}
                  disabled={
                    !!game.timeleft ||
                    Object.keys(game.scores || {}).length === 0
                  }
                >
                  Declare Winner
                </button>
                <button
                  className={optBtn}
                  onClick={() => setShowSettings(!showSettings)}
                  disabled={!!game.timeleft}
                >
                  Settings
                </button>

                {showSettings && (
                  <div className="absolute inset-0 bg-black/50 flex justify-center items-center z-12">
                    <div className="mt-8 p-2.5 bg-sage rounded-lg">
                      <div className="flex justify-between">
                        <h2 className="mt-0">Settings</h2>
                        <span
                          className="w-5 h-5 rounded-[5px] bg-red-600 flex justify-center items-center text-white cursor-pointer"
                          onClick={() => setShowSettings(false)}
                        >
                          ✘
                        </span>
                      </div>
                      <label className="flex flex-col text-black">
                        Time Limit (Min. 5 seconds)
                        <input
                          type="number"
                          onChange={handleTimeChange}
                          value={timeLimit}
                          className="p-2.5 text-xl rounded-lg"
                          disabled={!!game.timeleft}
                        />
                      </label>
                      <button
                        className={settingBtn}
                        onClick={() =>
                          admin({ action: "show_q", value: !game.showQ })
                        }
                        disabled={!!game.timeleft}
                      >
                        {game.showQ ? "Hide" : "Show"} Trivia Question
                      </button>
                      {resetAction ? (
                        <label className="mt-2 flex flex-col text-black">
                          Confirm reset{" "}
                          {resetAction === "reset_score" ? "scores" : "game"}?
                          <div className="flex justify-between">
                            <button
                              className={settingBtn}
                              onClick={() => {
                                admin({ action: resetAction });
                                setResetAction(null);
                              }}
                              disabled={!!game.timeleft}
                            >
                              Yes
                            </button>
                            <button
                              className={settingBtn}
                              onClick={() => setResetAction(null)}
                              disabled={!!game.timeleft}
                            >
                              No
                            </button>
                          </div>
                        </label>
                      ) : (
                        <div className="flex justify-between">
                          <button
                            className={settingBtn}
                            onClick={() => setResetAction("reset_score")}
                            disabled={!!game.timeleft}
                          >
                            Reset Scores
                          </button>
                          <button
                            className={settingBtn}
                            onClick={() => setResetAction("reset_game")}
                            disabled={!!game.timeleft}
                          >
                            Reset Game
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : me && !me.isOwner ? (
          <div className="flex flex-col max-w-full">
            {game.timeleft > 0 && (
              <span className="h-[78px] w-[78px] text-[40px] p-5 bg-gold text-black flex justify-center items-center mx-auto rounded-lg">
                {game.timeleft}
              </span>
            )}
            <div className="flex justify-between mb-2">
              <button
                className={`${optBtn} mr-2`}
                onClick={() => clue("clue")}
                disabled={
                  !!ownAnswer || (game.clues || {})[me?.userName] === "clue"
                }
              >
                Clue!
              </button>
              <button
                className={`${optBtn} bg-coral hover:bg-coral-hover`}
                onClick={() => clue("no_clue")}
                disabled={
                  !!ownAnswer || (game.clues || {})[me?.userName] === "no_clue"
                }
              >
                No Clue!
              </button>
            </div>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={ownAnswer || "Answer"}
              className="h-[78px] min-w-[200px] max-w-full text-[30px] text-center p-5 rounded-lg resize-none focus:outline-none text-black bg-white max-sm:min-w-0"
              disabled={game.timeleft === 0 || !!ownAnswer || !game.started}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  buzz(answer);
                  setAnswer("");
                }
              }}
            />
            <button
              className={endBtn}
              onClick={() => {
                if (ownAnswer) {
                  buzz(null);
                  setAnswer(ownAnswer);
                } else {
                  buzz(answer);
                  setAnswer("");
                }
              }}
              disabled={game.timeleft === 0 || !game.started}
            >
              {ownAnswer ? "Edit Answer" : "Submit"}
            </button>
          </div>
        ) : null}
      </div>

      {/* Winners overlay */}
      {showWinners && game.winners && (
        <div className="absolute inset-0 bg-black/50 flex justify-center items-center z-12">
          <div className="p-5 bg-slate-dark rounded-lg relative">
            <span
              className="w-5 h-5 rounded-[5px] bg-red-600 flex justify-center items-center text-white cursor-pointer absolute top-2.5 right-2.5"
              onClick={() => {
                setShowWinners(false);
                if (me?.isOwner) admin({ action: "undeclare_winner" });
              }}
            >
              ✘
            </span>
            <span className="absolute top-[15px] left-[15px] font-bold">
              Trivia Results
            </span>
            <h1 className="text-center font-chalkaholic mt-8 text-gold whitespace-pre-line">
              {renderResult()}
            </h1>
            <div>
              <div className="flex justify-between items-center p-2.5 border border-dashed border-[gold] text-[gold] rounded-lg mb-2.5">
                <span className="font-chalkboard">Trivia Night Champ</span>
                <h1 className="m-0">{game.winners.first?.join(", ")}</h1>
              </div>
              <div className="flex justify-between items-center p-2.5 border border-dashed border-[silver] text-[silver] rounded-lg mb-2.5">
                <span className="font-chalkboard">1st Runner-up</span>
                <h2 className="m-0">{game.winners.second?.join(", ")}</h2>
              </div>
              {users.length > 3 && (
                <div className="flex justify-between items-center p-2.5 border border-dashed border-ranking-bronze text-ranking-bronze rounded-lg mb-2.5">
                  <span className="font-chalkboard">2nd Runner-up</span>
                  <h3 className="m-0">{game.winners.third?.join(", ")}</h3>
                </div>
              )}
            </div>
            {users.length > 3 && (
              <>
                <br />
                <h2>Thanks for joining:</h2>
                <h4>{game.winners.consolation?.join(", ")}</h4>
              </>
            )}
            {(game.winners?.losers?.length ?? 0) > 0 && (
              <div className="text-center">
                <h3 className="mb-0">
                  Prepare the next trivia,{" "}
                  <span className="text-[gold]">
                    {game.winners?.losers?.join(", ")}
                  </span>{" "}
                  or
                </h3>
                <button
                  className={`${btnBase} mx-auto my-2.5 p-2 text-[26px] bg-gold text-black font-chalkboard w-fit disabled:bg-gray-500 disabled:cursor-default`}
                  onClick={onSpinWheel}
                  disabled={!me?.isOwner}
                >
                  Spin the Wheel
                </button>
                <div className="w-0 h-0 border-l-[20px] border-l-transparent border-r-[20px] border-r-transparent border-t-[20px] border-t-[silver] mx-auto" />
                <canvas id="myCanvas" width="400" height="300" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm assign overlay */}
      {showConfirmAssign && (
        <div className="absolute inset-0 bg-black/50 flex justify-center items-center z-12">
          <div className="mt-8 p-2.5 bg-sage rounded-lg">
            <div className="flex justify-between">
              <h4>Re-assign names?</h4>
              <span
                className="w-5 h-5 rounded-[5px] bg-red-600 flex justify-center items-center text-white cursor-pointer"
                onClick={() => setShowConfirmAssign(false)}
              >
                ✘
              </span>
            </div>
            <div className="flex justify-between">
              <button
                className={settingBtn}
                onClick={() => {
                  admin({ action: "assign_names" });
                  setShowConfirmAssign(false);
                }}
              >
                Yes
              </button>
              <button
                className={settingBtn}
                onClick={() => setShowConfirmAssign(false)}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
