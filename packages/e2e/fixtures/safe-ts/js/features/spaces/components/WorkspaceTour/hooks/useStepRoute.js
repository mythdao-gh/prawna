import { useEffect, useState } from "../../../../../stubs/react.js";
import { useRouter } from "../../../../../stubs/next.js";
export const useStepRoute = ({ route }, onLeave) => {
	const { pathname } = useRouter();
	const isOnStepRoute = pathname === route;
	const [hasArrived, setHasArrived] = useState(isOnStepRoute);
	if (isOnStepRoute && !hasArrived) setHasArrived(true);
	useEffect(() => {
		if (hasArrived && !isOnStepRoute) onLeave();
	}, [
		hasArrived,
		isOnStepRoute,
		onLeave
	]);
	return isOnStepRoute;
};
