import { listChats, removeLocalChats, type StoredChat } from './chat-store';

export const DISMISS_KEY = 'ai-assistant:import-dismissed';

export function pendingLocalChats(): StoredChat[] {
  if (localStorage.getItem(DISMISS_KEY)) return [];
  return listChats();
}

export async function importLocalChats(
  save: (c: StoredChat) => Promise<void>,
): Promise<{ moved: number; failed: number }> {
  const saved: string[] = [];
  let failed = 0;
  for (const chat of listChats().reverse()) {
    try {
      await save(chat);
      saved.push(chat.id);
    } catch {
      failed++;
    }
  }
  removeLocalChats(saved);
  return { moved: saved.length, failed };
}

export function dismissImport(): void {
  localStorage.setItem(DISMISS_KEY, '1');
}
