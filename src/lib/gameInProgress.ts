import { encode, decode, encodeClue, decodeClue, getWordIdentifier } from './encoder';
import { getDailyWord } from './words';

export type PuzzleType = 'daily' | 'extra';

export interface SavedGame {
	currentWord: string;
	guesses: string[];
	puzzleType: PuzzleType;
	puzzleId: number;
	solved?: boolean;
	/** Set on history entries for dailies that were played after their own day (archive). */
	playedLate?: boolean;
	/** Runtime flag: this game is an archive play, so it uses its own storage slot. */
	archive?: boolean;
}

export interface GameResult {
	puzzleId: number;
	puzzleType: PuzzleType;
	nguesses: number;
	solved: boolean;
}

const SAVED_GAME_KEY = 'savedGame';
const SAVED_DAILY_KEY = 'savedDaily';
const SAVED_ARCHIVE_KEY = 'savedArchive';
const COMPLETED_DAILY_KEY = 'playedDailies';
const COMPLETED_EXTRA_KEY = 'playedGames';
const SAVED_MODE_KEY = 'puzzleMode';

const savedDailies = new Set();

export function getSavedMode(): PuzzleType {
	const mode = localStorage.getItem(SAVED_MODE_KEY) || 'daily';
	if (mode === 'daily') {
		return 'daily';
	} else {
		return 'extra';
	}
}

export function setSavedMode(mode: PuzzleType): void {
	localStorage.setItem(SAVED_MODE_KEY, mode);
}

function getAttemptedDailies(): number[] {
	const existingDailiesString = localStorage.getItem(COMPLETED_DAILY_KEY);
	let dailies = [];
	if (existingDailiesString) {
		try {
			dailies = JSON.parse(existingDailiesString);
		} catch (e) {
			console.error('Failed to parse dailies:', e);
		}
	}
	return dailies;
}

function normalizeExtraEntry(entry: unknown): string | null {
	if (typeof entry !== 'string') {
		return null;
	}
	// Legacy entries were encoded clues (long, padded). Migrate to deterministic identifiers.
	if (entry.length > 8) {
		try {
			const word = decodeClue(entry);
			return getWordIdentifier(word);
		} catch (e) {
			console.error('Failed to normalize extra entry:', e);
			return null;
		}
	}
	return entry;
}

function getAttemptedExtras(): string[] {
	const existingExtrasString = localStorage.getItem(COMPLETED_EXTRA_KEY);
	let extras: unknown[] = [];
	if (existingExtrasString) {
		try {
			extras = JSON.parse(existingExtrasString);
		} catch (e) {
			console.error('Failed to parse extras:', e);
		}
	}
	const normalized = extras
		.map((entry) => normalizeExtraEntry(entry))
		.filter((entry): entry is string => !!entry);
	// Persist normalized identifiers to avoid repeated migrations.
	localStorage.setItem(COMPLETED_EXTRA_KEY, JSON.stringify(normalized));
	return normalized;
}

function saveDailyAttempt(puzzleId: number): void {
	// If it's a daily puzzle, we save it...
	if (!savedDailies.has(puzzleId)) {
		const dailies = getAttemptedDailies();
		if (!dailies.includes(puzzleId)) {
			dailies.push(puzzleId);
		}
		localStorage.setItem(COMPLETED_DAILY_KEY, JSON.stringify(dailies));
		savedDailies.add(puzzleId);
	}
}

function saveExtraAttempt(word: string): void {
	const encodedWord = getWordIdentifier(word.toLowerCase());
	const extras = getAttemptedExtras();
	if (!extras.includes(encodedWord)) {
		extras.push(encodedWord);
	}
	localStorage.setItem(COMPLETED_EXTRA_KEY, JSON.stringify(extras));
}

export function hasCompletedExtra(word: string): boolean {
	return getAttemptedExtras().includes(getWordIdentifier(word.toLowerCase()));
}

/**
 * True once the player has made at least one guess on this daily, whether or not
 * they finished it. Used for the "a new daily is available" rollover offer and for
 * the end screen's "you haven't played today's puzzle yet" prompt -- NOT a test of
 * whether the daily is over (see getCompletedDaily for that).
 */
export function hasAttemptedDaily(puzzleId: number): boolean {
	return getAttemptedDailies().includes(puzzleId);
}

/**
 * The finished daily for this puzzle id, if the player actually played it to the end
 * (solved it, or used all six guesses). Finished games live in the history; a daily
 * that is still in progress does not appear here.
 */
export function getCompletedDaily(puzzleId: number): SavedGame | null {
	const match = getGameHistory().find(
		(game) => game.puzzleType === 'daily' && game.puzzleId === puzzleId
	);
	return match ?? null;
}

export function setSavedGame(game: SavedGame): void {
	if (game.guesses.length === 0) {
		// early exit on no guesses -- no need to save
		return;
	}
	if (game.archive) {
		setSavedArchiveGame(game);
		return;
	}
	if (game.puzzleType == 'daily') {
		saveDailyAttempt(game.puzzleId);
	} else {
		saveExtraAttempt(game.currentWord);
	}
	const solved = game.guesses
		.map((g) => g.toLowerCase())
		.includes(game.currentWord.toLowerCase());
	if (solved) {
		game.solved = true;
		completeSavedGame(game);
	} else {
		const encodedWord = encodeClue(game.currentWord);
		const storedGame = {
			...game,
			currentWord: encodedWord
		};
		// Check if it's daily or not...
		if (game.puzzleType === 'daily') {
			localStorage.setItem(SAVED_DAILY_KEY, JSON.stringify(storedGame));
		} else {
			localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(storedGame));
		}
	}
}

