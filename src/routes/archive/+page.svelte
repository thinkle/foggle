<script lang="ts">
	import { onMount } from 'svelte';
	import { buildMonths, getDayStatus, type DayStatus } from '$lib/archive';
	import { getGameHistory, getSavedArchiveGame, getSavedGameData } from '$lib/gameInProgress';
	import { getDayIndex } from '../../wordlists/magicNumber';

	const today = getDayIndex();
	const months = buildMonths(today);
	let statuses: Record<number, DayStatus> = $state({});

	const LABELS = { solved: 'solved', lost: 'lost', unfinished: 'unfinished', missed: 'missed' };
	const ICONS = { solved: '✓', lost: '✗', unfinished: '…', missed: '' };

	onMount(() => {
		const history = getGameHistory();
		const slots = [getSavedGameData('daily'), getSavedArchiveGame()];
		const result: Record<number, DayStatus> = {};
		for (const month of months) {
			for (const id of month.cells) {
				if (id !== null) result[id] = getDayStatus(id, history, slots);
			}
		}
		statuses = result;
	});

	function describe(id: number) {
		const s = statuses[id];
		if (!s) return `Daily #${id + 1}`;
		const extra =
			s.state === 'solved'
				? ` in ${s.guesses}`
				: s.state === 'unfinished'
					? ` (${s.guesses} guesses)`
					: '';
		return `Daily #${id + 1}: ${LABELS[s.state]}${extra}${id === today ? ' (today)' : ''}`;
	}
</script>

<svelte:head><title>Foggle archive</title></svelte:head>

<main class="archive-page">
	<div class="wrap">
		<header>
			<a class="back" href="/">← Back to today's daily</a>
			<h1>Archive</h1>
			<p class="legend">
				<span class="solved">✓ solved</span>
				<span class="lost">✗ lost</span>
				<span class="unfinished">… unfinished</span>
				<span class="missed">missed</span>
			</p>
		</header>
		{#each months as month (month.key)}
			<section>
				<h2>{month.label}</h2>
				<div class="grid">
					{#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as d}<span
							class="dow"
							aria-hidden="true">{d}</span
						>{/each}
					{#each month.cells as id}
						{#if id === null}
							<span></span>
						{:else}
							{@const st = statuses[id]}
							<a
								class="day {st?.state ?? 'missed'}"
								class:today={id === today}
								href={id === today ? '/' : `/?d=${id}`}
								aria-label={describe(id)}
								title={describe(id)}
							>
								<span class="n">{id + 1}</span>
								<span class="mark"
									>{st?.state === 'solved'
										? st.guesses
										: ICONS[st?.state ?? 'missed']}</span
								>
							</a>
						{/if}
					{/each}
				</div>
			</section>
		{/each}
	</div>
</main>

<style>
	main {
		box-sizing: border-box;
		min-height: 100dvh;
		padding: 1rem;
		width: 100%;
		max-width: none;
		background: linear-gradient(to bottom, rgb(3, 10, 38), rgb(63, 64, 74), rgb(181, 184, 183));
		font-family: 'Indoor Kid Web';
		color: rgb(238, 237, 246);
		text-shadow: 2px 2px 3px rgba(10, 50, 26, 0.467);
	}
	header {
		text-align: center;
	}
	.wrap {
		max-width: 28rem;
		margin-inline: auto;
	}
	h1 {
		margin: 0.25rem 0;
	}
	h2 {
		margin: 1.2rem 0 0.4rem;
		font-size: 1.1rem;
	}
	a {
		color: white;
	}
	.legend {
		display: flex;
		justify-content: center;
		gap: 0.8rem;
		font-size: 0.8rem;
		flex-wrap: wrap;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
	}
	.dow {
		text-align: center;
		font-size: 0.7rem;
		opacity: 0.7;
	}
	.day {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 2.8rem;
		border-radius: 0.4rem;
		text-decoration: none;
		background: rgba(255, 255, 255, 0.12);
		border: 2px solid transparent;
		line-height: 1.1;
	}
	.day .n {
		font-size: 0.65rem;
		opacity: 0.8;
	}
	.day .mark {
		font-size: 1rem;
		min-height: 1rem;
	}
	.day.solved {
		background: #2d6a3d;
	}
	.day.lost {
		background: #7a2a2a;
	}
	.day.unfinished {
		background: #8a6d1c;
	}
	.day.today {
		border-color: white;
	}
</style>
