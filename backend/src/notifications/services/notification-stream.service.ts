import { Readable } from 'node:stream';

import { Injectable } from '@nestjs/common';

import type { NotificationResponse } from '../notification.types';

export interface SseClient {
  userId: string;
  stream: Readable;
  closed: boolean;
}

@Injectable()
export class NotificationStreamService {
  private readonly clients = new Map<string, Set<SseClient>>();

  subscribe(userId: string): Readable {
    const stream = new Readable({
      read() {},
      objectMode: false,
    });

    const client: SseClient = { userId, stream, closed: false };
    this.addClient(client);

    stream.on('error', () => {
      this.removeClient(client);
    });
    stream.on('close', () => {
      this.removeClient(client);
    });

    return stream;
  }

  sendToUser(userId: string, notification: NotificationResponse): void {
    const userClients = this.clients.get(userId);
    if (!userClients || userClients.size === 0) {
      return;
    }

    const data = `data: ${JSON.stringify(notification)}\n\n`;
    for (const client of userClients) {
      if (!client.closed && !client.stream.destroyed) {
        client.stream.push(data);
      }
    }
  }

  private addClient(client: SseClient): void {
    const set = this.clients.get(client.userId);
    if (set) {
      set.add(client);
    } else {
      this.clients.set(client.userId, new Set([client]));
    }
  }

  private removeClient(client: SseClient): void {
    client.closed = true;
    const set = this.clients.get(client.userId);
    if (set) {
      set.delete(client);
      if (set.size === 0) {
        this.clients.delete(client.userId);
      }
    }
    if (!client.stream.destroyed) {
      client.stream.destroy();
    }
  }
}
