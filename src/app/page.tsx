"use client";

import { useState } from "react";
import Link from "next/link";

export default function Home() {
  const [roomName, setRoomName] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("room") ?? "" : ""
  );
  const [nameInput, setNameInput] = useState("");

  const handleRoomNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRoomName(e.target.value.replace(/\s/g, ""));
  };

  const register = () => {
    localStorage.setItem("username", nameInput);
  };

  return (
    <div
      className="fixed left-[35%] right-[35%] top-1/2 -translate-y-1/2
        flex flex-col bg-white rounded-lg p-5
        shadow-[0_3px_3px_-2px_black,0_3px_4px_0_black,0_1px_8px_0_black]
        max-md:left-[20%]! max-md:right-[20%]!
        max-sm:left-[10%]! max-sm:right-[10%]!"
    >
      <p className="text-black font-chalkaholic text-[40px] mt-[15px] mb-2">
        ROOM?
      </p>
      <input
        type="text"
        placeholder="Room"
        value={roomName}
        onChange={handleRoomNameChange}
        className="p-3 rounded-lg text-xl text-black bg-white border border-gray-300 focus:outline-none focus:border-gray-500"
      />
      <br />
      <p className="text-black font-chalkaholic text-[40px] mt-[15px] mb-2">
        NAME?
      </p>
      <input
        type="text"
        placeholder="Name"
        value={nameInput}
        onChange={(e) => setNameInput(e.target.value)}
        className="p-3 rounded-lg text-xl text-black bg-white border border-gray-300 focus:outline-none focus:border-gray-500"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            register();
            window.location.replace(`/${roomName}`);
          }
        }}
      />
      <Link
        href={`/${roomName}`}
        onClick={register}
        className="mt-6 p-3 text-base bg-gold text-black font-semibold text-center
          no-underline rounded-lg hover:bg-gold-hover"
      >
        Let me in!
      </Link>
    </div>
  );
}
