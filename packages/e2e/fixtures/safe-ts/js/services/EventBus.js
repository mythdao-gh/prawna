class EventBus {
	eventTarget;
	constructor() {
		this.eventTarget = new EventTarget();
	}
	dispatch(eventType, detail) {
		const e = new CustomEvent(String(eventType), { detail });
		this.eventTarget.dispatchEvent(e);
	}
	subscribe(eventType, callback) {
		const handler = (e) => {
			if (e instanceof CustomEvent) {
				callback(e.detail);
			}
		};
		const eventName = String(eventType);
		this.eventTarget.addEventListener(eventName, handler);
		// Return an unsubscribe function
		return () => this.eventTarget.removeEventListener(eventName, handler);
	}
}
export default EventBus;
