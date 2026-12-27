<script lang="ts">
	import { setSavedGame } from './../lib/gameInProgress';
	import GuessArea from '../lib/GuessArea.svelte';
	import Tutorial from './../lib/Tutorial.svelte';
	import Keyboard from '../lib/Keyboard.svelte';
	import { getExtraGameByIdentifier, isValid } from '$lib/words';
	import { onMount } from 'svelte';
	import { getGuessConflicts, playedWholeGameHard } from '$lib/hardMode';
	import { computeFeedback } from '$lib/wordFeedback';
	import EndScreen from '$lib/EndScreen.svelte';
	import type { Game } from '$lib/types';
	import { gameManager } from '$lib/gameManager.svelte';
	import { getWordIdentifier } from '$lib/encoder';
	import { getArchiveGame } from '$lib/gameInProgress';
	import { getDayIndex, getDateForDayIndex } from '../wordlists/magicNumber';
	import { getDailyWord } from '$lib/words';
	import { CLUE_LABELS_KEY, describeGuess, summarizeClues } from '$lib/a11y';
	import { tick } from 'svelte';

	let theGame: Game = $state({
		id: 9999999,
		type: 'extra',
		word: 'filler'
	});

	let { id: puzzleId, word: theWord, type: mode } = $derived(theGame);
	let isArchive = $derived(!!theGame.archive);
	let archiveDate = $derived(
		isArchive
			? getDateForDayIndex(puzzleId).toLocaleDateString('en-US', {
					month: 'short',
					day: 'numeric',
					year: 'numeric'
				})
			: ''
	);

	let guesses: string[] = $state([]);
	let nextGuess: string = $state('');
	let isInvalid: boolean = $state(false);
	let hardMode = $state(false);
	let guessConflicts = $state<ReturnType<typeof getGuessConflicts>>(null);
	let offerNewGameAvailable: boolean = $state(false);
	let isRight = $derived(guesses[guesses.length - 1] === theWord);
	// Earned by guesses that never broke the hard-mode rules, checked against the
	// guesses themselves so it survives reloads, legacy saves and mode switches.
	let hardModeWin = $derived(isRight && playedWholeGameHard(guesses, theWord));
	let initialized = $state(false);
	let playedDaily: boolean = $state(false);
	let copiedShareLink = $state(false);
	let copiedShareLinkTimeout: number | null = null;
	const HARD_MODE_KEY = 'hardMode';
	// Accessible mode: clue symbols on tiles and keys, plus a text box for typing
	// guesses (screen readers swallow letter keys outside of a text field).
	let accessibleMode = $state(false);
	// Spoken by the polite live region below.
	let announcement = $state('');
	const baseUrl = 'https://www.fogglegame.com';
	// feedback object
	let feedback = $derived(computeFeedback(guesses, theWord));
	// shorthand
	let { letterFeedback, progress, minWordLength, letterKnowledge } = $derived(feedback);

	onMount(() => {
		hardMode = localStorage.getItem(HARD_MODE_KEY) === 'true';
		accessibleMode = localStorage.getItem(CLUE_LABELS_KEY) === 'true';
		if (localStorage.getItem('seenTutorial')) {
			showTutorial = false;
		}
		gameManager.setNewDailyCallback(() => {
			// If a daily is available we offer it...
			playedDaily = false;
			offerNewGameAvailable = true;
		});
		let gameAndGuesses = gameManager.loadInitialGame();
		const shareIdentifier = new URL(window.location.href).searchParams.get('p');
		if (shareIdentifier) {
			const sharedGame = getExtraGameByIdentifier(shareIdentifier);
			if (sharedGame) {
				gameManager.setMode('extra');
				gameAndGuesses = { ...sharedGame, guesses: [] };
			} else {
				console.warn('Shared puzzle not found for identifier:', shareIdentifier);
			}
		}

		const archiveParam = new URL(window.location.href).searchParams.get('d');
		const archiveId = archiveParam === null ? NaN : Number(archiveParam);
		if (Number.isInteger(archiveId) && archiveId >= 0 && archiveId < getDayIndex()) {
			const started = getArchiveGame(archiveId);
			gameAndGuesses = {
				id: archiveId,
				type: 'daily',
				word: started?.currentWord || getDailyWord(getDateForDayIndex(archiveId)),
				guesses: started?.guesses ?? [],
				archive: true
			};
		}

		guesses = gameAndGuesses.guesses;
		theGame = gameAndGuesses;
		initialized = true;
	});

	function backToToday() {
		gameManager.setMode('daily');
		const g = gameManager.getDailyGame();
		window.history.replaceState({}, '', '/');
		theGame = g;
		guesses = g.guesses;
		editGuess('');
	}

	$effect(() => {
		if (initialized) {
			setSavedGame({
				currentWord: theWord,
				guesses: guesses,
				puzzleType: mode,
				puzzleId: puzzleId,
				archive: isArchive
			});
		}
	});

	let titleFilter = $derived.by(() => {
		if (isRight || guesses.length == 0) {
			return 'none';
		} else {
			let blur = 4 * (1 - progress);
			return `blur(${blur}px)`;
		}
	});

	function interpolateColor(start: number[], end: number[], factor: number): number[] {
		let result = start.slice();
		for (let i = 0; i < 3; i++) {
			result[i] = Math.round(result[i] + factor * (end[i] - start[i]));
		}
		return result;
	}

	function buildPuzzleShareLink() {
		const identifier = getWordIdentifier(theWord);
		return `${baseUrl}/?p=${encodeURIComponent(identifier)}`;
	}

	async function copyPuzzleShareLink() {
		const link = buildPuzzleShareLink();
		try {
			if (navigator?.clipboard?.writeText) {
				await navigator.clipboard.writeText(link);
			} else {
				window.prompt('Copy this link:', link);
			}
			copiedShareLink = true;
			if (copiedShareLinkTimeout) {
				clearTimeout(copiedShareLinkTimeout);
			}
			copiedShareLinkTimeout = window.setTimeout(() => {
				copiedShareLink = false;
				copiedShareLinkTimeout = null;
			}, 1500);
		} catch (err) {
			console.error('Failed to copy link:', err);
			window.prompt('Copy this link:', link);
		}
	}

	let backgroundAdjustments = $derived.by(() => {
		if (guesses.length == 0) {
			return '';
		} else if (!isRight) {
			// Otherwise, adjust based on progress
			// Out baseline goes from...
			// 3,10,38 -> 63,64,74 -> 181,184,183
			// So we can do a linear interpolation between these
			// three colors and
			let startOne = [3, 10, 38];
			let endOne = [3, 10, 85];
			let startTwo = [63, 64, 74];
			let endTwo = [14, 56, 190];
			let startThree = [181, 184, 183];
			let endThree = [56, 206, 235];
			let progressPercentage = progress;
			// So we move progressPercentage of the way from startOne to endOne, etc.
			let stopOne = interpolateColor(startOne, endOne, progressPercentage);
			let stopTwo = interpolateColor(startTwo, endTwo, progressPercentage);
			let stopThree = interpolateColor(startThree, endThree, progressPercentage);
			// Now build the gradient
			let gradient = `linear-gradient(to bottom, rgb(${stopOne.join(',')}), rgb(${stopTwo.join(',')}), rgb(${stopThree.join(',')}))`;
			let bg = `background-image: ${gradient}, url('/fog.svg');`;
			return bg;
		} else if (isRight) {
			// complete puzzle background is...
			// clear blue sky linear gradient
			let gradient = `linear-gradient(to bottom,  rgb(3, 10, 85), rgb(14, 56, 190), rgb(56, 206, 235))`;
			let bg = `background-image: ${gradient}, url('/fog.svg');`;

			let positions = `background-position: center bottom, center ${window.innerHeight}px`; // animate fog off
			return `${bg} ; ${positions} ; background-repeat: no-repeat;`;
		}
	});

	$effect(() => {
		document.documentElement.classList.toggle('clue-labels', accessibleMode);
	});

	function setAccessibleMode(enabled: boolean) {
		accessibleMode = enabled;
		localStorage.setItem(CLUE_LABELS_KEY, String(enabled));
	}

	/** Say something through the live region, even if it's the same as last time. */
	let announcementTimeout: number | null = null;
	async function announce(message: string) {
		announcement = '';
		await tick();
		announcement = message;
		// Clear it once it's been spoken, so someone reading through the page
		// doesn't hear the same guess again here and on its row.
		if (announcementTimeout) clearTimeout(announcementTimeout);
		announcementTimeout = window.setTimeout(() => {
			announcement = '';
			announcementTimeout = null;
		}, 8000);
	}

	let clueSummary = $derived(
		summarizeClues(guesses, feedback.guessFeedback, letterFeedback, minWordLength)
	);

	function clearGuessFeedback() {
		isInvalid = false;
		guessConflicts = null;
	}

	function setHardMode(enabled: boolean) {
		hardMode = enabled;
		localStorage.setItem(HARD_MODE_KEY, String(enabled));
		clearGuessFeedback();
	}

	function editGuess(word: string) {
		nextGuess = word;
		clearGuessFeedback();
	}

	function submitGuess() {
		if (!initialized || showTutorial || isRight || guesses.length >= 6) return;
		clearGuessFeedback();
		if (!isValid(nextGuess)) {
			isInvalid = true;
			announce(nextGuess ? `${nextGuess} is not in the word list.` : 'Type a word first.');
			return;
		}
		if (hardMode) {
			guessConflicts = getGuessConflicts(nextGuess, guesses, feedback.guessFeedback);
			if (guessConflicts) return;
		}
		const guess = nextGuess;
		guesses = [...guesses, guess];
		editGuess('');
		const n = guesses.length;
		let message = `Guess ${n} of 6: ${describeGuess(guess, feedback.guessFeedback[n - 1])}`;
		if (isRight) {
			message += ` Solved in ${n} ${n === 1 ? 'guess' : 'guesses'}! The fog has lifted.`;
		} else if (n >= 6) {
			message += ` Out of guesses. The word was ${theWord}.`;
		} else {
			message += ` ${6 - n} ${6 - n === 1 ? 'guess' : 'guesses'} left.`;
		}
		announce(message);
	}

	// Whether focus last moved by mouse/touch (vs. Tab), for the Enter key below.
	let focusedByPointer = true;

	// Handle keydown events
	function handleKeydown(event: KeyboardEvent) {
		if (showTutorial || isRight || guesses.length >= 6) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		// Text fields (the accessible-mode guess box) handle their own typing.
		if (target?.closest('input:not([type=checkbox]), textarea, select, [contenteditable]')) {
			return;
		}
		const key = event.key.toLowerCase();
		if (key === 'tab') focusedByPointer = false;
		// A control reached with the keyboard (Tab) should do its own thing on
		// Enter, so keyboard users can press the on-screen keys and buttons. A
		// control that was merely clicked keeps the old behavior: Enter submits.
		if (key === 'enter' && target?.closest('button, a') && !focusedByPointer) {
			return;
		}

		if (/^[a-z]$/.test(key)) {
			// If the key is a letter, add it to the guess
			editGuess(nextGuess + key);
		} else if (key === 'backspace' || key === 'delete') {
			// Handle backspace or delete
			editGuess(nextGuess.slice(0, -1));
		} else if (key === 'enter') {
			// Handle submit
			submitGuess();
			event.preventDefault();
		}
	}

	let showTutorial = $state(true);
