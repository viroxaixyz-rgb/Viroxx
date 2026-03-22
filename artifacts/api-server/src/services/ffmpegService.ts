import { execFile } from "child_process";
import { promisify } from "util";
import { promises as fs } from "fs";
import path from "path";
import { logger } from "../lib/logger";

const execFileAsync = promisify(execFile);

// FFmpeg wrapper: suppresses verbose warnings (-loglevel error) and raises
// stderr buffer to 256 MB so subtitle glyph-not-found floods never crash.
async function execFfmpeg(args: string[]): Promise<void> {
  const quietArgs = ["-loglevel", "error", ...args];
  await execFileAsync("ffmpeg", quietArgs, { maxBuffer: 256 * 1024 * 1024 });
}

interface RenderOptions {
  script: string;
  format: "shorts" | "long";
  voiceFilePath: string | null;
  clipUrls: string[];
  outputPath: string;
  hasWatermark: boolean;
  isPro?: boolean;
  visualStyle?: string | null;
}

interface RenderImageOptions {
  imagePath: string;
  script: string;
  format: "shorts" | "long";
  voiceFilePath: string | null;
  outputPath: string;
  hasWatermark: boolean;
  isPro?: boolean;
  existingClipPath?: string;
}

interface StyleConfig {
  colorFilter: string;
  subtitleColor: string;
  subtitleOutlineColor: string;
  subtitleBackColor: string;
  gradientColors: [string, string];
}

interface WaveConfig {
  r: string;
  g: string;
  b: string;
}

const STYLE_CONFIGS: Record<string, StyleConfig & { wave: WaveConfig }> = {
  cinematic: {
    colorFilter: "eq=saturation=0.85:contrast=1.05,vignette=PI/4",
    subtitleColor: "&Hffffff",
    subtitleOutlineColor: "&H000000",
    subtitleBackColor: "&H80000000",
    gradientColors: ["0x0a1a5a", "0x1a3a9a"],
    wave: {
      r: "60+60*sin(2*PI*T/10+2*PI*X/700)",
      g: "80+70*sin(2*PI*T/12+2*PI*Y/600+2.09)",
      b: "160+90*sin(2*PI*T/8+2*PI*(X+Y)/800+4.19)",
    },
  },
  minimal: {
    colorFilter: "eq=saturation=0.7:brightness=0.02",
    subtitleColor: "&Hffffff",
    subtitleOutlineColor: "&H40000000",
    subtitleBackColor: "&H00000000",
    gradientColors: ["0x181828", "0x282848"],
    wave: {
      r: "70+50*sin(2*PI*T/14+2*PI*X/800)",
      g: "70+50*sin(2*PI*T/16+2*PI*Y/700+2.09)",
      b: "100+60*sin(2*PI*T/12+2*PI*(X+Y)/900+4.19)",
    },
  },
  documentary: {
    colorFilter: "eq=saturation=0.9:contrast=1.1:gamma=0.95",
    subtitleColor: "&Hf5f5dc",
    subtitleOutlineColor: "&H000000",
    subtitleBackColor: "&H90000000",
    gradientColors: ["0x3a1a00", "0x6a3a00"],
    wave: {
      r: "120+90*sin(2*PI*T/10+2*PI*X/600)",
      g: "70+60*sin(2*PI*T/12+2*PI*Y/500+2.09)",
      b: "20+30*sin(2*PI*T/14+2*PI*(X+Y)/700+4.19)",
    },
  },
  vibrant: {
    colorFilter: "eq=saturation=1.4:brightness=0.03:contrast=1.05",
    subtitleColor: "&H00ffff",
    subtitleOutlineColor: "&H000000",
    subtitleBackColor: "&H80000000",
    gradientColors: ["0x2a0060", "0x500090"],
    wave: {
      r: "120+110*sin(2*PI*T/6+2*PI*X/400)",
      g: "60+80*sin(2*PI*T/8+2*PI*Y/350+2.09)",
      b: "160+90*sin(2*PI*T/10+2*PI*(X+Y)/500+4.19)",
    },
  },
  commercial: {
    colorFilter: "eq=saturation=1.1:contrast=1.08:brightness=0.02",
    subtitleColor: "&Hffffff",
    subtitleOutlineColor: "&H0000ff",
    subtitleBackColor: "&H80000000",
    gradientColors: ["0x002060", "0x0040a0"],
    wave: {
      r: "40+60*sin(2*PI*T/10+2*PI*X/600)",
      g: "100+80*sin(2*PI*T/12+2*PI*Y/500+2.09)",
      b: "180+70*sin(2*PI*T/8+2*PI*(X+Y)/700+4.19)",
    },
  },
};

