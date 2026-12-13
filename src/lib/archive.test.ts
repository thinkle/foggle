import { describe, it, expect } from 'vitest';
import { buildMonths, getDayStatus } from './archive';
import { computeDailyStreak, onTimeHistory } from './streak';
import { buildShareTitle } from './shareText';
import type { SavedGame } from './gameInProgress';

const game = (id: number, guesses: string[], extra: Partial<SavedGame> = {}): SavedGame => ({
	currentWord: 'fog',
	guesses,
	puzzleType: 'daily',
	puzzleId: id,
	...extra
});

describe('getDayStatus', () => {
	it('solved, with guess count', () => {
		expect(getDayStatus(3, [game(3, ['a', 'fog'], { solved: true })])).toEqual({
			state: 'solved',
			guesses: 2
		});
	});
	it('solved when last guess is the word even without a flag', () => {
		expect(getDayStatus(3, [game(3, ['fog'])]).state).toBe('solved');
	});
	it('lost after six wrong guesses', () => {
		expect(getDayStatus(3, [game(3, ['a', 'b', 'c', 'd', 'e', 'f'])]).state).toBe('lost');
	});
	it('unfinished with some guesses', () => {
		expect(getDayStatus(3, [game(3, ['a', 'b'])])).toEqual({ state: 'unfinished', guesses: 2 });
	});
	it('missed when never started', () => {
		expect(getDayStatus(3, [game(4, ['fog'])]).state).toBe('missed');
		expect(getDayStatus(3, [])).toEqual({ state: 'missed', guesses: 0 });
	});
	it('in-progress slot wins over an older history entry', () => {
		const status = getDayStatus(3, [game(3, ['a'])], [game(3, ['a', 'b', 'c'])]);
		expect(status).toEqual({ state: 'unfinished', guesses: 3 });
	});
	it('ignores extra-mode history with the same id', () => {
		expect(getDayStatus(3, [game(3, ['fog'], { puzzleType: 'extra' })]).state).toBe('missed');
	});
});

describe('buildMonths', () => {
	it('lists newest month first and covers puzzle 0 through today', () => {
		const months = buildMonths(60);
		expect(months.length).toBe(3);
		expect(months[months.length - 1].label).toBe('January 2025');
		const ids = months.flatMap((m) => m.cells).filter((c): c is number => c !== null);
		expect(Math.max(...ids)).toBe(60);
		expect(Math.min(...ids)).toBe(0);
		expect(new Set(ids).size).toBe(61);
	});
});

describe('streak and archive plays', () => {
	const history = [
		game(1, ['fog'], { solved: true }),
		game(2, ['fog'], { solved: true }),
		game(3, ['fog'], { solved: true })
	];
	const streakOf = (h: SavedGame[]) => computeDailyStreak(onTimeHistory(h, 'daily').reverse());

	it('is unchanged by an archive play appended to the history', () => {
		const before = streakOf(history).length;
		const withArchive = [...history, game(0, ['fog'], { solved: true, playedLate: true })];
		expect(before).toBe(3);
		expect(streakOf(withArchive).length).toBe(before);
	});
	it('without the playedLate flag, the archive play would have broken it', () => {
		const withArchive = [...history, game(0, ['fog'], { solved: true })];
		expect(
			computeDailyStreak(withArchive.filter((g) => g.puzzleType === 'daily').reverse()).length
		).toBe(1);
	});
});

describe('buildShareTitle', () => {
	it('names the puzzle and says archive', () => {
		expect(
			buildShareTitle({ mode: 'daily', dayIndex: 341, victory: true, archive: true })
		).toBe('Foggle #342 (archive) ✅\n');
	});
	it('is unchanged for a regular daily', () => {
		expect(buildShareTitle({ mode: 'daily', dayIndex: 341, victory: false })).toBe(
			'Foggle #342 ❌\n'
		);
	});
});
