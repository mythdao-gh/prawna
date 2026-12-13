/**
* Singleton service that polls until a given callback resolves
*/
export class SimplePoller {
	static INSTANCE;
	timers = {};
	static POLL_INTERVAL = 5e3;
	constructor() {}
	static getInstance() {
		if (!SimplePoller.INSTANCE) {
			SimplePoller.INSTANCE = new SimplePoller();
		}
		return SimplePoller.INSTANCE;
	}
	watch(key, queryFn) {
		return new Promise((resolve) => {
			const poll = async () => {
				try {
					await queryFn();
					this.stopWatching(key);
					resolve();
				} catch {
					this.timers[key] = setTimeout(poll, SimplePoller.POLL_INTERVAL);
				}
			};
			poll();
		});
	}
	stopWatching(key) {
		const timer = this.timers[key];
		if (timer) {
			clearTimeout(timer);
			delete this.timers[key];
		}
	}
}
