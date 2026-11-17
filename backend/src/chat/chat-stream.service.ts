import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Response } from 'express';

@Injectable()
export class ChatStreamService implements OnModuleDestroy {
  private readonly clients = new Map<string, Set<Response>>();

  connect(userId: string, response: Response): () => void {
    const clients = this.clients.get(userId) ?? new Set<Response>();
    // Bound idle connections per account, including abandoned browser tabs.
    if (clients.size >= 5) {
      clients.values().next().value?.end();
    }
    clients.add(response);
    this.clients.set(userId, clients);
    return () => {
      clients.delete(response);
      if (!clients.size) {
        this.clients.delete(userId);
      }
    };
  }

  notify(userIds: string[]): void {
    for (const userId of new Set(userIds)) {
      for (const response of this.clients.get(userId) ?? []) {
        if (!response.writableEnded && !response.destroyed) {
          // Only an invalidation signal: message bodies always go through authenticated reads.
          if (!response.write('data: {"type":"chat.changed"}\n\n')) {
            response.end();
          }
        }
      }
    }
  }

  onModuleDestroy(): void {
    for (const clients of this.clients.values()) {
      for (const client of clients) {
        client.end();
      }
    }
    this.clients.clear();
  }
}
