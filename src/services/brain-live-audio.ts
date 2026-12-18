import captureUrl from './brain-live-capture.js?url&no-inline';
import { createLiveSocket, type ChatMessage, type ToolCall } from './brain.service';

type ServerEvent =
  | { type: 'ready'; remainingMs: number }
  | { type: 'thinking' }
  | { type: 'listening'; interrupt?: boolean }
  | { type: 'audio'; audio: string }
  | { type: 'ending' | 'notice'; message?: string }
  | { type: 'recap' | 'review'; conversationId: string; message: ChatMessage }
  | { type: 'action'; action: ToolCall };

type Handlers = {
  onEvent: (event: Exclude<ServerEvent, { type: 'audio' }>) => void;
  onSpeaking: () => void;
  onClose: (message?: string) => void;
};

export function openLiveCall(conversationId: string | null, handlers: Handlers) {
  const abort = new AbortController();
  let context: AudioContext | undefined;
  let microphone: MediaStream | undefined;
  let capture: AudioWorkletNode | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let socket: WebSocket | undefined;
  let closing = false;
  let closed = false;
  let ready = false;
  let muted = false;
  let reportedEnding = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let playbackAt = 0;
  const playing = new Set<AudioBufferSourceNode>();

  function stopPlayback() {
    playing.forEach(node => {
      node.stop();
      node.disconnect();
    });
    playing.clear();
    playbackAt = 0;
  }

  function releaseAudio() {
    stopPlayback();
    microphone?.getTracks().forEach(track => track.stop());
    source?.disconnect();
    if (capture) {
      capture.port.onmessage = null;
      capture.port.close();
      capture.disconnect();
    }
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }

  function finish(message?: string) {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    abort.abort();
    releaseAudio();
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    handlers.onClose(message);
  }

  function play(encoded: string) {
    if (closing || !context || context.state !== 'running' || typeof encoded !== 'string') return;
    const binary = atob(encoded);
    if (binary.length % 2 || binary.length > 24000) throw new Error('Unsupported Fish audio.');
    const samples = context.createBuffer(1, binary.length / 2, 24000);
    const pcm = samples.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      const bits = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
      pcm[i] = (bits < 32768 ? bits : bits - 65536) / 32768;
    }
    const now = context.currentTime;
    if (playbackAt - now > 1.25) throw new Error('The audio connection could not keep up.');
    const node = context.createBufferSource();
    node.buffer = samples;
    node.connect(context.destination);
    playbackAt = playbackAt > now ? playbackAt : now + 0.045;
    playing.add(node);
    node.onended = () => {
      playing.delete(node);
      node.disconnect();
    };
    node.start(playbackAt);
    playbackAt += samples.duration;
    handlers.onSpeaking();
  }

  async function start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext || !window.AudioWorkletNode) {
        throw new Error('Live voice is unavailable in this browser. Try Chrome on localhost or continue in Chat.');
      }
      context = new AudioContext({ sampleRate: 24000 });
      if (context.sampleRate !== 24000) throw new Error('This browser does not support the audio format needed for Live.');
      const resume = context.resume();
      // Attach a rejection handler while the browser's permission prompt is open.
      void resume.catch(() => {});
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false
      });
      if (closed) {
        microphone.getTracks().forEach(track => track.stop());
        return;
      }
      await resume;
      await context.audioWorklet.addModule(captureUrl);
      if (closed) return;
      capture = new AudioWorkletNode(context, 'brain-live-capture');
      source = context.createMediaStreamSource(microphone);
      source.connect(capture);
      // The worklet's output stays silent. The connection keeps its input processing active.
      capture.connect(context.destination);
      capture.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
        if (!ready || closing || muted || socket?.readyState !== WebSocket.OPEN) return;
        if (socket.bufferedAmount > 96 * 1024) {
          finish('The microphone connection could not keep up. You can continue in Chat.');
          return;
        }
        socket.send(data);
      };
      microphone.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (!closing && !closed) finish('Microphone access ended. You can continue in Chat.');
      }));
      socket = await createLiveSocket(conversationId, abort.signal);
      if (closed) {
        socket.close();
        return;
      }
      timeout = setTimeout(() => finish('Fish Audio did not connect in time.'), 16_000);
      socket.onmessage = event => {
        try {
          const next = JSON.parse(event.data) as ServerEvent;
          if (closing && ['ready', 'thinking', 'listening', 'audio'].includes(next.type)) return;
          if (next.type === 'ready') {
            clearTimeout(timeout);
            ready = true;
          }
          if (next.type === 'audio') {
            play(next.audio);
            return;
          }
          if (next.type === 'listening' && next.interrupt) stopPlayback();
          if (next.type === 'ending') {
            reportedEnding = true;
            closing = true;
            releaseAudio();
          }
          handlers.onEvent(next);
        } catch {
          finish('The Live connection received unsupported audio. You can continue in Chat.');
        }
      };
      socket.onerror = () => finish('The Live connection failed. Try again or continue in Chat.');
      socket.onclose = () => finish(reportedEnding || closing ? undefined : 'The Live connection closed. You can continue in Chat.');
    } catch (error) {
      if (closed) return;
      const message = error instanceof Error
        ? error.name === 'NotAllowedError'
          ? 'Microphone permission was denied. You can continue in Chat.'
          : error.name === 'NotFoundError' ? 'No microphone is available.' : error.message
        : 'Live could not start. You can continue in Chat.';
      finish(message);
    }
  }

  void start();
  return {
    end() {
      if (closed || closing) return;
      closing = true;
      releaseAudio();
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send('end');
        clearTimeout(timeout);
        timeout = setTimeout(() => finish('Live ended. Check Chat history for a saved recap.'), 6000);
      } else finish();
    },
    setMuted(value: boolean) {
      muted = value;
      microphone?.getAudioTracks().forEach(track => { track.enabled = !value; });
    },
    interrupt() {
      stopPlayback();
      if (ready && socket?.readyState === WebSocket.OPEN) socket.send('interrupt');
    },
    dispose: () => finish()
  };
}
