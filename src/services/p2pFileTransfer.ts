// WebRTC RTCDataChannel chunked P2P file transfer (supports 100 MB+ with SHA-256 verification)

import type { P2PTransfer } from '../types';
import { sha256ArrayBuffer } from './cryptoE2EE';
import { uid } from '../utils/format';

const CHUNK_SIZE = 64 * 1024; // 64 KB chunks
const MAX_BUFFERED_AMOUNT = 4 * 1024 * 1024; // 4 MB backpressure watermark

type ControlMessage =
  | {
      kind: 'meta';
      id: string;
      fileName: string;
      fileSize: number;
      mimeType: string;
      sha256: string;
    }
  | { kind: 'complete'; id: string }
  | { kind: 'cancel'; id: string };

interface IncomingBuffer {
  meta: Extract<ControlMessage, { kind: 'meta' }>;
  chunks: ArrayBuffer[];
  receivedBytes: number;
  peerId: string;
}

class P2PFileTransferService {
  private channels = new Map<string, RTCDataChannel>();
  private incoming = new Map<string, IncomingBuffer>();
  private activeIncomingIdByPeer = new Map<string, string>();
  private cancelledIds = new Set<string>();
  private onUpdate: ((transfer: P2PTransfer) => void) | null = null;

  setUpdateHandler(cb: (transfer: P2PTransfer) => void): void {
    this.onUpdate = cb;
  }