function addToHistory(game: SavedGame): void {
	let gameHistory = getGameHistory();
	gameHistory.push(game);
	gameHistory = sanitizeHistory(gameHistory);
	localStorage.setItem('gameHistory', JSON.stringify(gameHistory));
}

/**
 * Archive plays (dailies played after their own day) keep their in-progress state in
 * their own slot so today's savedDaily is untouched. Finished ones go to the history
 * flagged playedLate so the daily streak ignores them; abandoned unfinished ones are
 * moved to the history too, which is where the archive resumes them from.
 */
function setSavedArchiveGame(game: SavedGame): void {
	// Just looking back at a finished game (the page saves on load) must not re-file it
	// as played late, which would drop it from the streak.
	const finished = getCompletedDaily(game.puzzleId);
	if (finished && (finished.solved || finished.guesses.length >= 6)) return;
	const { archive: _archive, ...plain } = game;
	const solved = game.guesses
		.map((g) => g.toLowerCase())
		.includes(game.currentWord.toLowerCase());
	const previous = getSavedArchiveGame();
	if (previous && previous.puzzleId !== game.puzzleId) {
		addToHistory({ ...previous, playedLate: true });
		localStorage.removeItem(SAVED_ARCHIVE_KEY);
	}
	if (solved || game.guesses.length >= 6) {
		addToHistory({ ...plain, solved, playedLate: true });
		localStorage.removeItem(SAVED_ARCHIVE_KEY);
	} else {
		localStorage.setItem(
			SAVED_ARCHIVE_KEY,
			JSON.stringify({
				...plain,
				playedLate: true,
				currentWord: encodeClue(game.currentWord)
			})
		);
	}
}

export function getSavedArchiveGame(): SavedGame | null {
	const raw = localStorage.getItem(SAVED_ARCHIVE_KEY);
	if (!raw) return null;
	try {
		const stored = JSON.parse(raw);
		return { ...stored, currentWord: decodeClue(stored.currentWord) };
	} catch (e) {
		console.error('Failed to parse saved archive game:', e);
		return null;
	}
}

/**
 * A past daily as this player started it, if they did: the archive slot first, then the
 * history. Use its word rather than the schedule's, because a bad answer can be swapped
 * out after some people have already played it.
 */
export function getArchiveGame(puzzleId: number): SavedGame | null {
	const slot = getSavedArchiveGame();
	if (slot && slot.puzzleId === puzzleId) return slot;
	return getCompletedDaily(puzzleId);
}

export function clearSavedGame(puzzleType: PuzzleType = 'extra'): void {
	if (puzzleType === 'daily') {
		localStorage.removeItem(SAVED_DAILY_KEY);
	} else {
		localStorage.removeItem(SAVED_GAME_KEY);
	}
}

function sanitizeHistory(gameHistory: SavedGame[]): SavedGame[] {
	gameHistory.reverse();
	let visitedGames = new Set();
	gameHistory = gameHistory.filter((game) => {
		if (visitedGames.has(game.puzzleId + game.puzzleType)) {
			return false;
		} else {
			visitedGames.add(game.puzzleId + game.puzzleType);
			return true;
		}
	});
	gameHistory.reverse();
	return gameHistory;
}

export function completeSavedGame(game: SavedGame): void {
	let gameHistory = getGameHistory();
	gameHistory.push(game);
	gameHistory = sanitizeHistory(gameHistory);
	localStorage.setItem('gameHistory', JSON.stringify(gameHistory));
	clearSavedGame(game.puzzleType);
}

export function getGameHistory(): SavedGame[] {
	const existingGameHistoryText = localStorage.getItem('gameHistory');
	let gameHistory = [];
	if (existingGameHistoryText) {
		try {
			gameHistory = JSON.parse(existingGameHistoryText);
		} catch (err) {
			console.error('Failed to parse game history:', err);
			gameHistory = [];
		}
	}
	return gameHistory;
}

export function getSavedGame(): SavedGame | null {
	const dailySaved = getSavedGameData('daily');
	if (dailySaved) {
		if (dailySaved.currentWord === getDailyWord()) {
			return dailySaved;
		} else {
			// add to history if it's not the right word.
			completeSavedGame(dailySaved);
		}
	}
	// If we're still running, we didn't return a daily saved game...
	return getSavedGameData('extra');
}

export function getSavedGameData(puzzleType: PuzzleType = 'extra'): SavedGame | null {
	let key = SAVED_GAME_KEY;
	if (puzzleType === 'daily') {
		key = SAVED_DAILY_KEY;
	}
	const raw = localStorage.getItem(key);
	if (!raw) return null;
	try {
		const storedGame = JSON.parse(raw);
		const decryptedWord = decodeClue(storedGame.currentWord);
		return {
			...storedGame,
			currentWord: decryptedWord
		};
	} catch (e) {
		console.error('Failed to parse saved game:', e);
		return null;
	}
}

export function getGameResults(): GameResult[] {
	const gameHistory = getGameHistory();
	return gameHistory.map(
		(game) =>
			({
				puzzleId: game.puzzleId,
				puzzleType: game.puzzleType,
				nguesses: game.guesses.length,
				complete: !!game.solved || game.guesses.length === 6,
				solved: !!game.solved
			}) as GameResult
	);
}
