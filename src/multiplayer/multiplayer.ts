import type { CharacterColors, CharacterStyle } from '../player/character';

export interface NetPlayerState {
  title?: string;
  name: string;
  x: number;
  y: number;
  z: number;
  facing: number;
  camYaw: number;
  bike: boolean;
  seated?: boolean;
  speed: number;
  colors: CharacterColors;
  style: CharacterStyle;
}

export type MultiplayerStatus =
  | 'idle' | 'hosting' | 'joining' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface MultiplayerCallbacks {
  onStatus?: (status: MultiplayerStatus, detail?: string) => void;
  onRemoteState?: (state: NetPlayerState) => void;
  onConnected?: (remoteName: string) => void;
  onDisconnected?: (detail: string) => void;
}

interface SignalPayload {
  v: number;
  kind: 'offer' | 'answer';
  name: string;
  sdp: RTCSessionDescriptionInit;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function b64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** Compact invite codes: gzip + base64 when the browser supports it. */
async function packSignal(payload: SignalPayload): Promise<string> {
  const json = JSON.stringify(payload);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
      const buffer = await new Response(stream).arrayBuffer();
      return 'SNU1G' + bytesToB64(new Uint8Array(buffer));
    } catch {
      // Fall through to the plain encoding.
    }
  }
  return 'SNU1J' + bytesToB64(new TextEncoder().encode(json));
}

async function unpackSignal(code: string): Promise<SignalPayload> {
  const text = code.trim().replace(/\s+/g, '');
  if (!text) throw new Error('Paste an invite code first.');
  try {
    if (text.startsWith('SNU1G')) {
      if (typeof DecompressionStream === 'undefined') throw new Error('unsupported');
      const stream = new Blob([b64ToBytes(text.slice(5)) as unknown as BlobPart])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(stream).text()) as SignalPayload;
    }
    if (text.startsWith('SNU1J')) {
      const bytes = b64ToBytes(text.slice(5));
      return JSON.parse(new TextDecoder().decode(bytes)) as SignalPayload;
    }
  } catch {
    // Report a clear message below.
  }
  throw new Error('This is not a valid SNU Simulator invite code.');
}

/**
 * Invite-only peer-to-peer session using WebRTC data channels. The host and
 * guest exchange two short codes by hand. There is no account, server or
 * database, so the session is private to the two people who share the code.
 */
export class MultiplayerSession {
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private readonly callbacks: MultiplayerCallbacks;
  private localName = 'Student';
  private remoteName = 'Friend';
  private lastSeen = 0;
  private pingTimer: number | null = null;
  private pendingState: NetPlayerState | null = null;
  private lastSend = 0;
  status: MultiplayerStatus = 'idle';

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  get connected(): boolean {
    return this.status === 'connected' && this.channel?.readyState === 'open';
  }

  get peerName(): string {
    return this.remoteName;
  }

  private setStatus(status: MultiplayerStatus, detail?: string): void {
    this.status = status;
    this.callbacks.onStatus?.(status, detail);
  }

