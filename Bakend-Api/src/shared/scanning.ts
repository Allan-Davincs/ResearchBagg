import net from 'node:net';
import type { Env } from '../config/env.js';

export type ScanResult = 'clean' | 'infected' | 'skipped' | 'failed';

export function hasPdfSignature(start: Buffer) {
  return start.subarray(0, 5).toString('latin1') === '%PDF-';
}

export function detectImageType(start: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (start.length >= 8 && start.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (start.length >= 3 && start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff) return 'image/jpeg';
  if (start.length >= 12 && start.subarray(0, 4).toString('latin1') === 'RIFF' && start.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export async function scanWithClamAv(env: Env, content: Buffer): Promise<ScanResult> {
  if (!env.CLAMAV_ENABLED) return 'skipped';
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: env.CLAMAV_HOST, port: env.CLAMAV_PORT });
    let response = '';
    const finish = (result: ScanResult) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(30_000, () => finish('failed'));
    socket.on('error', () => finish('failed'));
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      const size = Buffer.alloc(4);
      for (let offset = 0; offset < content.length; offset += 64 * 1024) {
        const chunk = content.subarray(offset, offset + 64 * 1024);
        size.writeUInt32BE(chunk.length, 0);
        socket.write(size);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', (data) => {
      response += data.toString('utf8');
    });
    socket.on('end', () => {
      if (response.includes('FOUND')) resolve('infected');
      else if (response.includes('OK')) resolve('clean');
      else resolve('failed');
    });
  });
}
