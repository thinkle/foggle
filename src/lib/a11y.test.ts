import { describe, expect, it } from 'vitest';
import { describeGuess, describeKey, ordinal, summarizeClues } from './a11y';
import { computeFeedback } from './wordFeedback';
import { CORRECT_SPLIT, INCORRECT, PRESENT } from './types';

describe('ordinal', () => {
	it('handles teens and tens', () => {
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual([
			'1st',
			'2nd',
			'3rd',
			'4th',
			'11th',
			'12th',
			'13th',
			'21st',
			'22nd',
			'23rd'
		]);
	});
});

describe('describeGuess', () => {
	it('reads letters in order with their clue and the end they count from', () => {
		const { guessFeedback } = computeFeedback(['funky'], 'foggy');
		expect(describeGuess('funky', guessFeedback[0])).toBe(
			'funky, 5 letters: F green both ways, 1st from left and 5th from right; U gray, no match; N gray, no match; K gray, no match; Y green both ways, 5th from left and 1st from right.'
		);
	});

	it('describes one-sided greens from the side that matched', () => {
		const { guessFeedback } = computeFeedback(['shy'], 'foggy');
		expect(describeGuess('shy', guessFeedback[0])).toBe(
			'shy, 3 letters: S gray, no match; H gray, no match; Y green from the right, 1st from right.'
		);
		const left = computeFeedback(['fog'], 'foggy').guessFeedback[0];
		expect(describeGuess('fog', left)).toContain('G green from the left, 3rd from left');
	});

	it('describes present letters', () => {
		const { guessFeedback } = computeFeedback(['grove'], 'foggy');
		expect(describeGuess('grove', guessFeedback[0])).toContain(
			'G orange, in the word somewhere else'
		);
	});
});

describe('describeKey', () => {
	it('names the letter and its state', () => {
		expect(describeKey('a', undefined)).toBe('A');
		expect(describeKey('a', INCORRECT)).toBe('A, not in the word');
		expect(describeKey('a', PRESENT)).toBe('A, in the word');
		expect(describeKey('a', CORRECT_SPLIT)).toBe('A, green from the left and from the right');
	});
});

describe('summarizeClues', () => {
	it('is empty before any guess', () => {
		expect(summarizeClues([], [], {}, 1)).toEqual([]);
	});

	it('collects positions from each end and letters in and out', () => {
		const guesses = ['fog', 'shy'];
		const fb = computeFeedback(guesses, 'foggy');
		const lines = summarizeClues(
			guesses,
			fb.guessFeedback,
			fb.letterFeedback,
			fb.minWordLength
		);
		expect(lines).toContain('Counting from the left: 1st is F, 2nd is O, 3rd is G.');
		expect(lines).toContain('Counting from the right: 1st is Y.');
		expect(lines).toContain('In the word: F, G, O and Y.');
		expect(lines).toContain('Not in the word: H and S.');
		expect(lines[0]).toMatch(/^The word has at least \d+ letters?\.$/);
	});
});
