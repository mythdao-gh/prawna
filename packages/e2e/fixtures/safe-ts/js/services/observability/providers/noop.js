const noopLogger = {
	// eslint-disable-next-line unused-imports/no-unused-vars
	info: (_message, _context) => {},
	// eslint-disable-next-line unused-imports/no-unused-vars
	warn: (_message, _context) => {},
	// eslint-disable-next-line unused-imports/no-unused-vars
	error: (_message, _context) => {},
	// eslint-disable-next-line unused-imports/no-unused-vars
	debug: (_message, _context) => {}
};
export class NoOpProvider {
	name = "NoOp";
	init() {}
	getLogger() {
		return noopLogger;
	}
	// eslint-disable-next-line unused-imports/no-unused-vars
	captureError(_error) {}
}
