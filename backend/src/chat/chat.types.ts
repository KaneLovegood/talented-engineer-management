export interface ChatPeer {
  id: string;
  name: string;
  email: string;
  role: string;
  programNames: string[];
  canMessage: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  clientMessageId: string;
  createdAt: string;
  readAt: string | null;
}

export interface ChatConversation {
  peer: ChatPeer;
  lastMessage: ChatMessage;
  unreadCount: number;
}

export interface ChatHistory {
  peer: ChatPeer;
  messages: ChatMessage[];
  nextCursor: string | null;
}

export function chatPairKey(first: string, second: string): string {
  return [first, second].sort().join(':');
}
