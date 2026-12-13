import { getDateForDayIndex } from '../wordlists/magicNumber';
import type { SavedGame } from './gameInProgress';

export type DayState = 'solved' | 'lost' | 'unfinished' | 'missed';
export interface DayStatus {
	state: DayState;
	guesses: number;
}

function statusOf(game: SavedGame): DayStatus {
	const n = game.guesses.length;
	const solved =
		!!game.solved ||
		(n > 0 && game.guesses[n - 1].toLowerCase() === game.currentWord.toLowerCase());
	if (solved) return { state: 'solved', guesses: n };
	if (n >= 6) return { state: 'lost', guesses: n };
	if (n > 0) return { state: 'unfinished', guesses: n };
	return { state: 'missed', guesses: 0 };
}

/**
 * Status of one past daily. `inProgress` are the unfinished-game storage slots (today's
 * savedDaily, the archive slot); they win over history entries because they are newer.
 */
export function getDayStatus(
	puzzleId: number,
	history: SavedGame[],
	inProgress: (SavedGame | null)[] = []
): DayStatus {
	for (const slot of inProgress) {
		if (slot && slot.puzzleType === 'daily' && slot.puzzleId === puzzleId)
			return statusOf(slot);
	}
	const entry = history.find((g) => g.puzzleType === 'daily' && g.puzzleId === puzzleId);
	return entry ? statusOf(entry) : { state: 'missed', guesses: 0 };
}

export interface MonthGrid {
	key: string;
	label: string;
	/** Puzzle ids by cell, Sunday first; null pads the start of the month. */
	cells: (number | null)[];
}

/** Month grids from the month of puzzle #0 through today's, newest month first. */
export function buildMonths(todayIndex: number): MonthGrid[] {
	const months: MonthGrid[] = [];
	const first = getDateForDayIndex(0);
	const last = getDateForDayIndex(todayIndex);
	for (
		let y = last.getFullYear(), m = last.getMonth();
		y > first.getFullYear() || (y === first.getFullYear() && m >= first.getMonth());
		m === 0 ? (y--, (m = 11)) : m--
	) {
		const startDay = new Date(y, m, 1, 12).getDay();
		const daysInMonth = new Date(y, m + 1, 0).getDate();
		const cells: (number | null)[] = Array(startDay).fill(null);
		for (let d = 1; d <= daysInMonth; d++) {
			const id = Math.round(
				(new Date(y, m, d, 12).getTime() - getDateForDayIndex(0).getTime()) / 86400000
			);
			cells.push(id >= 0 && id <= todayIndex ? id : null);
		}
		months.push({
			key: `${y}-${m + 1}`,
			label: new Date(y, m, 1, 12).toLocaleDateString('en-US', {
				month: 'long',
				year: 'numeric'
			}),
			cells
		});
	}
	return months;
}
