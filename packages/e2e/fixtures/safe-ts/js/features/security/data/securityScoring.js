/**
* Per-check severity grade thresholds (clear-ratio → SecurityGrade).
* The workspace score → colour band mapping lives in `scoreBands.ts`.
*/
export const SCORING_THRESHOLDS = [
	{
		minRatio: .83,
		grade: "Low"
	},
	{
		minRatio: .5,
		grade: "Medium"
	},
	{
		minRatio: .17,
		grade: "High"
	},
	{
		minRatio: 0,
		grade: "Critical"
	}
];
const matchThreshold = (clearRatio) => SCORING_THRESHOLDS.find((t) => clearRatio >= t.minRatio) ?? SCORING_THRESHOLDS[SCORING_THRESHOLDS.length - 1];
export const getGrade = (clearRatio) => matchThreshold(clearRatio).grade;
