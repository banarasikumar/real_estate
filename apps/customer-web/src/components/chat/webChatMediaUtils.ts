import {
  ChatAttachmentType,
  CHAT_ATTACHMENT_LIMITS,
  validateChatAttachment,
  normalizeWaveform,
} from '@repo/api';

export interface StagedWebAttachment {
  localId: string;
  type: ChatAttachmentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  localUrl: string;
  thumbnailLocalUrl?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  waveform?: number[];
  blob: Blob;
  thumbnailBlob?: Blob;
}

const loadImageElement = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode image canvas'));
      },
      mimeType,
      quality
    );
  });

const drawResizedCanvas = (
  img: HTMLImageElement,
  maxEdge: number
): { canvas: HTMLCanvasElement; width: number; height: number } => {
  const origW = img.naturalWidth || img.width || 1;
  const origH = img.naturalHeight || img.height || 1;
  const longest = Math.max(origW, origH);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.max(1, Math.round(origW * scale));
  const height = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, width, height };
};

export const compressWebImage = async (file: File): Promise<StagedWebAttachment> => {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(sourceUrl);
    const main = drawResizedCanvas(img, 1600);
    const thumb = drawResizedCanvas(img, 360);

    const mainBlob = await canvasToBlob(main.canvas, 'image/jpeg', 0.8);
    const thumbBlob = await canvasToBlob(thumb.canvas, 'image/jpeg', 0.7);

    const validation = validateChatAttachment('IMAGE', 'image/jpeg', mainBlob.size);
    if (!validation.valid) {
      throw new Error(validation.error || 'Image exceeds size limit.');
    }

    const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
    const fileName = `${baseName}.jpg`;

    return {
      localId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'IMAGE',
      fileName,
      mimeType: 'image/jpeg',
      sizeBytes: mainBlob.size,
      localUrl: URL.createObjectURL(mainBlob),
      thumbnailLocalUrl: URL.createObjectURL(thumbBlob),
      width: main.width,
      height: main.height,
      blob: mainBlob,
      thumbnailBlob: thumbBlob,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
};

const EXT_TO_DOC_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export const stageWebDocument = async (file: File): Promise<StagedWebAttachment> => {
  const extMatch = (file.name || '').match(/\.([A-Za-z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  const mimeType = file.type || EXT_TO_DOC_MIME[ext] || '';

  const validation = validateChatAttachment('DOCUMENT', mimeType, file.size);
  if (!validation.valid) {
    throw new Error(validation.error || 'Unsupported document file.');
  }

  return {
    localId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'DOCUMENT',
    fileName: file.name || `document.${ext || 'pdf'}`,
    mimeType,
    sizeBytes: file.size,
    localUrl: URL.createObjectURL(file),
    blob: file,
  };
};

export const revokeStagedWebAttachmentUrls = (items: StagedWebAttachment[]) => {
  for (const item of items) {
    if (item.localUrl?.startsWith('blob:')) URL.revokeObjectURL(item.localUrl);
    if (item.thumbnailLocalUrl?.startsWith('blob:')) URL.revokeObjectURL(item.thumbnailLocalUrl);
  }
};

const encodeWav16kMono = (chunks: Float32Array[], inputSampleRate: number): Blob => {
  let totalInputSamples = 0;
  for (const chunk of chunks) totalInputSamples += chunk.length;

  const targetSampleRate = 16000;
  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.floor(totalInputSamples / ratio));
  const merged = new Float32Array(totalInputSamples);

  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const downsampled = new Int16Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(totalInputSamples, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let acc = 0;
    for (let j = start; j < end; j++) {
      acc += merged[j];
    }
    const avg = acc / Math.max(1, end - start);
    const s = Math.max(-1, Math.min(1, avg));
    downsampled[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const dataByteLength = downsampled.length * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let byteOffset = 44;
  for (let i = 0; i < downsampled.length; i++) {
    view.setInt16(byteOffset, downsampled[i], true);
    byteOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
};

export interface WebVoiceRecorderCallbacks {
  onLevel?: (level: number, durationMs: number) => void;
  onMaxDurationReached?: () => void;
}

export class WebVoiceRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaChunks: BlobPart[] = [];
  private pcmChunks: Float32Array[] = [];
  private scriptNode: ScriptProcessorNode | null = null;
  private useMediaRecorderMp4 = false;
  private samples: number[] = [];
  private startedAt = 0;
  private timerId: number | null = null;
  private callbacks: WebVoiceRecorderCallbacks;

  constructor(callbacks: WebVoiceRecorderCallbacks = {}) {
    this.callbacks = callbacks;
  }

  async start(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser.');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioCtx = new AudioCtx();
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    const source = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);

    this.useMediaRecorderMp4 =
      typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4');

    this.mediaChunks = [];
    this.pcmChunks = [];
    this.samples = [];
    this.startedAt = Date.now();

    if (this.useMediaRecorderMp4) {
      this.mediaRecorder = new MediaRecorder(this.stream, { mimeType: 'audio/mp4' });
      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.mediaChunks.push(ev.data);
        }
      };
      this.mediaRecorder.start(200);
    } else {
      // Fallback to 16kHz mono WAV PCM capture for browsers without audio/mp4 (e.g. Firefox)
      // so recordings remain 100% playable on iOS expo-audio & Android.
      this.scriptNode = this.audioCtx.createScriptProcessor(4096, 1, 1);
      const silentGain = this.audioCtx.createGain();
      silentGain.gain.value = 0;
      this.scriptNode.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        this.pcmChunks.push(new Float32Array(input));
      };
      source.connect(this.scriptNode);
      this.scriptNode.connect(silentGain);
      silentGain.connect(this.audioCtx.destination);
    }

    const timeDomain = new Uint8Array(this.analyser.frequencyBinCount);
    this.timerId = window.setInterval(() => {
      const durationMs = Date.now() - this.startedAt;
      let level = 0.15;
      if (this.analyser) {
        this.analyser.getByteTimeDomainData(timeDomain);
        let sumSq = 0;
        for (let i = 0; i < timeDomain.length; i++) {
          const norm = (timeDomain[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / timeDomain.length);
        level = Math.min(1, Math.max(0.12, rms * 4.5));
      }
      this.samples.push(level);
      this.callbacks.onLevel?.(level, durationMs);

      if (durationMs >= CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS) {
        this.callbacks.onMaxDurationReached?.();
      }
    }, 100);
  }

  private cleanup() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.scriptNode) {
      this.scriptNode.disconnect();
      this.scriptNode.onaudioprocess = null;
      this.scriptNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    this.analyser = null;
    this.mediaRecorder = null;
  }

  cancel() {
    try {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    } catch {
      // ignore stop errors on cancel
    }
    this.cleanup();
  }

  async stop(): Promise<StagedWebAttachment> {
    const durationMs = Math.max(400, Date.now() - this.startedAt);
    const waveform = normalizeWaveform(this.samples, 28);

    if (this.useMediaRecorderMp4 && this.mediaRecorder) {
      const recorder = this.mediaRecorder;
      const blob = await new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(this.mediaChunks, { type: 'audio/mp4' }));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          resolve(new Blob(this.mediaChunks, { type: 'audio/mp4' }));
        }
      });
      this.cleanup();

      const validation = validateChatAttachment('AUDIO', 'audio/mp4', blob.size, durationMs);
      if (!validation.valid) {
        throw new Error(validation.error || 'Voice note exceeds limits.');
      }

      return {
        localId: `local_${Date.now()}`,
        type: 'AUDIO',
        fileName: `voice_${Date.now()}.m4a`,
        mimeType: 'audio/mp4',
        sizeBytes: blob.size,
        localUrl: URL.createObjectURL(blob),
        durationMs,
        waveform,
        blob,
      };
    }

    const sampleRate = this.audioCtx?.sampleRate || 44100;
    const chunks = [...this.pcmChunks];
    this.cleanup();

    const wavBlob = encodeWav16kMono(chunks, sampleRate);
    const validation = validateChatAttachment('AUDIO', 'audio/wav', wavBlob.size, durationMs);
    if (!validation.valid) {
      throw new Error(validation.error || 'Voice note exceeds limits.');
    }

    return {
      localId: `local_${Date.now()}`,
      type: 'AUDIO',
      fileName: `voice_${Date.now()}.wav`,
      mimeType: 'audio/wav',
      sizeBytes: wavBlob.size,
      localUrl: URL.createObjectURL(wavBlob),
      durationMs,
      waveform,
      blob: wavBlob,
    };
  }
}
