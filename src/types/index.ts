export interface User {
  userId: string;
  userName: string;
  isOnline: boolean;
  isOwner?: boolean;
  ranking?: number;
  assigned?: string;
  double?: boolean;
}

export interface Answer {
  answer: string;
  correct?: boolean;
}

export interface Winners {
  first?: string[];
  second?: string[];
  third?: string[];
  consolation?: string[];
  losers?: string[];
}

export interface SpinWheelAngle {
  startAngle: number;
  endAngle: number;
}

export interface Game {
  timeleft: number;
  question: string;
  answers: Record<string, Answer>;
  started: boolean;
  scores: Record<string, number>;
  category: string;
  winners: Winners;
  timeLimit: number;
  showQ: boolean;
  clues: Record<string, string>;
  spinWheelAngle?: SpinWheelAngle;
}

export interface Room {
  game: Game;
  users: User[];
}

export interface AdminAction {
  action: string;
  value?: unknown;
}
