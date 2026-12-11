import { describe, expect, it } from 'vitest';
import { createValueStore } from './valueStore';

describe('createValueStore', () => {
  it('notifies only when the value really changes', () => {
    const store = createValueStore(0);
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.set(0);
    store.set(0.5);
    store.set(0.5);
    expect(store.get()).toBe(0.5);
    expect(calls).toBe(1);
    unsubscribe();
    store.set(1);
    expect(calls).toBe(1);
  });

  it('accepts a custom equality, e.g. for objects', () => {
    const store = createValueStore<{ x: number } | null>(null, (a, b) => a?.x === b?.x);
    let calls = 0;
    store.subscribe(() => calls++);
    store.set({ x: 1 });
    store.set({ x: 1 });
    store.set({ x: 2 });
    expect(calls).toBe(2);
  });
});
