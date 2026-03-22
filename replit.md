# Virox AI Studio

## Overview

**Virox AI** — a full-stack AI Studio web app with 13 tools across 4 categories (Video×6, Image×3, Music×4, Chat×1). Dark higgsfield.ai aesthetic. Credits-based monetization with 100 free welcome credits, per-tool deductions, credit packs, and a Pro plan ($29/mo unlimited). AI Chat branded "Rari" (powered by Gemini 2.5 Flash, free). Auth via email+password with OTP email verification + forgot-password flow. "Made by Gantavya & Team" in footer.

pnpm workspace monorepo using TypeScript.

## 13 Tools & Provider Status

### Video (6)
| Tool | Backend | Provider |
|------|---------|----------|
| Text to Video | videoGenerationService.ts | Replicate (Wan2.1→minimax→luma) + Runway fallback |
| Image to Video | imageToVideoService.ts | Runway + Ken Burns FFmpeg fallback (always works) |
| Speech to Video | studio.ts `/speech-to-video` | FFmpeg only — always free |
| Video Editing | studio.ts `/video-edit` | FFmpeg only (trim/crop/resize) — always free |
| Video to Video | studio.ts `/video-to-video` | FFmpeg style filters (cinematic/vintage/dramatic/noir/vibrant/dreamy) — free |
| Lip Sync | LipSync.tsx | "Coming Soon" placeholder |

### Image (3)
| Tool | Backend | Provider |
|------|---------|----------|
| Text to Image | imageService.ts + /images route | Stable Horde (free) → Gemini image fallback |
| Image to Image | studio.ts `/image-to-image` | KIE.AI → Stable Horde img2img fallback |
| Image Editing | studio.ts `/image-edit` | KIE.AI → Stable Horde img2img fallback |

### Music (4)
| Tool | Backend | Provider |
|------|---------|----------|
| Text to Speech | studio.ts `/tts` | KIE.AI → ElevenLabs → Gemini TTS fallback |
| Speech to Text | studio.ts `/transcribe` | KIE.AI → Gemini transcription fallback |
| Voice Changer | studio.ts `/audio-effects` | FFmpeg filters — always free |
| Text to Music | studio.ts `/text-to-music` | Replicate MusicGen (meta/musicgen) |

### Chat (1)
| Tool | Backend | Provider |
|------|---------|----------|
| Rari AI Chat | chatService.ts | Gemini 2.5 Flash — always free |

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + Framer Motion
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Email + Password with OTP (smtp.gmail.com), JWT sessions
- **Payments**: Credit packs + Pro plan ($29/mo), manual or Stripe
- **Build**: tsx (API dev), Vite (frontend)

## Structure

```text
workspace/
├── artifacts/
│   ├── ai-video-studio/    # React + Vite frontend (deployed at /)
│   │   └── src/pages/
│   │       ├── video/      # TextToVideo, ImageToVideo, SpeechToVideo, VideoEdit, VideoToVideo, LipSync
│   │       ├── image/      # TextToImage, ImageToImage, ImageEditing
│   │       ├── music/      # TextToSpeech, SpeechToText, AudioToAudio, TextToMusic
│   │       └── chat/       # Chat (Rari)
│   ├── admin/              # React + Vite admin panel (deployed at /admin/)
│   └── api-server/         # Express API server (deployed at /api)
│       └── src/
│           ├── routes/     # studio.ts (13 tools), videos.ts, images.ts, auth.ts
│           └── services/   # videoGenerationService, imageService, voiceService, chatService, etc.
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
```

## Key API Endpoints (studio.ts)

- `POST /api/tts` — Text to Speech (KIE.AI → ElevenLabs → Gemini)
- `POST /api/transcribe` — Speech to Text (KIE.AI → Gemini)
- `POST /api/chat` — Rari AI Chat (Gemini 2.5 Flash)
- `POST /api/video-edit` — Video Editing (FFmpeg)
- `POST /api/speech-to-video` — Speech to Video (FFmpeg)
- `POST /api/audio-effects` — Voice Changer (FFmpeg)
- `POST /api/image-to-image` — Image to Image (KIE.AI → Stable Horde img2img)
- `POST /api/image-edit` — Image Editing (KIE.AI → Stable Horde img2img)
- `POST /api/video-to-video` — Video to Video (FFmpeg style filters)
- `POST /api/text-to-music` — Text to Music (Replicate MusicGen)
- `POST /api/images` — Text to Image (Stable Horde → Gemini)
- `POST /api/videos` — Text to Video (Replicate cascade → Runway)
- `POST /api/images/image-to-video` — Image to Video (Runway → Ken Burns)

## Environment Variables

| Variable | Required For |
|---|---|
| `GEMINI_API_KEY` | Chat (Rari), STT fallback, TTS fallback, text-to-image fallback |
| `KIE_AI_API_KEY` | TTS, STT, Image-to-Image, Image-Edit |
| `ELEVENLABS_API_KEY` | TTS (secondary) |
| `REPLICATE_API_KEY` | Text-to-Video, Text-to-Music |
| `RUNWAY_API_KEY` | Image-to-Video (primary), Text-to-Video (secondary) |
| `FAL_AI_API_KEY` | Video generation (tertiary) |
| `OPENAI_API_KEY` | Image editing (deprecated, KIE used instead) |
| `PEXELS_API_KEY` | Stock footage for Text-to-Video |
| `DEFAULT_OBJECT_STORAGE_BUCKET_ID` | Media storage |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Email auth OTP |
| `ADMIN_JWT_SECRET` | Admin panel login |
| `ADMIN_EMAILS` | Admin panel access control |

## Credits System

- 100 free welcome credits on first use
- Per-tool costs: text-to-video=20, image-to-video=10, speech-to-video=10, video-editing=5, video-to-video=10, text-to-image=3, image-to-image=5, image-editing=5, text-to-speech=3, speech-to-text=2, audio-effects=3, text-to-music=5
- Chat (Rari) is always free
- Credits refunded on provider failure
- Pro plan = $29/mo unlimited

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` with `composite: true`. Run `pnpm run typecheck` from root to build all references.

## Root Scripts

- `pnpm run build` — typecheck + build all packages
- `pnpm run typecheck` — `tsc --build --emitDeclarationOnly`
- `pnpm --filter @workspace/db run push` — push DB schema changes
