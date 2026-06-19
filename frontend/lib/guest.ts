const GUEST_BEST_KEY = 'flappy_guest_best';
const GUEST_GAMES_KEY = 'flappy_guest_games';
const PLAY_MODE_KEY = 'flappy_play_mode';

export type PlayMode = 'guest' | 'account';

export function getPlayMode(): PlayMode | null {
  if (typeof window === 'undefined') return null;
  const value = localStorage.getItem(PLAY_MODE_KEY);
  return value === 'guest' || value === 'account' ? value : null;
}

export function setPlayMode(mode: PlayMode) {
  localStorage.setItem(PLAY_MODE_KEY, mode);
}

export function clearPlayMode() {
  localStorage.removeItem(PLAY_MODE_KEY);
}

export function getGuestBestScore(): number {
  if (typeof window === 'undefined') return 0;
  return Number(localStorage.getItem(GUEST_BEST_KEY) || 0);
}

export function getGuestGamesPlayed(): number {
  if (typeof window === 'undefined') return 0;
  return Number(localStorage.getItem(GUEST_GAMES_KEY) || 0);
}

export function recordGuestScore(score: number) {
  const games = getGuestGamesPlayed() + 1;
  const best = Math.max(getGuestBestScore(), score);
  localStorage.setItem(GUEST_GAMES_KEY, String(games));
  localStorage.setItem(GUEST_BEST_KEY, String(best));
  return { best, games };
}
