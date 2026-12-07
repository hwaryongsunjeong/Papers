import capturesJson from './captures.json';
export type Capture = {
  desktop: string;
  mobile: string;
  url: string;
  height: number;
  referenceHeight: number;
  capturedAt: string;
  note?: string;
};
export const captures = capturesJson as Record<string, Capture>;