async function checkFfmpeg(): Promise<boolean> {
  try {
    await execFileAsync("ffmpeg", ["-version"]);
    return true;
  } catch {
    return false;
  }
}

async function downloadFile(url: string, destPath: string): Promise<boolean> {
  try {
    if (url.startsWith("file://")) {
      const localPath = url.slice("file://".length);
      await fs.copyFile(localPath, destPath);
      return true;
    }
    const response = await fetch(url);
    if (!response.ok) return false;
    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(destPath, buffer);
    return true;
  } catch {
    return false;
  }
}

async function createAnimatedBackground(
  outputPath: string,
  format: "shorts" | "long",
  durationSec: number,
  wave: WaveConfig,
  colors: [string, string],
  isPro: boolean,
): Promise<void> {
  const width = format === "shorts" ? (isPro ? 1080 : 720) : (isPro ? 1920 : 1280);
  const height = format === "shorts" ? (isPro ? 1920 : 1280) : (isPro ? 1080 : 720);

  try {
    await execFfmpeg([
      "-f", "lavfi",
      "-i", `nullsrc=s=${width}x${height}:r=30:d=${durationSec}`,
      "-vf", `geq=r='${wave.r}':g='${wave.g}':b='${wave.b}'`,
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-an",
      "-y",
      outputPath,
    ]);
  } catch {
    try {
      await execFfmpeg([
        "-f", "lavfi",
        "-i", `gradients=s=${width}x${height}:nb_colors=2:c0=${colors[0]}:c1=${colors[1]}:duration=${durationSec}:r=30:x0=0:y0=0:x1=${width}:y1=${height}`,
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-an",
        "-y",
        outputPath,
      ]);
    } catch {
      await execFfmpeg([
        "-f", "lavfi",
        "-i", `color=c=${colors[0]}:size=${width}x${height}:duration=${durationSec}:rate=30`,
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-an",
        "-y",
        outputPath,
      ]);
    }
  }
}

const DEFAULT_WAVE: WaveConfig = {
  r: "60+60*sin(2*PI*T/10+2*PI*X/700)",
  g: "80+70*sin(2*PI*T/12+2*PI*Y/600+2.09)",
  b: "160+90*sin(2*PI*T/8+2*PI*(X+Y)/800+4.19)",
};

async function createPlaceholderVideo(
  outputPath: string,
  format: "shorts" | "long",
  durationSec: number = 5,
  wave: WaveConfig = DEFAULT_WAVE,
  colors: [string, string] = ["0x0a1a5a", "0x1a3a9a"],
  isPro: boolean = false,
): Promise<void> {
  await createAnimatedBackground(outputPath, format, durationSec, wave, colors, isPro);
}

async function getAudioDuration(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error",
      "-show_entries", "format=duration",
      "-of", "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const duration = parseFloat(stdout.trim());
    return isNaN(duration) ? null : duration;
  } catch {
    return null;
  }
}

