import { useEffect, useState } from "../stubs/react.js";
import { useAppSelector } from "../store/index.js";
import { selectSettings } from "../store/settingsSlice.js";
const isSystemDarkMode = () => {
	if (typeof window === "undefined" || !window.matchMedia) return false;
	return window.matchMedia("(prefers-color-scheme: dark)").matches;
};
export const useDarkMode = () => {
	const settings = useAppSelector(selectSettings);
	// The effect below persists the resolved theme to <html data-theme>. Read it
	// synchronously on first render so a remount (e.g. Next.js route change)
	// doesn't flash light-mode for a frame before the effect runs.
	const [isDarkMode, setIsDarkMode] = useState(() => {
		if (typeof document === "undefined") return false;
		return document.documentElement.dataset.theme === "dark";
	});
	useEffect(() => {
		const isDark = settings.theme.darkMode ?? isSystemDarkMode();
		setIsDarkMode(isDark);
		document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
	}, [settings.theme.darkMode]);
	return isDarkMode;
};
