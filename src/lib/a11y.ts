/*
 * Plain-language descriptions of Foggle's color-coded clues, for screen
 * readers and for the optional "clue labels" mode.
 *
 * The visual tiles are not a good source for assistive tech: right-aligned
 * rows are laid out with the letters reversed in the DOM (so long words wrap
 * from the right), and the clues live entirely in background gradients. So
 * every description here is built from the guess and its feedback, in reading
 * order, and never from the tiles.
 *
 * Nothing here may use the answer itself: only what the player can already see.
 */
import {
	CORRECT_B,
	CORRECT_L,
	CORRECT_R,
	CORRECT_SPLIT,
	INCORRECT,
	PRESENT,
	type FEEDBACK,
	type KEYBOARD_FEEDBACK,
	type LetterInfo
} from './types';

export const CLUE_LABELS_KEY = 'clueLabels';

export function ordinal(n: number): string {
	const mod100 = n % 100;
	if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
	switch (n % 10) {
		case 1:
			return `${n}st`;
		case 2:
			return `${n}nd`;
		case 3:
			return `${n}rd`;
		default:
			return `${n}th`;
	}
}

/** One short glyph per clue, shown on tiles and keys in clue-labels mode. */
export const CLUE_SYMBOLS: Record<string, string> = {
	[CORRECT_L]: '←',
	[CORRECT_R]: '→',
	[CORRECT_B]: '↔',
	[CORRECT_SPLIT]: '⇆',
	[PRESENT]: '?',
	[INCORRECT]: '✕'
};

export function clueSymbol(fb: KEYBOARD_FEEDBACK | LetterInfo | undefined): string {
	return (fb && CLUE_SYMBOLS[fb]) || '';
}

/** Describe one tile of a guess: its clue, plus where it counts from. */
export function describeLetterClue(
	fb: FEEDBACK | LetterInfo,
	index: number,
	length: number
): string {
	const fromLeft = ordinal(index + 1);
	const fromRight = ordinal(length - index);
	switch (fb) {
		case CORRECT_B:
			return `green both ways, ${fromLeft} from left and ${fromRight} from right`;
		case CORRECT_L:
			return `green from the left, ${fromLeft} from left`;
		case CORRECT_R:
			return `green from the right, ${fromRight} from right`;
		case PRESENT:
			return 'orange, in the word somewhere else';
		case INCORRECT:
			return 'gray, no match';
		case 'unknown':
			return 'not found';
		default:
			return '';
	}
}

/** A whole guess, spelled out in reading order with each letter's clue. */
export function describeGuess(word: string, feedback: (FEEDBACK | LetterInfo)[]): string {
	const letters = Array.from(word);
	const parts = letters.map((letter, i) => {
		const clue = describeLetterClue(feedback[i], i, letters.length);
		return clue ? `${letter.toUpperCase()} ${clue}` : letter.toUpperCase();
	});
	return `${word}, ${letters.length} letters: ${parts.join('; ')}.`;
}

export function describeKey(letter: string, fb: KEYBOARD_FEEDBACK): string {
	const L = letter.toUpperCase();
	switch (fb) {
		case CORRECT_B:
			return `${L}, green both ways`;
		case CORRECT_L:
			return `${L}, green from the left`;
		case CORRECT_R:
			return `${L}, green from the right`;
		case CORRECT_SPLIT:
			return `${L}, green from the left and from the right`;
		case PRESENT:
			return `${L}, in the word`;
		case INCORRECT:
			return `${L}, not in the word`;
		default:
			return L;
	}
}

/** Lowercase-letter list → "A, B and C". */
function list(letters: Iterable<string>): string {
	const items = Array.from(letters, (l) => l.toUpperCase());
	if (items.length <= 1) return items.join('');
	return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Everything learned so far, as a few sentences: the positions pinned down from
 * each end, which letters are in and out, and the minimum length. Built only
 * from the guesses and their (visible) feedback.
 */
export function summarizeClues(
	guesses: string[],
	guessFeedback: FEEDBACK[][],
	letterFeedback: { [letter: string]: KEYBOARD_FEEDBACK },
	minWordLength: number
): string[] {
	if (!guesses.length) return [];
	const fromLeft = new Map<number, string>();
	const fromRight = new Map<number, string>();
	guesses.forEach((guess, g) => {
		const fb = guessFeedback[g] ?? [];
		Array.from(guess).forEach((letter, i) => {
			if (fb[i] === CORRECT_L || fb[i] === CORRECT_B) fromLeft.set(i + 1, letter);
			if (fb[i] === CORRECT_R || fb[i] === CORRECT_B) fromRight.set(guess.length - i, letter);
		});
	});
	const positions = (map: Map<number, string>) =>
		[...map.entries()]
			.sort(([a], [b]) => a - b)
			.map(([pos, letter]) => `${ordinal(pos)} is ${letter.toUpperCase()}`)
			.join(', ');

	const letters = Object.keys(letterFeedback).sort();
	const present = letters.filter((l) => letterFeedback[l] && letterFeedback[l] !== INCORRECT);
	const absent = letters.filter((l) => letterFeedback[l] === INCORRECT);

	const lines = [
		`The word has at least ${minWordLength} ${minWordLength === 1 ? 'letter' : 'letters'}.`
	];
	if (fromLeft.size) lines.push(`Counting from the left: ${positions(fromLeft)}.`);
	if (fromRight.size) lines.push(`Counting from the right: ${positions(fromRight)}.`);
	if (present.length) lines.push(`In the word: ${list(present)}.`);
	if (absent.length) lines.push(`Not in the word: ${list(absent)}.`);
	return lines;
}
