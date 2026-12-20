<script>
	import GuessArea from './GuessArea.svelte';
	import SpeechBubble from './SpeechBubble.svelte';
	import { getGuessConflicts } from './hardMode';
	import { computeFeedback } from './wordFeedback';

	import { onMount } from 'svelte';

	let {
		onClose = () => {}, // Callback for when the tutorial is closed
		accessibleMode = false,
		onAccessibleModeChange = (/** @type {boolean} */ enabled) => {}
	} = $props();

	/** @type {HTMLElement | undefined} */
	let frame = $state();
	onMount(() => {
		// Put keyboard and screen reader users inside the tutorial, and put them
		// back where they were when it closes.
		const previous = /** @type {HTMLElement | null} */ (document.activeElement);
		frame?.focus({ preventScroll: true });
		return () => previous?.focus?.({ preventScroll: true });
	});

	/**
	 * Hard mode feedback for a demo guess that was entered but rejected
	 * @param {{ answer: string, guesses: string[], hardModeGuess?: string }} example
	 */
	function demoConflicts(example) {
		if (!example.hardModeGuess) return null;
		const { guessFeedback } = computeFeedback(example.guesses, example.answer);
		return getGuessConflicts(example.hardModeGuess, example.guesses, guessFeedback);
	}

	const tutorialSteps = [
		{
			text: "Welcome to Foggle! It's like wordle, but you're guessing in the fog, trying to figure out both the word and its length.",
			position: 'left'
		},
		{
			text: "It's a little trickier though, so you're going to want to learn how it works. Scroll down to see the tutorial!",
			position: 'right'
		},
		{
			text: 'The basics are familiar: guess letters right, and they turn green...',
			position: 'right',
			example: {
				answer: 'foggy',
				guesses: ['funky', 'fools', 'foggy'],
				caption: "The green 'f' and 'y' show correct letters in the correct positions."
			}
		},
		{
			example: {
				answer: 'foggy',
				guesses: ['grove', 'often'],
				caption: 'Orange shows letters are present in the answer, but misplaced'
			}
		},
		{
			text: "But what happens if your guess isn't the same length as the word...",
			position: 'right'
		},
		{
			text: 'In that case, the word could match from the left...',
			position: 'left',
			example: {
				answer: 'foggy',
				guesses: ['fog', 'foggy'],
				justify: 'left'
			}
		},
		{
			text: 'Or it could match from the right...',
			position: 'right',
			example: {
				answer: 'foggy',
				guesses: ['shy', 'foggy'],
				justify: 'right'
			}
		},
		{
			text: 'Or it could match from multiple spots!',
			position: 'left',
			example: {
				answer: 'foggy',
				size: 1.5,
				guesses: ['fetchingly', 'foggy'],
				justify: 'alternate',
				caption:
					'You can use the left/right to shift the words and see how the letters line up!'
			}
		},
		{
			text: 'Usually a solid green means you have the right length, but not always!',
			position: 'left',

			example: {
				answer: 'foggy',
				guesses: ['high', 'foggy'],
				justify: 'alternate',
				caption:
					"'G' is solid green because it's both the third from the left and the second from the right, even though the guess length is wrong."
			}
		},
		{
			text: 'A single letter in the answer might match in two different positions in the guess!',
			position: 'right',
			example: {
				answer: 'foggy',
				size: 1.5,
				guesses: ['farfalle', 'farflung', 'foggy'],
				justify: 'alternate',
				caption:
					"'F' is green in two places because it matches as the first from the left and the fifth from the right. Click 'left' and 'right' to see the letters line up!"
			}
		},
		{
			text: "Things can get hard to wrap your brain around when you match from both sides, especially if they're not right at the edges.",
			position: 'right',
			example: {
				answer: 'foggy',
				size: 1.3,
				guesses: ['frightful', 'regretfully', 'foggy'],
				justify: 'alternate',
				caption: "Click the 'left' and 'right' buttons to see how this works!"
			}
		},
		{
			text: "In hard mode, the game won't let you enter a guess that couldn't fit. But it doubles as 'explainer' mode, because it will tell you why.",
			position: 'left',
			example: {
				answer: 'foggy',
				guesses: ['fools'],
				hardModeGuess: 'focus',
				caption: "The 'S' in FOOLS was gray, so FOCUS can't be the answer."
			}
		},
		{
			text: 'Sometimes the reason will surprise you!',
			position: 'right',
			example: {
				answer: 'foggy',
				guesses: ['astonish'],
				hardModeGuess: 'boggle',
				caption:
					"The 'O' in BOGGLE is 5th from the right, just like the 'O' in ASTONISH. Since the 'O' was not green on the right, BOGGLE can't fit."
			}
		},
		{
			position: 'left',
			example: {
				answer: 'foggy',
				guesses: ['astonish'],
				hardModeGuess: 'befog',
				caption:
					"The 'O' in BEFOG is 4th from the left, just like the 'O' in ASTONISH. Since the 'O' was not green on the left, BEFOG can't fit either."
			}
		},
		{
			text: 'Finally, the game will show you blank letters showing you how long you know the answer must be based on your guesses so far.',
			position: 'left'
		},
		{
			text: 'Just like regular wordle, you get six guesses to get the word.',
			position: 'center'
		},
		{
			text: '(hint: long words will give you a lot more information!)',
			position: 'right'
		}
	];
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape') onClose();
	}}
