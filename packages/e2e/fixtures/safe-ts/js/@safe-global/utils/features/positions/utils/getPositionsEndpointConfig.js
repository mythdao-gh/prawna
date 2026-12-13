/**
* Determines which endpoint to use for fetching positions data.
* This is the single source of truth for endpoint selection logic across platforms.
*
* @param isPositionsEnabled - Whether the POSITIONS feature flag is enabled
* @param isPortfolioEndpointEnabled - Whether the PORTFOLIO_ENDPOINT feature flag is enabled
* @returns Configuration object indicating which endpoint to use
*/
export const getPositionsEndpointConfig = (isPositionsEnabled, isPortfolioEndpointEnabled) => ({
	shouldUsePortfolioEndpoint: !!isPositionsEnabled && !!isPortfolioEndpointEnabled,
	shouldUsePositionsEndpoint: !!isPositionsEnabled && !isPortfolioEndpointEnabled
});
