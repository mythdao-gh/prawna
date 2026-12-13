import { useState } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
import { useCurrentSpaceId } from "../../../public/hooks/useCurrentSpaceId.js";
const WELCOME_POSITION = -1;
export const useTourNavigation = (steps) => {
	const router = useRouter();
	const spaceId = useCurrentSpaceId();
	const [position, setPosition] = useState(WELCOME_POSITION);
	const [direction, setDirection] = useState(1);
	const move = (delta) => {
		const nextPosition = Math.min(Math.max(position + delta, WELCOME_POSITION), steps.length);
		const nextStep = steps[nextPosition];
		setDirection(delta);
		setPosition(nextPosition);
		if (nextStep && router.pathname !== nextStep.route) {
			router.push({
				pathname: nextStep.route,
				query: { spaceId }
			});
		}
	};
	return {
		step: steps[position],
		progress: {
			current: position + 1,
			total: steps.length
		},
		isWelcome: position === WELCOME_POSITION,
		isDone: position === steps.length,
		next: () => move(1),
		back: () => move(-1),
		skip: () => move(direction)
	};
};