function generateSrtSubtitles(
  script: string,
  totalDuration: number,
  voiceDuration?: number | null,
): string {
  const words = script.trim().split(/\s+/);
  if (words.length === 0) return "";

  const wordsPerLine = 5;
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerLine) {
    chunks.push(words.slice(i, i + wordsPerLine).join(" "));
  }

  if (chunks.length === 0) return "";

  // Use actual voice duration for timing; fall back to word-count estimate
  // (average ~2.8 words/sec natural speech pace)
  const speechDuration =
    voiceDuration != null
      ? voiceDuration
      : Math.min(totalDuration, words.length / 2.8);

  // Time each chunk proportionally by word count
  const chunkWordCounts = chunks.map((c) => c.split(/\s+/).length);
  const totalWords = chunkWordCounts.reduce((a, b) => a + b, 0);

  let srt = "";
  let cursor = 0;

  for (let i = 0; i < chunks.length; i++) {
    const chunkDuration = (chunkWordCounts[i] / totalWords) * speechDuration;
    const startSec = cursor;
    const endSec = cursor + chunkDuration;
    srt += `${i + 1}\n`;
    srt += `${formatSrtTime(startSec)} --> ${formatSrtTime(endSec)}\n`;
    srt += `${chunks[i]}\n\n`;
    cursor = endSec;
  }

  return srt;
}

function formatSrtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

async function generateAmbientBgm(outputPath: string, durationSec: number): Promise<string> {
  await execFfmpeg([
    "-f", "lavfi",
    "-i", `sine=frequency=196:sample_rate=44100`,
    "-f", "lavfi",
    "-i", `sine=frequency=261:sample_rate=44100`,
    "-f", "lavfi",
    "-i", `sine=frequency=329:sample_rate=44100`,
    "-filter_complex", "[0:a]volume=0.4[a0];[1:a]volume=0.25[a1];[2:a]volume=0.2[a2];[a0][a1][a2]amix=inputs=3:duration=longest,lowpass=f=600,volume=0.18",
    "-t", String(durationSec),
    "-c:a", "aac",
    "-b:a", "64k",
    "-y",
    outputPath,
  ]);
  return outputPath;
}

