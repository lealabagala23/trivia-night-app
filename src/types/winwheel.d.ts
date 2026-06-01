declare module "winwheel" {
  interface WinwheelSegment {
    fillStyle: string;
    text: string;
  }

  interface WinwheelAnimation {
    type: string;
    duration: number;
    spins: number;
    startAngle?: number;
    endAngle?: number;
  }

  interface WinwheelOptions {
    canvasId: string;
    numSegments: number;
    segments: WinwheelSegment[];
    animation: WinwheelAnimation;
  }

  export default class Winwheel {
    constructor(options: WinwheelOptions);
    startAnimation(): void;
    getIndicatedSegment(): {
      startAngle: number;
      endAngle: number;
      text: string;
    };
  }
}
