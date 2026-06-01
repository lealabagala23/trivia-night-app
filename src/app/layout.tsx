import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trivia Night @ Potato's Corner",
  description: "Real-time multiplayer trivia game",
  icons: { icon: "/favicon.png" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-slate-dark text-white">
        <p className="font-chalkboard text-[50px] p-5 m-0 max-sm:text-[25px]">
          TRIVIA NIGHT
        </p>
        {children}
      </body>
    </html>
  );
}
