/** Every route the specs open, in one place so a route change is a one-line edit. */
export const ROUTES = {
  /** The main menu (the 3D room work may move the classic Home to `/home`). */
  home: '/home',
  howToPlay: '/how-to-play',
  setupCpu: '/setup/cpu',
  setup2p: '/setup/2p',
  join: '/join',
  invite: (code: string): string => `/room/${code}`,
  scoreboard: '/scoreboard',
  room3d: '/',
} as const;
