const COINGECKO_THUMB = "/thumb/";
const COINGECKO_DOMAIN = "coingecko.com";
export const upgradeCoinGeckoThumbToQuality = (logoUri, quality = "small") => {
	if (logoUri === null || logoUri === undefined) {
		return undefined;
	}
	if (logoUri === "" || !logoUri.includes(COINGECKO_DOMAIN)) {
		return logoUri;
	}
	return logoUri.replace(COINGECKO_THUMB, `/${quality}/`);
};