export async function renderImageVideo(options: RenderImageOptions): Promise<{
  outputPath: string;
  durationSeconds: number;
}> {
  const { imagePath, script, format, voiceFilePath, outputPath, hasWatermark, isPro, existingClipPath } = options;

  const hasFfmpeg = await checkFfmpeg();
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  if (!hasFfmpeg) {
    logger.warn("FFmpeg not available, creating placeholder");
    await fs.writeFile(outputPath, Buffer.alloc(1024));
    return { outputPath, durationSeconds: format === "shorts" ? 45 : 300 };
  }

  const tmpDir = path.join(path.dirname(outputPath), "tmp_img_" + Date.now());
  await fs.mkdir(tmpDir, { recursive: true });

  try {
    const width = format === "shorts" ? (isPro ? 1080 : 720) : (isPro ? 1920 : 1280);
    const height = format === "shorts" ? (isPro ? 1920 : 1280) : (isPro ? 1080 : 720);
    const targetDuration = format === "shorts" ? 45 : (isPro ? 300 : 180);

    let processedImage: string;

    if (existingClipPath) {
      processedImage = path.join(tmpDir, "scaled_runway.mp4");
      await execFfmpeg([
        "-stream_loop", "-1",
        "-i", existingClipPath,
        "-t", String(targetDuration),
        "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`,
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-an",
        "-y",
        processedImage,
      ]);
    } else {
      const kenBurnsFilter =
        `scale=iw*1.15:ih*1.15,` +
        `zoompan=z='if(lte(zoom,1.0),1.05,max(1.001,zoom-0.0008))':` +
        `x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
        `d=${targetDuration * 30}:s=${width}x${height}:fps=30`;

      processedImage = path.join(tmpDir, "ken_burns.mp4");
      await execFfmpeg([
        "-loop", "1",
        "-i", imagePath,
        "-vf", kenBurnsFilter,
        "-t", String(targetDuration),
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-an",
        "-y",
        processedImage,
      ]);
    }

    const voiceDuration = voiceFilePath ? await getAudioDuration(voiceFilePath) : null;
    logger.info({ voiceDuration }, "Voice duration for subtitle sync");

    const srtPath = path.join(tmpDir, "subtitles.srt");
    const srtContent = generateSrtSubtitles(script, targetDuration, voiceDuration);
    await fs.writeFile(srtPath, srtContent);

    const safeSrtPath = srtPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    const subtitleFilter = `subtitles='${safeSrtPath}':force_style='FontSize=${format === "shorts" ? 14 : 11},Bold=1,PrimaryColour=&Hffffff,OutlineColour=&H000000,BackColour=&H80000000,BorderStyle=3,Outline=2,Shadow=1,Alignment=2,MarginV=50'`;

    let vfFilter = `eq=saturation=0.85:contrast=1.05,vignette=PI/4,${subtitleFilter}`;
    if (hasWatermark) {
      vfFilter += `,drawtext=text='Virox AI':fontcolor=white@0.5:fontsize=28:x=20:y=20`;
    }

    const ffmpegArgs: string[] = ["-i", processedImage];

    const bgmPath = path.join(tmpDir, "bgm.aac");
    let hasBgm = false;

    if (voiceFilePath) {
      ffmpegArgs.push("-i", voiceFilePath);
    }

    try {
      await generateAmbientBgm(bgmPath, targetDuration);
      ffmpegArgs.push("-i", bgmPath);
      hasBgm = true;
    } catch (err) {
      logger.warn({ err }, "BGM generation failed, skipping");
    }

    const crf = isPro ? "18" : "23";
    const preset = isPro ? "slow" : "medium";

    ffmpegArgs.push(
      "-vf", vfFilter,
      "-c:v", "libx264",
      "-preset", preset,
      "-crf", crf,
    );

    if (voiceFilePath && hasBgm) {
      const voiceIdx = 1;
      const bgmIdx = 2;
      ffmpegArgs.push(
        "-filter_complex", `[${voiceIdx}:a]volume=1.0[voice];[${bgmIdx}:a]volume=0.15[bgm];[voice][bgm]amix=inputs=2:duration=shortest[aout]`,
        "-map", "0:v",
        "-map", "[aout]",
        "-c:a", "aac",
        "-b:a", "128k",
        "-shortest",
      );
    } else if (voiceFilePath) {
      ffmpegArgs.push("-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "128k", "-shortest");
    } else if (hasBgm) {
      ffmpegArgs.push("-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "64k");
    } else {
      ffmpegArgs.push("-an");
    }

    ffmpegArgs.push("-t", String(targetDuration), "-y", outputPath);

    await execFfmpeg(ffmpegArgs);

    const stat = await fs.stat(outputPath);
    const durationSeconds = stat.size > 0 ? targetDuration : 0;
    return { outputPath, durationSeconds };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

export async function renderVideo(options: RenderOptions): Promise<{
  outputPath: string;
  durationSeconds: number;
}> {
  const { script, format, voiceFilePath, clipUrls, outputPath, hasWatermark, isPro, visualStyle } = options;
  const styleKey = visualStyle ?? "cinematic";
  const styleConfig = STYLE_CONFIGS[styleKey] ?? STYLE_CONFIGS.cinematic;

  const hasFfmpeg = await checkFfmpeg();
  if (!hasFfmpeg) {
    logger.warn("FFmpeg not available, creating mock video");
    const durationSec = format === "shorts" ? 45 : (isPro ? 600 : 300);
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, Buffer.alloc(1024));
    return { outputPath, durationSeconds: durationSec };
  }

  const tmpDir = path.join(path.dirname(outputPath), "tmp_" + Date.now());
  await fs.mkdir(tmpDir, { recursive: true });
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  try {
    const width = format === "shorts" ? (isPro ? 1080 : 720) : (isPro ? 1920 : 1280);
    const height = format === "shorts" ? (isPro ? 1920 : 1280) : (isPro ? 1080 : 720);
    const targetDuration = format === "shorts" ? 45 : (isPro ? 600 : 300);

    const localClips: string[] = [];
    for (let i = 0; i < Math.min(clipUrls.length, 5); i++) {
      const clipPath = path.join(tmpDir, `clip_${i}.mp4`);
      const ok = await downloadFile(clipUrls[i], clipPath);
      if (ok) localClips.push(clipPath);
    }

    let videoInputArgs: string[];

    if (localClips.length === 0) {
      throw new Error("No video clips available to render. Please ensure Runway AI generated clips successfully.");
    } else {
      const clipDuration = Math.ceil(targetDuration / localClips.length);
      const processedClips: string[] = [];

      for (let i = 0; i < localClips.length; i++) {
        const processed = path.join(tmpDir, `processed_${i}.mp4`);
        await execFfmpeg([
          "-i", localClips[i],
          "-t", String(clipDuration),
          "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`,
          "-c:v", "libx264",
          "-preset", "ultrafast",
          "-an",
          "-y",
          processed,
        ]);
        processedClips.push(processed);
      }

      const concatFile = path.join(tmpDir, "concat.txt");
      const concatContent = processedClips.map((p) => `file '${p}'`).join("\n");
      await fs.writeFile(concatFile, concatContent);

      const concatenated = path.join(tmpDir, "concatenated.mp4");
      await execFfmpeg([
        "-f", "concat",
        "-safe", "0",
        "-i", concatFile,
        "-t", String(targetDuration),
        "-c", "copy",
        "-y",
        concatenated,
      ]);

      videoInputArgs = ["-i", concatenated];
    }

    const voiceDuration = voiceFilePath ? await getAudioDuration(voiceFilePath) : null;
    logger.info({ voiceDuration }, "Voice duration for subtitle sync");

    const srtPath = path.join(tmpDir, "subtitles.srt");
    const srtContent = generateSrtSubtitles(script, targetDuration, voiceDuration);
    await fs.writeFile(srtPath, srtContent);

    const safeSrtPath = srtPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    const subtitleFilter = `subtitles='${safeSrtPath}':force_style='FontSize=${format === "shorts" ? 14 : 11},Bold=1,PrimaryColour=${styleConfig.subtitleColor},OutlineColour=${styleConfig.subtitleOutlineColor},BackColour=${styleConfig.subtitleBackColor},BorderStyle=3,Outline=2,Shadow=1,Alignment=2,MarginV=50'`;

    let vfFilter = `${styleConfig.colorFilter},${subtitleFilter}`;
    if (hasWatermark) {
      vfFilter += `,drawtext=text='Virox AI':fontcolor=white@0.5:fontsize=28:x=20:y=20`;
    }

    const ffmpegArgs: string[] = [
      ...videoInputArgs,
    ];

    const bgmPath = path.join(tmpDir, "bgm.aac");
    let hasBgm = false;

    if (voiceFilePath) {
      ffmpegArgs.push("-i", voiceFilePath);
    }

    try {
      await generateAmbientBgm(bgmPath, targetDuration);
      ffmpegArgs.push("-i", bgmPath);
      hasBgm = true;
    } catch (err) {
      logger.warn({ err }, "BGM generation failed, skipping");
    }

    const crf = isPro ? "18" : "23";
    const preset = isPro ? "slow" : "medium";

    ffmpegArgs.push(
      "-vf", vfFilter,
      "-c:v", "libx264",
      "-preset", preset,
      "-crf", crf,
    );

    if (voiceFilePath && hasBgm) {
      const voiceIdx = 1;
      const bgmIdx = 2;
      ffmpegArgs.push(
        "-filter_complex", `[${voiceIdx}:a]volume=1.0[voice];[${bgmIdx}:a]volume=0.15[bgm];[voice][bgm]amix=inputs=2:duration=shortest[aout]`,
        "-map", "0:v",
        "-map", "[aout]",
        "-c:a", "aac",
        "-b:a", "128k",
        "-shortest",
      );
    } else if (voiceFilePath) {
      ffmpegArgs.push("-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "128k", "-shortest");
    } else if (hasBgm) {
      ffmpegArgs.push("-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "64k");
    } else {
      ffmpegArgs.push("-an");
    }

    ffmpegArgs.push("-t", String(targetDuration), "-y", outputPath);

    await execFfmpeg(ffmpegArgs);

    const stat = await fs.stat(outputPath);
    const durationSeconds = stat.size > 0 ? targetDuration : 0;

    return { outputPath, durationSeconds };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}
