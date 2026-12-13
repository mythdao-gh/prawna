import { createSlice } from "../../../../stubs/@reduxjs__toolkit.js";
const initialState = {
	isLoaded: false,
	isSecondStep: false,
	hasScheduled: false,
	hasError: false
};
export const calendlySlice = createSlice({
	name: "calendly",
	initialState,
	reducers: {
		/**
		* Sets the widget loaded state.
		* Dispatched when the Calendly script is loaded and initialized.
		*/
		setLoaded: (state, action) => {
			state.isLoaded = action.payload;
		},
		/**
		* Sets the second step state.
		* Dispatched when user progresses to date/time selection (event_type_viewed event).
		*/
		setSecondStep: (state, action) => {
			state.isSecondStep = action.payload;
		},
		/**
		* Sets the booking scheduled state.
		* Dispatched when a booking is successfully scheduled (event_scheduled event).
		*/
		setHasScheduled: (state, action) => {
			state.hasScheduled = action.payload;
		},
		/**
		* Sets the error state.
		* Dispatched when the Calendly script fails to load or widget fails to initialize.
		*/
		setError: (state, action) => {
			state.hasError = action.payload;
		},
		/**
		* Resets all Calendly state to initial values.
		* Useful for cleanup when unmounting or resetting the widget.
		*/
		reset: (state) => {
			state.isLoaded = false;
			state.isSecondStep = false;
			state.hasScheduled = false;
			state.hasError = false;
		}
	}
});
export const { setLoaded, setSecondStep, setHasScheduled, setError, reset } = calendlySlice.actions;
export const selectCalendlyState = (state) => {
	return state[calendlySlice.name] || initialState;
};
export const selectCalendlyIsLoaded = (state) => {
	return selectCalendlyState(state).isLoaded;
};
export const selectCalendlyIsSecondStep = (state) => {
	return selectCalendlyState(state).isSecondStep;
};
export const selectCalendlyHasScheduled = (state) => {
	return selectCalendlyState(state).hasScheduled;
};
export const selectCalendlyHasError = (state) => {
	return selectCalendlyState(state).hasError;
};
