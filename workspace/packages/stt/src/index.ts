/**
 * @repo/stt
 * =========
 * Speech-to-text provider abstraction. MVP uses the browser Web Speech API
 * (client-side); cloud transcription (Deepgram/Whisper) lands later.
 */

export interface TranscriptionResult {
  text: string;
  confidence: number; // 0–1
  durationSeconds: number;
}

export interface SttProvider {
  readonly name: string;
  /** Transcribes audio identified by a storage key (S3 URL). */
  transcribe(audioUrl: string, language?: string): Promise<TranscriptionResult>;
}

export class NoopSttProvider implements SttProvider {
  readonly name = 'noop';

  async transcribe(audioUrl: string): Promise<TranscriptionResult> {
    throw new Error(`[stt:noop] provider not configured; cannot transcribe ${audioUrl}`);
  }
}
