// Línea de tiempo de la guía, compartida por el video y por el generador del guion de voz.
import guia from './guia.json';

export type GuideLine = [number, string];
export type GuideClip = { id: string; from: number; len: number; lines: GuideLine[] };
export type GuideChapter = { title: string; sub: string; line: string; clips: GuideClip[] };

export const GUIA = guia as unknown as { intro: number; card: number; xf: number; end: number; introLine: string; endLine: string; chapters: GuideChapter[] };

export type Placed =
  | { kind: 'card'; ch: GuideChapter; n: number; at: number; len: number }
  | { kind: 'clip'; clip: GuideClip; ch: GuideChapter; n: number; at: number; len: number };

export const buildTimeline = () => {
  const items: Placed[] = [];
  const chapterStarts: { n: number; title: string; at: number }[] = [];
  let t = GUIA.intro - 10;
  GUIA.chapters.forEach((ch, i) => {
    const n = i + 1;
    chapterStarts.push({ n, title: ch.title, at: t });
    items.push({ kind: 'card', ch, n, at: t, len: GUIA.card + GUIA.xf });
    t += GUIA.card;
    ch.clips.forEach((clip) => {
      items.push({ kind: 'clip', clip, ch, n, at: t, len: clip.len + GUIA.xf });
      t += clip.len;
    });
  });
  return { items, chapterStarts, endAt: t, duration: t + GUIA.end };
};
