import { prisma } from "@/lib/db";

import { type Lesson, MEMORY_KEY, resolveMemory } from "./report";

/**
 * The system's memory (lot 4e): the lessons learned week after week, read
 * by the cycle and the daily review, rewritten by the end-of-week report,
 * pinned or forgotten by Ben.
 */
export async function loadMemory(): Promise<Lesson[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: MEMORY_KEY } }).catch(() => null);
  return resolveMemory(row?.value);
}

export async function saveMemory(lessons: Lesson[]): Promise<void> {
  await prisma.siteSetting.upsert({ where: { key: MEMORY_KEY }, create: { key: MEMORY_KEY, value: lessons }, update: { value: lessons } });
}

/** Ben pins a lesson (the report keeps it as is) or unpins it. */
export async function pinLesson(id: string, pinned: boolean): Promise<boolean> {
  const lessons = await loadMemory();
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) return false;
  lesson.pinned = pinned;
  await saveMemory(lessons);
  await prisma.actionLog.create({ data: { type: "cycle_memory_edited", payload: { id, pinned } } });
  return true;
}

/** Ben makes the system forget a lesson. */
export async function forgetLesson(id: string): Promise<boolean> {
  const lessons = await loadMemory();
  const kept = lessons.filter((l) => l.id !== id);
  if (kept.length === lessons.length) return false;
  await saveMemory(kept);
  await prisma.actionLog.create({ data: { type: "cycle_memory_edited", payload: { id, forgotten: lessons.find((l) => l.id === id)?.text } } });
  return true;
}
