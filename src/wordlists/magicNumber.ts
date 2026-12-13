// Get the index of the puzzle based on the day!

const magicDate = new Date(2025, 0, 5);

export const getDayIndex = (date = new Date()) => {
	const daysBetween = (date.getTime() - magicDate.getTime()) / (1000 * 60 * 60 * 24);
	return Math.floor(daysBetween);
};

/** Local calendar date (noon, so DST shifts can't change the index) of a puzzle number. */
export const getDateForDayIndex = (index: number) =>
	new Date(magicDate.getFullYear(), magicDate.getMonth(), magicDate.getDate() + index, 12);
