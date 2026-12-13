export const _replaceTemplate = (uri, data) => {
	// Template syntax returned from gateway is {{this}}
	const TEMPLATE_REGEX = /\{\{([^}]+)\}\}/g;
	return uri.replace(TEMPLATE_REGEX, (_, key) => data[key]);
};
export const getHashedExplorerUrl = (hash, blockExplorerUriTemplate) => {
	const isTx = hash.length > 42;
	const param = isTx ? "txHash" : "address";
	return _replaceTemplate(blockExplorerUriTemplate[param], { [param]: hash });
};
export const getExplorerLink = (hash, blockExplorerUriTemplate) => {
	const href = getHashedExplorerUrl(hash, blockExplorerUriTemplate);
	const title = `View on ${new URL(href).hostname}`;
	return {
		href,
		title
	};
};
