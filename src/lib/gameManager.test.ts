import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * These tests cover what happens when the player returns to daily mode: an
 * in-progress daily must resume, a finished daily must come back from the history,
 * and an unstarted daily must start fresh.
 */

class MemoryStorage {
	private store = new Map<string, string>();
	getItem(key: string): string | null {
		return this.store.has(key) ? (this.store.get(key) as string) : null;
	}
	setItem(key: string, value: string): void {
		this.store.set(key, String(value));
	}
	removeItem(key: string): void {
		this.store.delete(key);
	}
	clear(): void {
		this.store.clear();
	}
}

async function freshModules() {
	// gameInProgress caches attempted dailies in a module-level Set, so every test
	// needs its own copy of the modules alongside its own storage.
	vi.resetModules();
	const gameInProgress = await import('./gameInProgress');
	const { gameManager } = await import('./gameManager.svelte');
	const { getDayIndex } = await import('../wordlists/magicNumber');
	const { getDailyWord } = await import('./words');
	return { gameInProgress, gameManager, getDayIndex, getDailyWord };
}

beforeEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.stubGlobal('localStorage', new MemoryStorage());
});

describe('getDailyGame', () => {
	it('starts a fresh game when today’s daily has not been played', async () => {
		const { gameManager, getDayIndex, getDailyWord } = await freshModules();
		const game = gameManager.getDailyGame();
		expect(game).toMatchObject({
			id: getDayIndex(),
			type: 'daily',
			word: getDailyWord(),
			guesses: []
		});
	});

	it('resumes an in-progress daily instead of wiping the guesses', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		gameInProgress.setSavedGame({
			currentWord: getDailyWord(),
			guesses: ['stair', 'cloud'],
			puzzleType: 'daily',
			puzzleId: getDayIndex()
		});

		const game = gameManager.getDailyGame();

		expect(game.guesses).toEqual(['stair', 'cloud']);
		expect(game.word).toBe(getDailyWord());
		expect(game.id).toBe(getDayIndex());
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('still records the in-progress daily as attempted, for the rollover offer', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		gameInProgress.setSavedGame({
			currentWord: getDailyWord(),
			guesses: ['stair'],
			puzzleType: 'daily',
			puzzleId: getDayIndex()
		});

		expect(gameInProgress.hasAttemptedDaily(getDayIndex())).toBe(true);
		// Tomorrow's daily is a different puzzle, so the rollover offer still fires.
		expect(gameInProgress.hasAttemptedDaily(getDayIndex() + 1)).toBe(false);
		// Resuming does not finish the game.
		expect(gameManager.getDailyGame().guesses).toEqual(['stair']);
		expect(gameInProgress.getCompletedDaily(getDayIndex())).toBeNull();
	});

	it('resumes a daily that ran out of guesses so the end screen comes back', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		const lost = ['stair', 'cloud', 'brine', 'plumb', 'ghost', 'wreck'];
		gameInProgress.setSavedGame({
			currentWord: getDailyWord(),
			guesses: lost,
			puzzleType: 'daily',
			puzzleId: getDayIndex()
		});

		expect(gameManager.getDailyGame().guesses).toEqual(lost);
	});

	it('returns the finished daily from the history once it is solved', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const word = getDailyWord();
		gameInProgress.setSavedGame({
			currentWord: word,
			guesses: ['stair', word],
			puzzleType: 'daily',
			puzzleId: getDayIndex()
		});

		// Solving moves the game out of the in-progress slot and into the history.
		expect(gameInProgress.getSavedGameData('daily')).toBeNull();
		expect(gameInProgress.getCompletedDaily(getDayIndex())).not.toBeNull();

		const game = gameManager.getDailyGame();
		expect(game.guesses).toEqual(['stair', word]);
		expect(game.word).toBe(word);
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('archives a leftover daily from a previous day and starts today fresh', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		const yesterday = getDayIndex() - 1;
		const yesterdaysWord = getDailyWord(new Date(Date.now() - 24 * 60 * 60 * 1000));
		gameInProgress.setSavedGame({
			currentWord: yesterdaysWord,
			guesses: ['stair'],
			puzzleType: 'daily',
			puzzleId: yesterday
		});

		const game = gameManager.getDailyGame();

		expect(game.id).toBe(getDayIndex());
		expect(game.word).toBe(getDailyWord());
		expect(game.guesses).toEqual([]);
		// The old game is kept in the history and no longer shadows today's daily.
		expect(gameInProgress.getSavedGameData('daily')).toBeNull();
		expect(gameInProgress.getCompletedDaily(yesterday)?.guesses).toEqual(['stair']);
	});
});

