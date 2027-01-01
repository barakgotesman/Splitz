// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clearLastMachine, loadLastMachine, saveLastMachine } from './lastMachine';

describe('last machine storage', () => {
  afterEach(() => localStorage.clear());

  it('starts empty', () => {
    expect(loadLastMachine()).toBeNull();
  });

  it('remembers the machine and stores a version', () => {
    saveLastMachine('online');
    expect(loadLastMachine()).toBe('online');
    expect(JSON.parse(localStorage.getItem('splitz.room.lastMachine') ?? '{}')).toEqual({ version: 1, machine: 'online' });
  });

  it('forgets it on clear', () => {
    saveLastMachine('hiScore');
    clearLastMachine();
    expect(loadLastMachine()).toBeNull();
  });

  it('treats corrupt or foreign data as empty instead of throwing', () => {
    localStorage.setItem('splitz.room.lastMachine', '{not json');
    expect(loadLastMachine()).toBeNull();
    localStorage.setItem('splitz.room.lastMachine', JSON.stringify({ version: 9, machine: 'hero' }));
    expect(loadLastMachine()).toBeNull();
    localStorage.setItem('splitz.room.lastMachine', JSON.stringify({ version: 1, machine: 42 }));
    expect(loadLastMachine()).toBeNull();
  });
});
