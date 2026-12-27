import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { registerAacEncoder } from '@mediabunny/aac-encoder';
import { renderSlide } from './art';

// The build embeds the track. Both playback and encoding use the same bytes.
declare const PULSE: string;
declare const NIGHT: string;
const musicBytes = (track: string) => (track === 'night' ? NIGHT : PULSE);
export function soundtrack(track: string) {
  const player = new Audio('data:audio/mpeg;base64,' + musicBytes(track));
  player.loop = true;
  player.volume = 0.44;
  return player;
}

const width = 1080,
  height = 1920,
  seconds = 5,
  rate = 48000;
// Some browsers offer H.264 but no system AAC encoder. The fallback runs in a local Blob worker.
const fps = 30;
let registered = false;
async function selectFormat(sound: boolean, webm: boolean) {
  if (
    !webm &&
    sound &&
    !registered &&
    !(await canEncodeAudio('aac', { sampleRate: rate, numberOfChannels: 2, bitrate: 128000 }))
  ) {
    registerAacEncoder();
    registered = true;
  }

  for (const [video, audio] of [
    ['avc', 'aac'],
    ['vp8', 'opus'],
    ['vp9', 'opus'],
  ] as const) {
    if (webm && video === 'avc') continue;
    if (
      (await canEncodeVideo(video, { width, height, bitrate: 5000000 })) &&
      (!sound ||
        (await canEncodeAudio(audio, { sampleRate: rate, numberOfChannels: 2, bitrate: 128000 })))
    ) {
      return { video, audio, mp4: video === 'avc' };
    }
  }
  throw Error('encoder');
}

async function decodeMusic(track: string) {
  const context = new OfflineAudioContext(2, rate, rate);
  const bytes = Uint8Array.from(atob(musicBytes(track)), (v) => v.charCodeAt(0));
  return context.decodeAudioData(bytes.buffer);
}

// Feed audio in slide-sized blocks so long stories do not require a full PCM copy.
function segment(music: AudioBuffer, index: number, last: boolean) {
  const block = new AudioBuffer({ numberOfChannels: 2, length: seconds * rate, sampleRate: rate });
  for (let ch = 0; ch < 2; ch++) {
    const input = music.getChannelData(Math.min(ch, music.numberOfChannels - 1));
    const output = block.getChannelData(ch);
    for (let i = 0; i < output.length; i++) {
      const fade = last ? Math.min(1, (output.length - i) / rate) : 1;
      output[i] = input[(index * output.length + i) % music.length] * 0.44 * fade;
    }
  }
  return block;
}

export async function saveStory(
  stories: Parameters<typeof renderSlide>[0][],
  period: string | number,
  demo: boolean,
  google: boolean,
  xiaomi: boolean,
  label: string,
  sound: boolean,
  track: string,
  animated: boolean,
  webm: boolean,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  // Two reusable canvases keep memory bounded even for long stories.
  const layers = [document.createElement('canvas'), document.createElement('canvas')];
  const reduce = !animated;
  function paint(ctx: CanvasRenderingContext2D, i: number, progress: number) {
    const t = reduce ? 1 : 1 - (1 - Math.min(1, (progress * seconds) / 0.55)) ** 3;
    const reveal = reduce ? 1 : 1 - (1 - Math.min(1, (progress * seconds) / 1.65)) ** 3;
    const frame = renderSlide(
      stories[i],
      period,
      i,
      demo,
      google,
      xiaomi,
      label,
      reveal,
      layers[i % 2],
      reduce ? 0 : progress,
    );
    if (i) ctx.drawImage(layers[(i + 1) % 2], 0, 0);
    else {
      ctx.fillStyle = google ? '#192333' : '#080809';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalAlpha = t;
    ctx.drawImage(frame, 0, 44 * (1 - t), width, height);
    ctx.globalAlpha = 1;
  }
  const format = await selectFormat(sound, webm).catch(() => null);
  if (!format) {
    const movie = await recordInRealTime(
      stories.length,
      paint,
      sound,
      track,
      webm,
      signal,
      progress,
    );
    signal.throwIfAborted();
    return download(movie, period, demo);
  }
  const music = sound ? await decodeMusic(track) : null;
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const target = new BufferTarget();
  const output = new Output({
    format: format.mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target,
  });
  const video = new CanvasSource(canvas, { codec: format.video, bitrate: 5000000 });
  const audio = music ? new AudioBufferSource({ codec: format.audio, bitrate: 128000 }) : null;
  output.addVideoTrack(video);
  if (audio) output.addAudioTrack(audio);
  await output.start();
  try {
    for (const [i, story] of stories.entries()) {
      signal.throwIfAborted();
      // Supply real frames throughout each five-second slide, including the closing artwork.
      const count = seconds * fps;
      for (let frame = 0; frame < count; frame++) {
        signal.throwIfAborted();
        if (animated || !frame) paint(ctx, i, frame / (count - 1));
        await video.add(i * seconds + frame / fps, 1 / fps, { keyFrame: frame === 0 });
        if (frame % 15 === 0) progress(i + (frame + 1) / count);
      }
      if (audio && music) await audio.add(segment(music, i, i === stories.length - 1));
      progress(i + 1);
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
  signal.throwIfAborted();
  download(
    new Blob([target.buffer!], { type: format.mp4 ? 'video/mp4' : 'video/webm' }),
    period,
    demo,
  );
}

function download(movie: Blob, period: string | number, demo: boolean) {
  const link = document.createElement('a');
  const extension = movie.type.includes('mp4') ? 'mp4' : 'webm';
  const url = URL.createObjectURL(movie);
  link.href = url;
  link.download = 'Health-Wrapped-' + period + (demo ? '-Demo' : '') + '.' + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Some browsers can record a canvas but do not expose WebCodecs audio.
// Record at playback speed there, without requesting a camera or microphone.
async function recordInRealTime(
  slides: number,
  paint: (ctx: CanvasRenderingContext2D, i: number, progress: number) => void,
  sound: boolean,
  track: string,
  webm: boolean,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const stream = canvas.captureStream(24);
  const audio = sound ? new AudioContext() : null;
  let recorder: MediaRecorder | undefined;
  try {
    if (audio) {
      const ready = audio.resume();
      const music = await decodeMusic(track);
      await ready;
      const source = audio.createBufferSource();
      source.buffer = music;
      source.loop = true;
      const output = audio.createMediaStreamDestination();
      const gain = audio.createGain();
      gain.gain.value = 0.44;
      source.connect(gain).connect(output);
      stream.addTrack(output.stream.getAudioTracks()[0]);
      source.start();
    }
    signal.throwIfAborted();
    const mimeType = (
      webm ? ['video/webm'] : ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm']
    ).find((t) => MediaRecorder.isTypeSupported(t));
    if (!mimeType) throw Error('encoder');
    const chunks: Blob[] = [];
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => (recorder!.onstop = () => resolve()));
    recorder.start();
    for (let i = 0; i < slides; i++) {
      const started = performance.now();
      do {
        signal.throwIfAborted();
        if (document.hidden || recorder.state === 'inactive') throw Error('recording');
        const t = Math.min(1, (performance.now() - started) / (seconds * 1000));
        paint(ctx, i, t);
        await new Promise((resolve) => setTimeout(resolve, 1000 / fps));
      } while (performance.now() - started < seconds * 1000);

      progress(i + 1);
    }
    recorder.stop();
    await stopped;
    signal.throwIfAborted();
    if (!chunks.length) throw Error('empty');
    return new Blob(chunks, { type: mimeType });
  } finally {
    if (recorder?.state === 'recording') recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
    await audio?.close();
  }
}
