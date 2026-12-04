import { describe, expect, it, vi } from 'vitest';

// The SDK is provided by the host at run time; the tests only need its namespace to load.
vi.mock('@kirocrew/app-sdk', () => ({}));

const { makeConversation } = await import('./sdk');

function scoped(over: { post?: (p: string, b: unknown) => Promise<unknown>; get?: (p: string) => Promise<unknown> } = {}) {
  return { post: vi.fn(over.post ?? (async () => ({ ok: true }))), get: vi.fn(over.get ?? (async () => ({ running: true }))) };
}

describe('host conversation wiring', () => {
  it('creates the chat with the declared agent, prefix and temporary memory mode', async () => {
    const createChat = vi.fn(async (o: { slotKey: string }) => o.slotKey);
    const c = makeConversation(createChat as never, scoped() as never, (() => null) as never, null);
    const key = await c.start('Debt Goblin: Corporate Lich');
    expect(key).toMatch(/^debt-goblin-[a-z0-9]{8}$/);
    expect(createChat).toHaveBeenCalledWith({ slotKey: key, agent: 'debt-goblin', title: 'Debt Goblin: Corporate Lich', memoryMode: 'temporary' });
  });

  it('posts to /api/chat?ws=1, forwards meta.sendId, and reports a queued receipt', async () => {
    const api = scoped({ post: async () => ({ ok: true, queued: true }) });
    const c = makeConversation((async () => '') as never, api as never, (() => null) as never, null);
    expect(await c.send('debt-goblin-abc12345', 'Why?', { sendId: 's-1' })).toEqual({ queued: true });
    expect(api.post).toHaveBeenCalledWith('/api/chat?ws=1', { message: 'Why?', slot: 'debt-goblin-abc12345', agent: 'debt-goblin', meta: { sendId: 's-1' } });
    await c.send('debt-goblin-abc12345', 'Plain');
    expect(api.post).toHaveBeenLastCalledWith('/api/chat?ws=1', { message: 'Plain', slot: 'debt-goblin-abc12345', agent: 'debt-goblin' });
  });

  it('reads running state from the slot detail and maps a missing slot to null', async () => {
    const api = scoped();
    const c = makeConversation((async () => '') as never, api as never, (() => null) as never, null);
    expect(await c.status!('debt-goblin-abc12345')).toEqual({ running: true });
    expect(api.get).toHaveBeenCalledWith('/api/chat/slots/debt-goblin-abc12345?limit=1');
    const gone = makeConversation((async () => '') as never, scoped({ get: async () => Promise.reject(Object.assign(new Error('API 404'), { status: 404 })) }) as never, (() => null) as never, null);
    expect(await gone.status!('debt-goblin-abc12345')).toBeNull();
    const broken = makeConversation((async () => '') as never, scoped({ get: async () => Promise.reject(Object.assign(new Error('API 500'), { status: 500 })) }) as never, (() => null) as never, null);
    await expect(broken.status!('debt-goblin-abc12345')).rejects.toThrow();
  });
});