/>

<div
	class="tutorial-frame"
	role="dialog"
	aria-modal="true"
	aria-labelledby="tutorial-title"
	tabindex="-1"
	bind:this={frame}
>
	<h2 id="tutorial-title" class="sr-only">How to play Foggle</h2>
	<div class="tutorial">
		{#each tutorialSteps as step, i}
			<div
				class="step"
				class:left={step.position === 'left'}
				class:right={step.position === 'right'}
			>
				{#if step.text}
					<SpeechBubble position={step.position}>
						{step.text}
					</SpeechBubble>
				{/if}
				{#if step.example}
					{@const nletters = Math.max(
						...[...step.example.guesses, step.example.hardModeGuess ?? ''].map(
							(guess) => guess.length
						)
					)}
					<SpeechBubble
						position={step.position}
						maxWidth={`min(85vw,${nletters * 3.5}rem)`}
					>
						<GuessArea
							guesses={step.example.guesses}
							theWord={step.example.answer}
							isRight={!step.example.showGuess && !step.example.hardModeGuess}
							isDemo={true}
							nextGuess={step.example.hardModeGuess ?? ''}
							guessConflicts={demoConflicts(step.example)}
							isInvalid={false}
							justify={step.example.justify}
							letterSize={step.example.size || 1.5}
						/>

						{#if step.example.caption}
							<p>{step.example.caption}</p>
						{/if}
					</SpeechBubble>
				{/if}
			</div>
		{/each}
		<SpeechBubble>
			<label class="a11y-option">
				<input
					type="checkbox"
					checked={accessibleMode}
					onchange={(e) => onAccessibleModeChange(e.currentTarget.checked)}
				/>
				<span>
					<b>Accessible mode</b><br />
					<span class="a11y-option-detail"
						>Adds symbols to the clues (← green from the left, → from the right, ↔ both
						ways, ? in the word, ✕ no match) so you don't need to tell the colors apart,
						and a text box for typing guesses with a screen reader. You can also switch
						it with the little person icon at the top of the game.</span
					>
				</span>
			</label>
		</SpeechBubble>
		<button onclick={onClose}>Now let's play!</button>

		<SpeechBubble>
			<p>
				By <a target="_blank" href="https://www.tomhinkle.net">Tom Hinkle</a>. Font face is
				the fabulous <b>Indoor Kid</b> by
				<a target="_blank" href="https://djr.com">David Jonathan Ross.</a>
				If you want another fun wordle variant, check out my game
				<a target="_blank" href="https://www.nordle.us">Nordle</a>
				where you can play any number of simultaneous wordles, or you can try my boggle-like
				game in development,
				<a href="https://word-fall.netlify.app" target="_blank">Word Fall</a>
			</p>
		</SpeechBubble>

		<button class="close-btn" onclick={onClose} aria-label="Close tutorial">&times;</button>
	</div>
</div>

<style>
	button {
		font-size: 2rem;
		padding: 1rem 2rem;
		border-radius: 2rem;
		border: none;
		background: #ff542e;
		color: #fff;
		cursor: pointer;
		font-family: 'Indoor Kid Web';
		transition: transform 0.2s;
		margin-bottom: 30vh;
	}
	button:hover {
		transform-origin: center;
		transform: scale(1.1);
		text-decoration: wavy underline;
	}
	.a11y-option {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
		font-size: 1.1rem;
		cursor: pointer;
	}
	.a11y-option input {
		width: 1.3rem;
		height: 1.3rem;
		margin-top: 0.2rem;
		flex-shrink: 0;
	}
	.a11y-option-detail {
		font:
			0.95rem/1.35 system-ui,
			sans-serif;
	}
	.tutorial-frame:focus {
		outline: none;
	}
	.tutorial-frame {
		position: fixed;
		width: 100vw;
		height: 100dvh;
		top: 0;
		left: 0;
		z-index: 3;
		background: #222222f5;
		display: grid;
		place-content: start center;
		font-family: 'Indoor Kid Web';
		overflow-y: auto;
		overflow-x: hidden;
	}
	.tutorial {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2rem;
		padding: 1rem;
		max-width: 40rem;
		margin: 0 auto;
		position: relative;
	}

	.step {
		display: flex;
		margin-bottom: 10dvh;
		flex-direction: column;
		align-items: flex-start;
	}
	@supports (animation-timeline: view(block)) {
		.step {
			animation: fade-in 1s both;
			animation-timeline: view(block);
		}
	}
	.step.right {
		animation-name: fade-in-right;
	}
	.step.left {
		animation-name: fade-in-left;
	}

	.step:first-child {
		margin-top: calc(50dvh - 50%);
		--margin-bottom: 0dvh;
	}

	.caption {
		margin-top: 0.5rem;
		font-size: 0.9rem;
		color: #aaa;
	}

	.close-btn {
		font-size: 1rem;
		padding: 0.5rem 1rem;
		border-radius: 8px;
		border: none;
		background: #444;
		color: #fff;
		cursor: pointer;
		position: fixed;
		top: 10px;
		right: 10px;
	}

	.close-btn:hover {
		background: #242;
	}
	@keyframes fade-in {
		0% {
			opacity: 0;
			transform: rotateX(90deg);
		}
		20% {
			opacity: 1;
			transform: rotateX(70deg);
		}
		40% {
			opacity: 1;
			transform: rotateX(0deg);
		}
		80% {
			opacity: 1;
			transform: rotateX(0deg);
		}
		100% {
			opacity: 0;
			transform: rotateX(90deg);
		}
	}
	@keyframes fade-in-right {
		0% {
			opacity: 0;
			transform: translateX(50vw);
		}
		25% {
			opacity: 1;
			transform: translateY(0);
		}
		75% {
			opacity: 1;
			transform: translateY(0);
		}
		100% {
			opacity: 0;
			transform: translateX(50vw);
		}
	}
	@keyframes fade-in-left {
		0% {
			opacity: 0;
			transform: translateX(-50vw);
		}
		25% {
			opacity: 1;
			transform: translateY(0);
		}
		75% {
			opacity: 1;
			transform: translateY(0);
		}
		100% {
			opacity: 0;
			transform: translateX(-50vw);
		}
	}

	a {
		display: inline-block;
		color: inherit;
		text-decoration-style: wavy;
		transition: transform 300ms;
	}
	a:hover {
		transform: scale(1.05);
		transform-origin: center;
	}
</style>
