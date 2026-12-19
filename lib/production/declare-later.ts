import { after } from "next/server";

/**
 * Declares a validated video to EBOS's SPG once the answer is sent
 * (./declare.ts). Never throws and is never awaited: a delivery or a
 * publication does not depend on it, and the cron takes up what is missing.
 */
export function declareLater(animationId: number): void {
  const task = async (): Promise<void> => {
    try {
      await (await import("./declare")).declareVideo(animationId);
    } catch (error) {
      console.error("[spg] declare", animationId, error instanceof Error ? error.message : error);
    }
  };
  try {
    after(task);
  } catch {
    // Outside a request (script, test): run at once.
    void task();
  }
}
