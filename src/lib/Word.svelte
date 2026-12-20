<script lang="ts">
	import { CORRECT_L, CORRECT_R, CORRECT_B, PRESENT, INCORRECT } from './types';
	import ClueBorder from './ClueBorder.svelte';
	import type { ClueMark } from './hardMode';
	import type { FEEDBACK, LetterInfo } from './types';
	import { clueSymbol, describeGuess } from './a11y';

	const NOANSWER = '';
	let {
		word,
		answer,
		feedback,
		align = 'center',
		animate = false,
		clueMarks = undefined,
		label = undefined
	}: {
		word: string | string[];
		answer: string | null;
		feedback?: (FEEDBACK | LetterInfo)[];
		align?: 'left' | 'right' | 'center';
		animate?: boolean;
		clueMarks?: ClueMark[][];
		/** What screen readers hear instead of the tiles. */
		label?: string;
	} = $props();

	// Screen readers get the word in reading order with each clue spelled out;
	// the tiles themselves are hidden from them, since right-aligned rows hold
	// their letters in reverse order.
	let srText = $derived(
		label ??
			(feedback
				? describeGuess(Array.from(word).join(''), feedback)
				: Array.from(word).join(''))
	);

	// For RTL, reverse the array for correct wrapping
	let letters = $derived(align === 'right' ? Array.from(word).reverse() : Array.from(word));
	let hasFeedback = !!feedback;
</script>

<div
	class="wordrow {align}"
	class:animate
	class:no-feedback={!hasFeedback}
	{...align === 'right' ? { dir: 'rtl' } : {}}
