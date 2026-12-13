import { clsx } from "../../../stubs/clsx.js";
import { twMerge } from "../../../stubs/tailwind-merge.js";
export function cn(...inputs) {
	return twMerge(clsx(inputs));
}
