/**
* Flatten a nested object into a flat object with concatenated keys.
* Supports optional suffix for theme differentiation (e.g., 'Light', 'Dark').
*
* The return type preserves exact key names so Tamagui can infer
* which color tokens exist, enabling strongly-typed useTheme().
*/
export function flattenPalette(palette, options) {
	const result = {};
	const suffix = options?.suffix ?? "";
	function flatten(current, parentKey = "") {
		for (const key in current) {
			if (Object.prototype.hasOwnProperty.call(current, key)) {
				const value = current[key];
				const newKey = parentKey ? parentKey + key.charAt(0).toUpperCase() + key.slice(1) : key;
				if (typeof value === "object" && value !== null) {
					flatten(value, newKey);
				} else {
					result[newKey + suffix] = value;
				}
			}
		}
	}
	flatten(palette);
	return result;
}