describe('when a daily answer is swapped out after some people have played it', () => {
	// "hydro" stands for the old answer; it isn't in the schedule any more.
	const oldWord = 'hydro';

	it('keeps a finished game on the word it was played with', async () => {
		const { gameInProgress, gameManager, getDayIndex, getDailyWord } = await freshModules();
		expect(getDailyWord()).not.toBe(oldWord);
		gameInProgress.setSavedGame({
			currentWord: oldWord,
			guesses: ['stair', oldWord],
			puzzleType: 'daily',
			puzzleId: getDayIndex()
		});
		const game = gameManager.loadInitialGame();
		expect(game.word).toBe(oldWord);
		expect(game.guesses).toEqual(['stair', oldWord]);
	});

	it('lets a half-played game continue, across reloads, to a win', async () => {
		const { gameInProgress, gameManager, getDayIndex } = await freshModules();
		const saved = {
			currentWord: oldWord,
			puzzleType: 'daily' as const,
			puzzleId: getDayIndex()
		};
		gameInProgress.setSavedGame({ ...saved, guesses: ['stair', 'cloud'] });
		for (const guesses of [
			['stair', 'cloud'],
			['stair', 'cloud', 'brine']
		]) {
			const game = gameManager.loadInitialGame();
			expect(game.word).toBe(oldWord);
			expect(game.id).toBe(getDayIndex());
			expect(game.guesses).toEqual(guesses);
			// The page saves on load and again after each guess.
			gameInProgress.setSavedGame({ ...saved, guesses });
			gameInProgress.setSavedGame({ ...saved, guesses: ['stair', 'cloud', 'brine'] });
		}
		gameInProgress.setSavedGame({ ...saved, guesses: ['stair', 'cloud', 'brine', oldWord] });
		expect(gameInProgress.getCompletedDaily(getDayIndex())?.solved).toBe(true);
		expect(gameManager.loadInitialGame().guesses).toHaveLength(4);
	});

	it('gives anyone who has not started the new word', async () => {
		const { gameManager, getDailyWord } = await freshModules();
		const game = gameManager.loadInitialGame();
		expect(game.word).toBe(getDailyWord());
		expect(game.guesses).toEqual([]);
	});

	it('opens from the archive with the word it was played with', async () => {
		const { gameInProgress } = await freshModules();
		gameInProgress.setSavedGame({
			currentWord: oldWord,
			guesses: ['stair', oldWord],
			puzzleType: 'daily',
			puzzleId: 721
		});
		expect(gameInProgress.getArchiveGame(721)?.currentWord).toBe(oldWord);
		expect(gameInProgress.getArchiveGame(720)).toBeNull();
	});
});

describe('opening a finished daily from the archive', () => {
	const lost = ['stair', 'cloud', 'brine', 'plumb', 'ghost', 'wreck'];

	it.each([
		['solved', ['stair', 'fog']],
		['lost', lost]
	])('leaves a %s game exactly as it was, so the streak survives', async (_, guesses) => {
		const { gameInProgress } = await freshModules();
		const { computeDailyStreak, onTimeHistory } = await import('./streak');
		const streak = () =>
			computeDailyStreak(onTimeHistory(gameInProgress.getGameHistory(), 'daily').reverse())
				.length;
		const play = (puzzleId: number, g: string[]) => ({
			currentWord: 'fog',
			guesses: g,
			puzzleType: 'daily' as const,
			puzzleId
		});
		gameInProgress.completeSavedGame({ ...play(10, ['fog']), solved: true });
		gameInProgress.completeSavedGame({ ...play(11, guesses), solved: guesses !== lost });
		gameInProgress.completeSavedGame({ ...play(12, ['fog']), solved: true });
		const before = gameInProgress.getGameHistory();
		expect(streak()).toBe(3);

		gameInProgress.setSavedGame({ ...play(11, guesses), archive: true });

		expect(gameInProgress.getGameHistory()).toEqual(before);
		expect(streak()).toBe(3);
	});

	it('still files a missed daily as played late when it is finished', async () => {
		const { gameInProgress } = await freshModules();
		gameInProgress.setSavedGame({
			currentWord: 'fog',
			guesses: ['stair', 'fog'],
			puzzleType: 'daily',
			puzzleId: 11,
			archive: true
		});
		expect(gameInProgress.getCompletedDaily(11)).toMatchObject({
			solved: true,
			playedLate: true
		});
	});
});
