import { useEffect } from "../../../../../stubs/react.js";
const TEXT_ENTRY_TAGS = [
	"INPUT",
	"TEXTAREA",
	"SELECT"
];
const isTyping = (target) => target instanceof HTMLElement && (target.isContentEditable || TEXT_ENTRY_TAGS.includes(target.tagName));
export const useArrowKeyNavigation = ({ onNext, onBack }) => {
	useEffect(() => {
		const handleKeyDown = (event) => {
			if (isTyping(event.target)) return;
			if (event.key === "ArrowRight") onNext();
			if (event.key === "ArrowLeft") onBack();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [onNext, onBack]);
};