>
	<span class="sr-only" dir="ltr">{srText}</span>
	{#each letters as letter, i (align === 'right' ? word.length - 1 - i : i)}
		{@const origIndex = align === 'right' ? word.length - 1 - i : i}
		{@const letterNum = align === 'right' ? letters.length - i : i + 1}
		<div
			class="letter"
			aria-hidden="true"
			class:no-anim={!animate}
			class:conflicting={!!clueMarks?.[origIndex]?.length}
			style="--letter-num: {letterNum}"
			class:present={feedback && feedback[origIndex] === PRESENT}
			class:correct-left={feedback && feedback[origIndex] === CORRECT_L}
			class:correct-right={feedback && feedback[origIndex] === CORRECT_R}
			class:correct-left-and-right={feedback && feedback[origIndex] === CORRECT_B}
			class:incorrect={feedback && feedback[origIndex] === INCORRECT}
		>
			{letter}
			{#if feedback && clueSymbol(feedback[origIndex])}
				<span class="clue-symbol">{clueSymbol(feedback[origIndex])}</span>
			{/if}
			{#each clueMarks?.[origIndex] ?? [] as mark}
				<ClueBorder {mark} />
			{/each}
		</div>
	{/each}
</div>

<style>
	:root {
		--correct: #0e6a23db;
		--present: #ea842bc2;
		--incorrect: #6c757d;
		--white: #f1edede1;
		--ltr-height: 1.5em;
		--ltr-width: 1.5em;
		--font-size: 2rem;
		--letter-delay: 200ms;
	}
	@media (max-width: 480px) {
		:root {
			--ltr-width: 1.2em;
			--ltr-height: 1.2em;
		}
	}

	.wordrow {
		display: flex;
		gap: calc(4px * var(--stretch, 1));
		flex-wrap: wrap;
		justify-content: start;
		width: 100%;
	}
	.wordrow.right {
		direction: rtl;
		text-align: right;
	}
	.wordrow.left {
		direction: ltr;
		text-align: left;
	}
	.wordrow.center {
		direction: ltr;
		text-align: center;
		justify-content: center;
	}

	.letter {
		font-family: 'Indoor Kid Web';
		font-size: var(--font-size, 2rem);
		font-weight: bold;
		padding: 8px;
		border-radius: 8px;
		display: grid;
		place-content: center;
		text-align: center;
		width: var(--ltr-width);
		height: var(--ltr-height);
		background: radial-gradient(circle, var(--white) 70%, transparent 100%);
		text-shadow: 2px 2px 3px rgba(255, 255, 255, 0.644);
		color: #224;
		box-sizing: border-box;
		animation-name: pop-in;
		animation-duration: 300ms;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay));
	}

	.letter.conflicting {
		position: relative;
	}

	/* Clue-labels mode (off by default): a small symbol on each tile so the
	   clues don't depend on telling green, orange and gray apart. */
	.clue-symbol {
		display: none;
	}
	:global(html.clue-labels) .letter {
		position: relative;
	}
	:global(html.clue-labels) .wordrow:not(.no-feedback) .letter {
		margin-bottom: 11px;
	}
	:global(html.clue-labels) .clue-symbol {
		display: grid;
		place-content: center;
		position: absolute;
		/* Hangs just below the tile, centered, so it doesn't cover the letter
		   and isn't clipped at the sides of the guess list. */
		top: calc(100% - 4px);
		left: 50%;
		transform: translateX(-50%);
		min-width: 1.25em;
		height: 1.25em;
		box-sizing: border-box;
		padding: 0 0.15em;
		border-radius: 0.65em;
		background: #111;
		border: 1px solid #fff;
		color: #fff;
		font:
			bold max(0.5em, 11px) / 1 system-ui,
			sans-serif;
		text-shadow: none;
		direction: ltr;
		pointer-events: none;
		z-index: 1;
	}

	/* Feedback Styles */
	.present {
		background: radial-gradient(circle, var(--present) 70%, transparent 100%);
		backdrop-filter: blur(2px);
		animation-name: pop-in, fade-to-present;
		animation-duration: 300ms, 300ms;
		animation-timing-function: ease-out, ease-out;
		animation-fill-mode: both, both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay)),
			calc(var(--letter-num, 1) * var(--letter-delay));
		color: var(--white);
	}

	.incorrect {
		background: var(--incorrect);
		color: #ffffff;
		filter: brightness(0.7);
		animation-name: pop-in, fade-to-incorrect;
		animation-duration: 300ms, 300ms;
		animation-timing-function: ease-out, ease-out;
		animation-fill-mode: both, both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay)),
			calc(var(--letter-num, 1) * var(--letter-delay));
	}

	.correct-left {
		background: linear-gradient(to right, var(--correct) 40%, var(--incorrect) 60%);
		color: var(--white);
		animation-name: pop-in, fade-to-correct-left;
		animation-duration: 300ms, 300ms;
		animation-timing-function: ease-out, ease-out;
		animation-fill-mode: both, both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay)),
			calc(var(--letter-num, 1) * var(--letter-delay));
	}

	.correct-right {
		background: linear-gradient(to left, var(--correct) 40%, var(--incorrect) 60%);
		color: var(--white);
		animation-name: pop-in, fade-to-correct-right;
		animation-duration: 300ms, 300ms;
		animation-timing-function: ease-out, ease-out;
		animation-fill-mode: both, both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay)),
			calc(var(--letter-num, 1) * var(--letter-delay));
	}

	.correct-left-and-right {
		background: var(--correct);
		border: 3px solid var(--correct);
		animation-name: pop-in, fade-to-correct-both;
		animation-duration: 300ms, 300ms;
		animation-timing-function: ease-out, ease-out;
		animation-fill-mode: both, both;
		animation-delay: calc(var(--letter-num, 1) * var(--letter-delay)),
			calc(var(--letter-num, 1) * var(--letter-delay));
	}

	@keyframes pop-in {
		0% {
			transform: scale(0.5);
			color: transparent;
			opacity: 0;
		}
		100% {
			transform: scale(1);
			color: rgb(255, 255, 255);
			text-shadow: 2px 2px 3px rgba(18, 54, 1, 0.644);
			opacity: 1;
		}
	}

	@keyframes fade-to-present {
		from {
			background: transparent;
		}
		to {
			background: radial-gradient(circle, var(--present) 70%, transparent 100%);
		}
	}

	@keyframes fade-to-incorrect {
		from {
			background: transparent;
		}
		to {
			background: var(--incorrect);
		}
	}

	@keyframes fade-to-correct-left {
		from {
			background: transparent;
		}
		to {
			background: linear-gradient(to right, var(--correct) 40%, var(--incorrect) 60%);
		}
	}

	@keyframes fade-to-correct-right {
		from {
			background: transparent;
		}
		to {
			background: linear-gradient(to left, var(--correct) 40%, var(--incorrect) 60%);
		}
	}

	@keyframes fade-to-correct-both {
		from {
			background: transparent;
		}
		to {
			background: var(--correct);
		}
	}

	.wordrow.no-feedback .letter {
		animation: none !important;
	}

	.letter.no-anim {
		animation: none !important;
		animation-name: none !important;
		/* Always apply feedback colors and text-shadow even if animation is off */
		color: #224;
		text-shadow: 2px 2px 3px rgba(255, 255, 255, 0.644);
	}

	.letter.no-anim.present,
	.letter.no-anim.correct-left,
	.letter.no-anim.correct-right,
	.letter.no-anim.correct-left-and-right {
		color: var(--white);
		text-shadow: 2px 2px 3px rgba(18, 54, 1, 0.644);
	}
	.letter.no-anim.incorrect {
		color: #fff;
		text-shadow: 2px 2px 3px rgba(18, 54, 1, 0.644);
	}
</style>
