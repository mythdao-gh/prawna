import { useEffect, useSyncExternalStore } from "../stubs/react.js";
/**
* Builds an elevate-while-open hook pair sharing a module-level store:
* - the first hook registers `id` while `isOpen` is true (auto-resets on close/unmount)
* - the second returns whether any id is currently registered
*/
const createElevationHooks = () => {
	const openPopups = new Set();
	const listeners = new Set();
	const subscribe = (listener) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	};
	const notify = () => {
		for (const listener of listeners) listener();
	};
	const useElevation = (id, isOpen) => {
		useEffect(() => {
			if (!isOpen) return;
			openPopups.add(id);
			notify();
			return () => {
				openPopups.delete(id);
				notify();
			};
		}, [id, isOpen]);
	};
	const useIsElevated = () => {
		return useSyncExternalStore(subscribe, () => openPopups.size > 0, () => false);
	};
	return [useElevation, useIsElevated];
};
const [useModalElevation, useIsModalElevated] = createElevationHooks();
const [useOverlayElevation, useIsOverlayElevated] = createElevationHooks();
/**
* Call from a modal component to elevate the topbar (higher z-index + fixed position)
* while `isOpen` is true. Resets automatically on close or unmount.
*/
export const useTopbarElevation = useModalElevation;
/**
* Returns true while any modal from the allowlist is open. Used by the topbar
* to raise its z-index and switch to position: fixed.
*/
export const useIsTopbarElevated = useIsModalElevated;
/**
* Call from a popup whose backdrop sits in the shadcn overlay layer (e.g. the safe-selector
* dropdown) to lift the topbar above that backdrop while `isOpen` is true.
*/
export const useTopbarOverlayElevation = useOverlayElevation;
/** Returns true while any overlay-layer popup is open. Used by the topbar. */
export const useIsTopbarAboveOverlay = useIsOverlayElevated;
