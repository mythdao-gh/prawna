import { createContext, useContext } from "../../../../../stubs/react.js";
export const SafeScopeContext = createContext(undefined);
/**
* The Safe a Space-level flow is operating on, or `undefined` on every Safe-level route.
* Hooks that today read the URL/Redux Safe check this first and otherwise keep their original behaviour.
*/
export const useSafeScope = () => useContext(SafeScopeContext)?.scope;
/** The provider itself, which a Space flow mounts before its first step picks a Safe. */
export const useSafeScopeContext = () => useContext(SafeScopeContext);
export const useSafeScopeControls = () => {
	const context = useContext(SafeScopeContext);
	if (!context) {
		throw new Error("useSafeScopeControls must be used within a SafeScopeProvider");
	}
	return {
		setScope: context.setScope,
		clearScope: context.clearScope
	};
};
