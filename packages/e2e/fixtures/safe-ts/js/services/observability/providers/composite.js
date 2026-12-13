export class CompositeProvider {
	name = "Composite";
	providers;
	constructor(providers) {
		this.providers = providers;
	}
	async init() {
		await Promise.allSettled(this.providers.map(async (provider) => provider.init()));
	}
	getLogger() {
		const allLoggers = this.providers.map((provider) => provider.getLogger());
		return {
			info: (message, context) => {
				allLoggers.forEach((logger) => {
					try {
						logger.info(message, context);
					} catch (error) {
						console.error("Logger error:", error);
					}
				});
			},
			warn: (message, context) => {
				allLoggers.forEach((logger) => {
					try {
						logger.warn(message, context);
					} catch (error) {
						console.error("Logger error:", error);
					}
				});
			},
			error: (message, context) => {
				allLoggers.forEach((logger) => {
					try {
						logger.error(message, context);
					} catch (error) {
						console.error("Logger error:", error);
					}
				});
			},
			debug: (message, context) => {
				allLoggers.forEach((logger) => {
					try {
						logger.debug(message, context);
					} catch (error) {
						console.error("Logger error:", error);
					}
				});
			}
		};
	}
	captureError(error) {
		this.providers.forEach((provider) => {
			try {
				provider.captureError(error);
			} catch (err) {
				console.error("Error capturing error in provider:", err);
			}
		});
	}
}
