interface Window {
  animations: {
    id: string;
    keyframes: Keyframe[] | PropertyIndexedKeyframes;
    duration?: number | string | CSSNumericValue;
    delay?: number;
  }[];
  animationCount: number;
  landingChecked: boolean;
  printed: number;
  signCalls: number;
  __shareTest: { calls: any[]; copied: string[]; failNext(name: string): void; pending: boolean };
}
