import { useIsSpaceRoute } from "../../../../hooks/useIsSpaceRoute.js";
import AccountsSection from "./sections/Accounts/AccountsSection.js";
import NavigateToSection from "./sections/NavigateTo/NavigateToSection.js";
import TrustedSafesSection from "./sections/TrustedSafes/TrustedSafesSection.js";
import useIsQualifiedSafe from "../../../spaces/public/hooks/useIsQualifiedSafe.js";
const useAlwaysActive = () => true;
const useIsInSpace = () => {
	const isSpaceRoute = useIsSpaceRoute();
	const qualifiedSafe = useIsQualifiedSafe();
	return qualifiedSafe || isSpaceRoute;
};
const useNotInSpace = () => {
	const qualifiedSafe = useIsQualifiedSafe();
	return !qualifiedSafe;
};
export const sectionItems = [
	{
		label: "Navigate to",
		useActivate: useAlwaysActive,
		Component: NavigateToSection
	},
	{
		label: "Safe accounts",
		useActivate: useIsInSpace,
		Component: AccountsSection
	},
	{
		label: "My accounts",
		useActivate: useNotInSpace,
		Component: TrustedSafesSection
	}
];
