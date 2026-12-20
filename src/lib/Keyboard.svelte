<script lang="ts">
	import {
		CORRECT_L,
		CORRECT_R,
		CORRECT_B,
		PRESENT,
		INCORRECT,
		CORRECT_SPLIT,
		type KEYBOARD_FEEDBACK
	} from './types';
	import { clueSymbol, describeKey } from './a11y';

	let {
		ondelete,
		oninput,
		onsubmit,
		lastLetter,
		letterFeedback
	}: {
		ondelete: () => void;
		oninput: (ltr: string) => void;
		onsubmit: () => void;
		lastLetter: string;
		letterFeedback: { [key: string]: KEYBOARD_FEEDBACK };
	} = $props();

	let theKeyboard = [
		['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
		['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
		['ENT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'DEL']
	];
</script>

<div class="keyboard" role="group" aria-label="Keyboard">
	{#each theKeyboard as row}
		<div class="row">
			{#each row as key}
				{#if key === 'ENT'}
					<button onclick={onsubmit} aria-label="Enter guess">⏎ </button>
				{:else if key == 'DEL'}
					<button onclick={ondelete} aria-label="Delete letter">⌫</button>
				{:else}
					<button
						class:just-typed={key.toLowerCase() == lastLetter}
						class:present={letterFeedback[key] === PRESENT}
						class:correct-left={letterFeedback[key] === CORRECT_L}
						class:correct-right={letterFeedback[key] === CORRECT_R}
						class:correct-left-and-right={letterFeedback[key] === CORRECT_B}
						class:correct-split={letterFeedback[key] == CORRECT_SPLIT}
						class:incorrect={letterFeedback[key] === INCORRECT}
						aria-label={describeKey(key, letterFeedback[key])}
						onclick={() => oninput(key.toLowerCase())}
						>{key}{#if clueSymbol(letterFeedback[key])}<span
								class="clue-symbol"
								aria-hidden="true">{clueSymbol(letterFeedback[key])}</span
							>{/if}</button
					>
				{/if}
			{/each}
		</div>
	{/each}
</div>

<style>
	.keyboard {
		touch-action: manipulation;
	}
	.row {
		display: flex;
		justify-content: center;
		/* worst case...*/
		flex-wrap: wrap;
	}

	button {
		box-sizing: border-box;
		font-size: 2rem;
		font-weight: bold;
		padding: 8px;
		border-radius: 8px;
		display: grid;
		place-content: center;
		text-align: center;
		/* Adjust width to fit 10 keys */
		width: min(calc((100vw - 3rem) / 10), 4rem);
		height: 3.5rem;
		background: radial-gradient(circle, var(--white) 70%, transparent 100%);
		color: black;
		border: 3px solid #222a;
		transition: border-color 0.3s;
		font-family: 'Indoor Kid Web';
		font-stretch: 130%;
		font-weight: 900;
	}
	.clue-symbol {
		display: none;
	}
	:global(html.clue-labels) button {
		position: relative;
	}
	:global(html.clue-labels) .clue-symbol {
		/* Same black circle as on the tiles, tucked into the key's corner. */
		display: grid;
		place-content: center;
		position: absolute;
		top: -5px;
		right: -5px;
		min-width: 16px;
		height: 16px;
		box-sizing: border-box;
		padding: 0 2px;
		border-radius: 8px;
		background: #111;
		border: 1px solid #fff;
		color: #fff;
		font:
			bold 11px/1 system-ui,
			sans-serif;
		text-shadow: none;
		pointer-events: none;
		z-index: 1;
	}
	button.just-typed {
		border-color: rgba(247, 126, 13, 0.852);
	}
	/* Feedback Styles */
	.present {
		background: radial-gradient(circle, var(--present) 70%, transparent 100%);
		backdrop-filter: blur(2px);
	}

	.incorrect {
		background: var(--incorrect);
		color: #ccc;
		filter: brightness(0.7);
	}

	.correct-left {
		background: linear-gradient(to right, var(--correct) 40%, var(--white) 60%);
	}

	.correct-right {
		background: linear-gradient(to left, var(--correct) 40%, var(--white) 60%);
	}

	.correct-split {
		background: linear-gradient(
			to right,
			var(--correct) 15%,
			/* Green from the left to 40% */ var(--white) 50%,
			/* White in the center from 40% to 60% */ var(--correct) 85%
				/* Green from 60% to the right */
		);
	}

	.correct-left-and-right {
		background: var(--correct);
	}
</style>