  registerChannel(peerId: string, dc: RTCDataChannel): void {
    dc.binaryType = 'arraybuffer';
    this.channels.set(peerId, dc);

    dc.onmessage = async (event) => {
      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data) as ControlMessage;
          await this.handleControl(peerId, msg);
        } catch {
          // ignore malformed packet
        }
      } else if (event.data instanceof ArrayBuffer) {
        this.handleBinaryChunk(peerId, event.data);
      }
    };

    dc.onclose = () => {
      if (this.channels.get(peerId) === dc) {
        this.channels.delete(peerId);
      }
    };
  }

  unregisterChannel(peerId: string): void {
    this.channels.delete(peerId);
  }

  getConnectedPeerIds(): string[] {
    return Array.from(this.channels.entries())
      .filter(([, dc]) => dc.readyState === 'open')
      .map(([peerId]) => peerId);
  }

  cancelTransfer(transferId: string, peerId: string): void {
    this.cancelledIds.add(transferId);
    const dc = this.channels.get(peerId);
    if (dc && dc.readyState === 'open') {
      dc.send(JSON.stringify({ kind: 'cancel', id: transferId } satisfies ControlMessage));
    }
    this.incoming.delete(transferId);
  }

  async sendFile(peerId: string, file: File): Promise<void> {
    const dc = this.channels.get(peerId);
    const id = uid('p2p');

    if (!dc || dc.readyState !== 'open') {
      this.onUpdate?.({
        id,
        peerId,
        direction: 'send',
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        transferredBytes: 0,
        status: 'error',
        error: 'Peer DataChannel is not connected. Join the same voice room first.',
      });
      return;
    }

    this.onUpdate?.({
      id,
      peerId,
      direction: 'send',
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      transferredBytes: 0,
      status: 'verifying',
    });

    const fullBuffer = await file.arrayBuffer();
    const sha256 = await sha256ArrayBuffer(fullBuffer);

    const meta: ControlMessage = {
      kind: 'meta',
      id,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      sha256,
    };
    dc.send(JSON.stringify(meta));

    let offset = 0;
    while (offset < fullBuffer.byteLength) {
      if (this.cancelledIds.has(id) || dc.readyState !== 'open') {
        this.onUpdate?.({
          id,
          peerId,
          direction: 'send',
          fileName: file.name,
          fileSize: file.size,
          mimeType: meta.mimeType,
          transferredBytes: offset,
          status: 'cancelled',
          sha256,
        });
        return;
      }

      if (dc.bufferedAmount > MAX_BUFFERED_AMOUNT) {
        await new Promise((resolve) => setTimeout(resolve, 25));
        continue;
      }

      const slice = fullBuffer.slice(offset, offset + CHUNK_SIZE);
      dc.send(slice);
      offset += slice.byteLength;

      this.onUpdate?.({
        id,
        peerId,
        direction: 'send',
        fileName: file.name,
        fileSize: file.size,
        mimeType: meta.mimeType,
        transferredBytes: offset,
        status: 'transferring',
        sha256,
      });
    }

    dc.send(JSON.stringify({ kind: 'complete', id } satisfies ControlMessage));
    this.onUpdate?.({
      id,
      peerId,
      direction: 'send',
      fileName: file.name,
      fileSize: file.size,
      mimeType: meta.mimeType,
      transferredBytes: file.size,
      status: 'completed',
      sha256,
      verified: true,
    });
  }

  private async handleControl(peerId: string, msg: ControlMessage): Promise<void> {
    if (msg.kind === 'meta') {
      this.incoming.set(msg.id, {
        meta: msg,
        chunks: [],
        receivedBytes: 0,
        peerId,
      });
      this.activeIncomingIdByPeer.set(peerId, msg.id);
      this.onUpdate?.({
        id: msg.id,
        peerId,
        direction: 'receive',
        fileName: msg.fileName,
        fileSize: msg.fileSize,
        mimeType: msg.mimeType,
        transferredBytes: 0,
        status: 'transferring',
        sha256: msg.sha256,
      });
    } else if (msg.kind === 'cancel') {
      const inc = this.incoming.get(msg.id);
      if (inc) {
        this.onUpdate?.({
          id: msg.id,
          peerId,
          direction: 'receive',
          fileName: inc.meta.fileName,
          fileSize: inc.meta.fileSize,
          mimeType: inc.meta.mimeType,
          transferredBytes: inc.receivedBytes,
          status: 'cancelled',
        });
        this.incoming.delete(msg.id);
      }
    } else if (msg.kind === 'complete') {
      const inc = this.incoming.get(msg.id);
      if (!inc) return;
      this.onUpdate?.({
        id: msg.id,
        peerId,
        direction: 'receive',
        fileName: inc.meta.fileName,
        fileSize: inc.meta.fileSize,
        mimeType: inc.meta.mimeType,
        transferredBytes: inc.receivedBytes,
        status: 'verifying',
        sha256: inc.meta.sha256,
      });

      const blob = new Blob(inc.chunks, { type: inc.meta.mimeType });
      const arrayBuf = await blob.arrayBuffer();
      const computed = await sha256ArrayBuffer(arrayBuf);
      const verified = computed === inc.meta.sha256;
      const downloadUrl = URL.createObjectURL(blob);

      this.onUpdate?.({
        id: msg.id,
        peerId,
        direction: 'receive',
        fileName: inc.meta.fileName,
        fileSize: inc.meta.fileSize,
        mimeType: inc.meta.mimeType,
        transferredBytes: inc.receivedBytes,
        status: 'completed',
        sha256: computed,
        verified,
        downloadUrl,
      });
      this.incoming.delete(msg.id);
    }
  }

  private handleBinaryChunk(peerId: string, data: ArrayBuffer): void {
    const activeId = this.activeIncomingIdByPeer.get(peerId);
    if (!activeId) return;
    const inc = this.incoming.get(activeId);
    if (!inc) return;
    inc.chunks.push(data);
    inc.receivedBytes += data.byteLength;
    this.onUpdate?.({
      id: inc.meta.id,
      peerId,
      direction: 'receive',
      fileName: inc.meta.fileName,
      fileSize: inc.meta.fileSize,
      mimeType: inc.meta.mimeType,
      transferredBytes: inc.receivedBytes,
      status: 'transferring',
      sha256: inc.meta.sha256,
    });
  }
}

export const p2pFileTransfer = new P2PFileTransferService();
