export let PermissionStatus = /* @__PURE__ */ function(PermissionStatus) {
	PermissionStatus["GRANTED"] = "granted";
	PermissionStatus["PROMPT"] = "prompt";
	PermissionStatus["DENIED"] = "denied";
	return PermissionStatus;
}({});
export const FEATURES = [
	"accelerometer",
	"ambient-light-sensor",
	"autoplay",
	"battery",
	"camera",
	"cross-origin-isolated",
	"display-capture",
	"document-domain",
	"encrypted-media",
	"execution-while-not-rendered",
	"execution-while-out-of-viewport",
	"fullscreen",
	"geolocation",
	"gyroscope",
	"keyboard-map",
	"magnetometer",
	"microphone",
	"midi",
	"navigation-override",
	"payment",
	"picture-in-picture",
	"publickey-credentials-get",
	"screen-wake-lock",
	"sync-xhr",
	"usb",
	"web-share",
	"xr-spatial-tracking",
	"clipboard-read",
	"clipboard-write",
	"gamepad",
	"speaker-selection"
];
export const isBrowserFeature = (featureKey) => {
	return FEATURES.includes(featureKey);
};
