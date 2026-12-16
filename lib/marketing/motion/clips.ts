"use client";

import type { ClipFrame } from "./draw";
import type { CameraMove } from "./storyboard";

/**
 * The background clips of an animation in the browser (« Les deux », Ben
 * 28/11): one hidden <video> per clip, same-origin so the canvas can read
 * it. The export seeks each frame exactly; the preview lets the clip play.
 */
export class ClipLibrary {
  private videos = new Map<number, HTMLVideoElement>();
  private images = new Map<number, HTMLImageElement>();

  constructor(
    private readonly url: (clipId: number) => string,
    private readonly imageUrl?: (imageId: number) => string,
  ) {}

  /** The still pictures (piste 6): with `strict`, one that does not load is an error (the export). */
  async loadImages(ids: number[], strict = false): Promise<void> {
    if (!this.imageUrl) return;
    await Promise.all(ids.filter((id) => !this.images.has(id)).map(async (id) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = this.imageUrl!(id);
      try {
        await img.decode();
        this.images.set(id, img);
      } catch {
        if (strict) throw new Error(`L'image n° ${id} ne se charge pas.`);
      }
    }));
  }

  hasImage(id: number): boolean {
    return this.images.has(id);
  }

  /** What a scene shows behind (or as) its plan: its clip when it has one, else its still picture, moved by its camera. */
  sceneFrame(scene: { clip?: number | null; image?: number | null; move?: CameraMove } | undefined): ClipFrame | null {
    if (!scene) return null;
    if (scene.clip) return this.frame(scene.clip);
    const img = scene.image ? this.images.get(scene.image) : undefined;
    if (!img || !img.naturalWidth) return null;
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, move: scene.move ?? "push" };
  }

  /** Loads the clips; with `strict`, a clip that does not load is an error (the export), otherwise it is skipped. */
  async load(ids: number[], strict = false): Promise<void> {
    await Promise.all(ids.filter((id) => !this.videos.has(id)).map(async (id) => {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.loop = true;
      video.crossOrigin = "anonymous";
      video.src = this.url(id);
      try {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error(`Le plan n° ${id} ne se charge pas.`)), 30_000);
          video.addEventListener("loadeddata", () => { window.clearTimeout(timer); resolve(); }, { once: true });
          video.addEventListener("error", () => { window.clearTimeout(timer); reject(new Error(`Le plan n° ${id} est illisible.`)); }, { once: true });
        });
        this.videos.set(id, video);
      } catch (error) {
        if (strict) throw error;
      }
    }));
  }

  has(id: number): boolean {
    return this.videos.has(id);
  }

  frame(id: number | null | undefined): ClipFrame | null {
    const video = id ? this.videos.get(id) : undefined;
    if (!video || video.readyState < 2) return null;
    return { source: video, width: video.videoWidth, height: video.videoHeight };
  }

  /** Where the clip should be at `local` seconds into its scene: it loops when the scene is longer. */
  private target(video: HTMLVideoElement, local: number): number {
    const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 6;
    return local % d;
  }

  /** Exact frame, for the export. */
  async seek(id: number, local: number): Promise<void> {
    const video = this.videos.get(id);
    if (!video) return;
    const t = this.target(video, local);
    if (Math.abs(video.currentTime - t) < 0.001 && video.readyState >= 2) return;
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 3000);
      video.addEventListener("seeked", () => { window.clearTimeout(timer); resolve(); }, { once: true });
      video.currentTime = t;
    });
  }

  /** Live playback, for the preview: the scene's clip plays, the others pause. */
  follow(id: number | null | undefined, local: number, playing: boolean): void {
    for (const [key, video] of this.videos) {
      if (key !== id) {
        if (!video.paused) video.pause();
        continue;
      }
      const t = this.target(video, local);
      if (Math.abs(video.currentTime - t) > 0.25) video.currentTime = t;
      if (playing && video.paused) void video.play().catch(() => undefined);
      if (!playing && !video.paused) video.pause();
    }
  }

  dispose(): void {
    for (const video of this.videos.values()) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.videos.clear();
    this.images.clear();
  }
}

/** Where the browser fetches a clip: the admin session, or the render token of the headless render. */
export const clipUrl = (animationId: number, token?: string) => (clipId: number) => `/api/marketing/animations/${animationId}/clips/${clipId}${token ? `?t=${encodeURIComponent(token)}` : ""}`;

/** Where the browser fetches a still picture of the studio: the admin session, or the render token. */
export const imageUrl = (animationId: number, token?: string) => (imageId: number) => `/api/marketing/animations/${animationId}/images/${imageId}${token ? `?t=${encodeURIComponent(token)}` : ""}`;