</script>

{#if showTutorial}
	<Tutorial
		{accessibleMode}
		onAccessibleModeChange={setAccessibleMode}
		onClose={() => {
			showTutorial = false;
			localStorage.setItem('seenTutorial', 'true');
		}}
	/>
{:else}{/if}
<main style={backgroundAdjustments} inert={showTutorial}>
	<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
	<div class="top">
		<span class="mode">
			{#if isArchive}
				<button
					id="daily-toggle"
					class="daily"
					onclick={backToToday}
					aria-label="Back to today's daily puzzle"
				>
					{new Date().toLocaleDateString('en-US', { month: 'numeric', day: '2-digit' })}
				</button>
			{:else if mode === 'daily'}
				<button
					id="daily-toggle"
					class="daily"
					aria-label="Daily puzzle. Switch to unlimited mode"
					onclick={() => {
						gameManager.setMode('extra');
						const g = gameManager.getNewExtraGame();
						theGame = g;
						guesses = g.guesses;
						editGuess('');
					}}
				>
					{new Date().toLocaleDateString('en-US', { month: 'numeric', day: '2-digit' })}
				</button>
			{:else}
				<button
					id="daily-toggle"
					class="infinite"
					aria-label="Unlimited mode. Switch to the daily puzzle"
					onclick={() => {
						gameManager.setMode('daily');
						const g = gameManager.getDailyGame();
						theGame = g;
						guesses = g.guesses;
						editGuess('');
					}}
				>
					∞
				</button>
			{/if}
			{#if isArchive}
				<label for="daily-toggle">Daily #{puzzleId + 1} · {archiveDate}, archive</label>
				<br />
				<button class="detail back-today" onclick={backToToday}
					>Back to today's daily</button
				>
			{:else if mode === 'daily'}
				<label for="daily-toggle">Daily Puzzle</label>
				<b>#{puzzleId + 1}</b>
			{:else if mode === 'extra'}
				<span class="puzzle-share-wrap" class:copied={copiedShareLink}>
					<button
						class="puzzle-share"
						onclick={copyPuzzleShareLink}
						aria-label="Copy puzzle link"
					>
						#{getWordIdentifier(theWord)}
					</button>
					<span class="puzzle-share-tooltip">
						{copiedShareLink ? 'Copied' : 'Copy link to puzzle'}
					</span>
				</span>
				<br />
				<label class="detail" for="daily-toggle"> Unlimited Mode </label>
			{/if}
		</span>
		<div class="title-box">
			<h1 style:--title-filter={titleFilter}>
				<span class="sr-only">Foggle</span><span aria-hidden="true"
					>Fo<span class="g">g</span>gle</span
				>
			</h1>
			{#if offerNewGameAvailable && mode !== 'daily'}
				<button
					class="cta"
					onclick={() => {
						gameManager.setMode('daily');
						const g = gameManager.getDailyGame();
						theGame = g;
						guesses = g.guesses;
						editGuess('');
						offerNewGameAvailable = false;
					}}>New Daily Puzzle Available!</button
				>
			{/if}
		</div>
		<div class="controls">
			<label class="hard-mode">
				<input
					type="checkbox"
					checked={hardMode}
					disabled={!initialized}
					onchange={(event) => setHardMode(event.currentTarget.checked)}
				/>
				<span class="hard-mode-check" aria-hidden="true"></span>
				Hard mode
			</label>
			<span class="header-icons">
				<a
					class="tutorial-button archive-button"
					href="/archive"
					aria-label="Archive"
					data-tooltip="Archive"
					title="Archive"
				>
					<svg
						viewBox="0 0 24 24"
						width="1.4rem"
						height="1.4rem"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<rect x="3" y="5" width="18" height="16" rx="2" />
						<path d="M3 10h18M8 3v4M16 3v4" />
					</svg>
				</a>
				<button
					class="tutorial-button archive-button a11y-button"
					class:on={accessibleMode}
					aria-pressed={accessibleMode}
					onclick={() => setAccessibleMode(!accessibleMode)}
					aria-label="Accessible mode: clue symbols and a text box for guesses"
					title={accessibleMode ? 'Accessible mode: on' : 'Accessible mode: off'}
				>
					<svg
						viewBox="0 0 24 24"
						width="1.5rem"
						height="1.5rem"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<circle cx="12" cy="4" r="1.6" fill="currentColor" stroke="none" />
						<path
							d="M5 8.5c2.3.7 4.6 1 7 1s4.7-.3 7-1M12 9.5v5M12 14.5l-3 6.5M12 14.5l3 6.5"
						/>
					</svg>
				</button>
				<button
					class="tutorial-button"
					onclick={() => (showTutorial = true)}
					aria-label="How to play"
					data-tooltip="Show Tutorial">?</button
				>
			</span>
		</div>
	</div>

	{#key theWord}
		<GuessArea {theWord} {guesses} {isInvalid} {isRight} {nextGuess} {feedback} {guessConflicts}
		></GuessArea>
		{#if clueSummary.length && !isRight}
			<section class="sr-only" aria-label="Clues so far">
				<h2>Clues so far</h2>
				<ul>
					{#each clueSummary as line}<li>{line}</li>{/each}
				</ul>
			</section>
		{/if}
		<!-- Input -->
		{#if !isRight && guesses.length < 6}
			{#if accessibleMode}
				<form
					class="a11y-entry"
					onsubmit={(event) => {
						event.preventDefault();
						submitGuess();
					}}
				>
					<label for="a11y-guess" class="sr-only">Type a guess</label>
					<input
						id="a11y-guess"
						placeholder="type a guess"
						type="text"
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						enterkeyhint="go"
						value={nextGuess}
						oninput={(event) => {
							const clean = event.currentTarget.value
								.toLowerCase()
								.replace(/[^a-z]/g, '');
							event.currentTarget.value = clean;
							editGuess(clean);
						}}
					/>
					<button type="submit">Guess</button>
				</form>
			{/if}
			<Keyboard
				{letterFeedback}
				oninput={(ltr: string) => editGuess(nextGuess + ltr)}
				ondelete={() => editGuess(nextGuess.slice(0, -1))}
				onsubmit={submitGuess}
				lastLetter={nextGuess[nextGuess.length - 1]}
			/>
		{:else}
			<EndScreen
				{theWord}
				{guesses}
				{feedback}
				victory={isRight}
				{hardModeWin}
				{mode}
				{puzzleId}
				archive={isArchive}
				onBackToToday={backToToday}
				onPlayAgain={() => {
					gameManager.setMode('extra');
					const gameAndGuesses = gameManager.getNewExtraGame();
					guesses = gameAndGuesses.guesses;
					theGame = gameAndGuesses;
					editGuess('');
				}}
			/>
		{/if}
	{/key}
</main>
<!-- Global Keydown Listener -->
<svelte:window on:keydown={handleKeydown} on:pointerdown={() => (focusedByPointer = true)} />

<style>
	.a11y-button.on svg {
		box-sizing: content-box;
		padding: 0.2rem;
		border-radius: 50%;
		background: var(--white);
		color: #224;
	}
	.header-icons {
		display: flex;
		flex-wrap: nowrap;
	}
	.a11y-entry {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-family: 'Indoor Kid Web';
		font-size: 1.1rem;
	}
	.a11y-entry input {
		font-family: 'Indoor Kid Web';
		font-size: 1.4rem;
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		width: min(14rem, 60vw);
		padding: 0.15rem 0.6rem;
		border-radius: 8px;
		border: 3px solid #222a;
		background: var(--white);
		color: #224;
	}
	.a11y-entry input::placeholder {
		font-size: 0.8em;
		color: #6c757d;
	}
	.a11y-entry button,
	.a11y-entry button:hover {
		font-size: 1.1rem;
		padding: 0.4rem 0.9rem;
		border-radius: 0.5rem;
		background: var(--white);
		color: #222;
		text-decoration: none;
		text-shadow: none;
	}
	.a11y-entry button:hover {
		filter: drop-shadow(2px 2px 2px rgba(0, 0, 0, 0.5));
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 3px solid #ffb65f;
		outline-offset: 2px;
	}
	button {
		font-family: 'Indoor Kid Web';
		background: transparent;
		border: none;
		text-decoration: wavy underline white;
		color: white;
	}
	button:hover {
		text-shadow: 2px 2px 1px rgb(28, 53, 8);
	}
	main {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-evenly;
		height: 100dvh;
		width: 100vw;
		position: fixed;
		top: 0;
		left: 0;
		padding: 1rem;
		gap: 8px;
		--linear-gradient-stop-one: rgb(3, 10, 38);
		--linear-gradient-stop-two: rgb(63, 64, 74);
		--linear-gradient-stop-three: rgb(181, 184, 183);
		--base: linear-gradient(
			to bottom,
			var(--linear-gradient-stop-one),
			var(--linear-gradient-stop-two),
			var(--linear-gradient-stop-three)
		);
		background: var(--base), url('/fog.svg');
		background-blend-mode: multiply;
		background-size: cover;
		background-position: center bottom;
		font-family: 'Indoor Kid Web';
		text-shadow: 2px 2px 3px rgba(10, 50, 26, 0.467);
		color: rgb(238, 237, 246);
		transition:
			background-image 1s ease-in-out,
			background-position 2s ease-in-out;
	}

	.mode {
		/* position: fixed; */
		top: 1rem;
		left: 1rem;
		text-shadow: 2px 2px #222;
	}
	.mode .detail {
		font-size: 0.8em;
	}
	.puzzle-share-wrap {
		position: relative;
		display: inline-block;
	}
	.puzzle-share {
		font-weight: 700;
		text-decoration: underline;
	}
	.puzzle-share:hover {
		text-shadow: 2px 2px #222;
	}
	.puzzle-share-tooltip {
		position: absolute;
		top: 1.9rem;
		left: 50%;
		transform: translateX(-50%) translateY(-0.1rem);
		background: rgba(0, 0, 0, 0.85);
		color: #fff;
		padding: 0.2rem 0.4rem;
		border-radius: 0.4rem;
		font-size: 0.6em;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 150ms ease,
			transform 150ms ease;
	}
	.puzzle-share-wrap:hover .puzzle-share-tooltip,
	.puzzle-share-wrap.copied .puzzle-share-tooltip {
		opacity: 1;
		transform: translateX(-50%) translateY(0);
	}
	.controls {
		display: flex;
		flex-wrap: wrap-reverse;
		justify-content: flex-end;
		align-items: center;
	}
	.hard-mode {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		white-space: nowrap;
		cursor: pointer;
	}
	.hard-mode input {
		position: absolute;
		width: 1.15rem;
		height: 1.15rem;
		margin: 0;
		opacity: 0;
	}
	.hard-mode-check {
		pointer-events: none;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		width: 1.15rem;
		height: 1.15rem;
		border: 2px solid currentColor;
		border-radius: 0.3rem 0.2rem 0.25rem 0.2rem;
		transform: rotate(-5deg);
	}
	.hard-mode input:checked + .hard-mode-check {
		background: #242;
	}
	.hard-mode input:checked + .hard-mode-check::after {
		content: '';
		width: 0.34rem;
		height: 0.62rem;
		border: solid currentColor;
		border-width: 0 0.17rem 0.17rem 0;
		border-radius: 0 0 0.09rem;
		transform: translateY(-0.08rem) rotate(39deg);
	}
	.hard-mode input:focus-visible + .hard-mode-check {
		outline: 2px solid currentColor;
		outline-offset: 3px;
	}

	.tutorial-button {
		/* position: fixed; */
		top: 1rem;
		right: 1rem;
		font-size: 2rem;
		background: transparent;
		border: none;
		color: white;
		text-shadow: 2px 2px 3px rgba(10, 50, 26, 0.467);
		z-index: 99;
		text-decoration: none;
		/* Narrower on small phones so all three icons fit on one row (they keep
		   their full height, so the tap targets stay tall). */
		width: min(3rem, 9vw);
		height: 3rem;
	}
	.archive-button {
		display: inline-grid;
		place-content: center;
		font-size: 1rem;
		color: white;
	}
	.back-today {
		font-size: 0.7em;
		padding: 0;
	}
	.tutorial-button:hover {
		background: #222;
		border-radius: 50%;
	}

	h1 {
		margin: 0;
		font-size: 2rem;
		font-stretch: 130%;
		font-weight: 100;
		letter-spacing: -0.1em;
		/* Use text shadow to do an outline in addition to our shadow */
		text-shadow:
			-1px -1px 0px rgba(4, 23, 12, 0.8),
			1px 1px 0px rgba(4, 23, 12, 0.8),
			-1px 1px 0px rgba(4, 23, 12, 0.8),
			1px -1px 0px rgba(4, 23, 12, 0.8),
			6px 6px 6px rgb(25, 78, 47);
		filter: var(--title-filter);
	}
	.g {
		letter-spacing: -0.3em;
	}
	@media (min-width: 1080px) {
		h1 {
			font-size: 3rem;
			margin: 0.5rem;
		}
	}
	@media (max-width: 800px) {
		h1 {
			font-size: 1.5rem;
			margin: 0;
		}
		.tutorial-button {
			top: 0.5rem;
		}
	}
	@media (max-width: 460px) {
		:root,
		main {
			font-size: 13px;
		}
	}

	#daily-toggle {
		background: var(--white);
		color: #222;
		font-size: small;
		display: inline-grid;
		place-content: center;
		border-radius: 50%;
		width: 3rem;
		height: 3rem;
		text-decoration: none;
		vertical-align: middle;
	}
	#daily-toggle:hover {
		background: #222;
		color: var(--white);
		text-shadow: none;
		filter: drop-shadow(2px 2px 2px rgba(0, 0, 0, 0.5));
	}
	.infinite:hover::after {
		content: 'Back to Daily';
	}
	#daily-toggle.daily:hover::after {
		content: 'Infinite Mode';
	}
	#daily-toggle {
		position: relative;
	}
	#daily-toggle::after {
		position: absolute;
		top: 2rem;
		left: 50%;
		transform: translateX(-50%);
		font-size: 0.5rem;
		background: rgba(0, 0, 0, 0.8);
		color: white;
	}
	.cta {
		background: var(--white);
		color: #222;
		font-size: small;
		padding: 0.5rem;
		border-radius: 0.5rem;
		text-decoration: none;
	}
	.cta:hover {
		text-shadow: none;
		filter: drop-shadow(2px 2px 2px rgba(0, 0, 0, 0.5));
	}
	.top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		width: 100%;
	}
	.top > :nth-child(1),
	.top > :nth-child(3) {
		flex-basis: 30%;
	}

	.top > :nth-child(2) {
		flex-basis: 40%;
		text-align: center;
	}
</style>
