/**
* Tamagui tokens and themes generator for mobile application.
* Generates tokens and theme configurations for Tamagui.
*/
import { flattenPalette } from "../utils/flatten.js";
import lightPalette from "../palettes/light.js";
import darkPalette from "../palettes/dark.js";
import { spacingMobile, radius, fontSizes } from "../tokens/index.js";
/**
* Generate Tamagui color tokens from light and dark palettes.
* Returns flattened color objects with Light and Dark suffixes.
*/
export function generateTamaguiColorTokens() {
	return {
		...flattenPalette(lightPalette, { suffix: "Light" }),
		...flattenPalette(darkPalette, { suffix: "Dark" })
	};
}
/**
* Generate complete Tamagui tokens including colors, spacing, sizes, and radius.
* Compatible with Tamagui's createTokens API.
*/
export function generateTamaguiTokens() {
	return {
		color: generateTamaguiColorTokens(),
		space: {
			...spacingMobile,
			true: spacingMobile.$2
		},
		size: {
			...spacingMobile,
			true: spacingMobile.$2,
			// Additional size variants for components
			$sm: 14,
			$md: 14,
			$xl: 14
		},
		radius: {
			...radius,
			true: radius[4]
		}
	};
}
/**
* Generate Tamagui theme objects for light and dark modes.
* Returns theme configurations ready for use in Tamagui's createTamagui.
*/
export function generateTamaguiThemes() {
	const lightColors = flattenPalette(lightPalette, { suffix: "Light" });
	const darkColors = flattenPalette(darkPalette, { suffix: "Dark" });
	return {
		light: lightColors,
		dark: darkColors
	};
}
/**
* Generate font size tokens for Tamagui.
*/
export function generateTamaguiFontSizes() {
	return {
		...fontSizes,
		true: fontSizes[4],
		$sm: 14,
		$md: 14,
		$xl: 14
	};
}
