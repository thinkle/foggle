import type { SavedGame } from './gameInProgress';

/**
 * Dailies played on their own day, newest first. Archive plays (playedLate) are left
 * out so replaying an old puzzle never changes the streak.
 */
export function onTimeHistory(history: SavedGame[], mode: string): SavedGame[] {
	return history.filter((g) => g.puzzleType === mode && !g.playedLate);
}

/** Walk newest-first games and collect the run of consecutive daily puzzles. */
export function computeDailyStreak(modeHistory: SavedGame[]): SavedGame[] {
	const streak: SavedGame[] = [];
	let lastId = modeHistory[0]?.puzzleId;
	for (const game of modeHistory) {
		if (game.puzzleId === lastId) {
			if (streak.length === 0) streak.push(game);
		} else if (game.puzzleId == lastId - 1) {
			if (game.solved || game.guesses.length === 6) {
				lastId = game.puzzleId;
				streak.push(game);
			} else {
				return streak;
			}
		}
	}
	return streak;
}
