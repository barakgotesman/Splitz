import { describe, expect, it } from 'vitest';
import { MACHINE_IDS } from '../../rendering/room';
import en from '../../i18n/locales/en.json';
import he from '../../i18n/locales/he.json';
import { DESTINATIONS, DESTINATION_LIST, isMachineId, machineForPath, stepMachine } from './destinations';
import { dockTarget } from './dockKeys';

describe('destinations', () => {
  it('maps each machine to its own screen', () => {
    expect(DESTINATIONS.hero.path).toBe('/setup/cpu');
    expect(DESTINATIONS.twoStick.path).toBe('/setup/2p');
    expect(DESTINATIONS.online.path).toBe('/join');
    expect(DESTINATIONS.hiScore.path).toBe('/scoreboard');
    expect(DESTINATIONS.kiosk.path).toBe('/how-to-play');
    expect(new Set(DESTINATION_LIST.map((d) => d.path)).size).toBe(MACHINE_IDS.length);
  });

  it('knows the machine of a path, and of no other', () => {
    expect(machineForPath('/scoreboard')).toBe('hiScore');
    expect(machineForPath('/scoreboard/')).toBe('hiScore');
    expect(machineForPath('/')).toBeNull();
    expect(machineForPath('/game')).toBeNull();
    expect(machineForPath('/room/ABCDE')).toBeNull();
  });

  it('has labels in both languages for every machine', () => {
    for (const d of DESTINATION_LIST) {
      for (const key of [d.menuKey, d.dockKey, d.destKey]) {
        expect(en).toHaveProperty([key]);
        expect(he).toHaveProperty([key]);
      }
    }
  });

  it('validates stored ids', () => {
    expect(isMachineId('online')).toBe(true);
    expect(isMachineId('claw')).toBe(false);
    expect(isMachineId(null)).toBe(false);
  });
});

describe('keyboard navigation', () => {
  it('steps through the machines and wraps', () => {
    expect(stepMachine(null, 1)).toBe('hero');
    expect(stepMachine(null, -1)).toBe('kiosk');
    expect(stepMachine('kiosk', 1)).toBe('hero');
    expect(stepMachine('hero', -1)).toBe('kiosk');
  });

  it('follows the visual direction of the arrows', () => {
    expect(dockTarget('ArrowRight', 'hero', 'ltr')).toBe('twoStick');
    expect(dockTarget('ArrowRight', 'twoStick', 'rtl')).toBe('hero');
    expect(dockTarget('ArrowLeft', 'twoStick', 'rtl')).toBe('online');
    expect(dockTarget('Home', 'online', 'ltr')).toBe('hero');
    expect(dockTarget('End', 'online', 'ltr')).toBe('kiosk');
    expect(dockTarget('x', 'online', 'ltr')).toBeNull();
  });
});