  private createPeer(): RTCPeerConnection {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.handleLost('Connection lost');
      } else if (pc.connectionState === 'disconnected') {
        this.handleLost('The other player disconnected');
      }
    };
    return pc;
  }

  private async waitForIce(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise<void>((resolve) => {
      const finish = (): void => {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', check);
        resolve();
      };
      const check = (): void => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      const timer = window.setTimeout(finish, 2200);
      pc.addEventListener('icegatheringstatechange', check);
      check();
    });
  }

  private attachChannel(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.onopen = () => {
      this.lastSeen = Date.now();
      this.rawSend({ t: 'hello', name: this.localName });
      this.setStatus('connected');
      this.callbacks.onConnected?.(this.remoteName);
      this.startHeartbeat();
      this.flush();
    };
    channel.onmessage = (event: MessageEvent) => {
      this.lastSeen = Date.now();
      try {
        const message = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (message.t === 'state' && message.data) {
          if (typeof message.name === 'string') this.remoteName = message.name;
          this.callbacks.onRemoteState?.(message.data as NetPlayerState);
        } else if (message.t === 'hello' && typeof message.name === 'string') {
          this.remoteName = message.name;
        } else if (message.t === 'ping') {
          this.rawSend({ t: 'pong' });
        } else if (message.t === 'bye') {
          this.handleLost('The other player left');
        }
      } catch {
        // Ignore malformed messages.
      }
    };
    channel.onclose = () => this.handleLost('The other player left');
    channel.onerror = () => {
      // The close event handles the visible state.
    };
  }

  private startHeartbeat(): void {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (!this.channel || this.channel.readyState !== 'open') return;
      if (Date.now() - this.lastSeen > 9000) {
        this.handleLost('Connection timed out');
        return;
      }
      this.rawSend({ t: 'ping', ts: Date.now() });
    }, 2000);
  }

  private rawSend(message: Record<string, unknown>): void {
    try {
      if (this.channel && this.channel.readyState === 'open') this.channel.send(JSON.stringify(message));
    } catch {
      // A closing channel just drops the message.
    }
  }

  async host(name: string): Promise<string> {
    this.leave();
    this.localName = name.trim().slice(0, 24) || 'Student';
    const pc = this.createPeer();
    this.pc = pc;
    this.setStatus('hosting', 'Waiting for your friend to paste the reply code.');
    const channel = pc.createDataChannel('snu', { ordered: true });
    this.attachChannel(channel);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitForIce(pc);
    return packSignal({ v: 1, kind: 'offer', name: this.localName, sdp: pc.localDescription!.toJSON() });
  }

  async acceptAnswer(code: string, name?: string): Promise<void> {
    if (!this.pc) throw new Error('Create an invite code first.');
    if (name) this.localName = name.trim().slice(0, 24) || this.localName;
    const payload = await unpackSignal(code);
    if (payload.kind !== 'answer') throw new Error('That is an invite code. Paste the reply code from your friend.');
    this.remoteName = payload.name || 'Friend';
    // Set the connecting label before awaiting, so it cannot overwrite the
    // connected status if the data channel opens during negotiation.
    this.setStatus('connecting', 'Connecting to ' + this.remoteName + '…');
    try {
      await this.pc.setRemoteDescription(payload.sdp);
    } catch (error) {
      this.setStatus('error', 'Could not use that reply code. Ask your friend to copy it again.');
      throw error;
    }
  }

  async join(inviteCode: string, name: string): Promise<string> {
    this.leave();
    this.localName = name.trim().slice(0, 24) || 'Student';
    const payload = await unpackSignal(inviteCode);
    if (payload.kind !== 'offer') {
      throw new Error('That is a reply code. Ask your friend for the invite code.');
    }
    this.remoteName = payload.name || 'Host';
    const pc = this.createPeer();
    this.pc = pc;
    pc.ondatachannel = (event) => this.attachChannel(event.channel);
    await pc.setRemoteDescription(payload.sdp);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitForIce(pc);
    this.setStatus('connecting', 'Give the reply code to ' + this.remoteName + '.');
    return packSignal({ v: 1, kind: 'answer', name: this.localName, sdp: pc.localDescription!.toJSON() });
  }

  sendState(state: NetPlayerState): void {
    this.pendingState = state;
    const now = Date.now();
    if (now - this.lastSend < 90) return;
    this.lastSend = now;
    this.flush();
  }

  private flush(): void {
    if (!this.channel || this.channel.readyState !== 'open' || !this.pendingState) return;
    this.rawSend({ t: 'state', name: this.localName, data: this.pendingState });
  }

  private handleLost(detail: string): void {
    if (this.status === 'idle' || this.status === 'disconnected') return;
    this.cleanup();
    this.setStatus('disconnected', detail);
    this.callbacks.onDisconnected?.(detail);
  }

  leave(): void {
    const wasActive = this.status !== 'idle';
    if (this.channel?.readyState === 'open') this.rawSend({ t: 'bye' });
    this.cleanup();
    if (wasActive) this.setStatus('idle');
  }

  private cleanup(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    try { this.channel?.close(); } catch { /* already closed */ }
    this.channel = null;
    try { this.pc?.close(); } catch { /* already closed */ }
    this.pc = null;
    this.pendingState = null;
  }
}
