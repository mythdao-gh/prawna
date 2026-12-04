// Vite wrapper over @prawna/plugin-rolldown (PLAN.md R-5).
//
// Modes (selected by `--mode`):
//   - dev (default): unchanged — stock Vite dev server and build
//   - ipfs:          compressed output for an IPFS gateway
//   - onchain:       compressed output + publish manifest for the gateway
//
// Dev-mode DX is untouched: the plugin only activates in non-dev modes.

import { prawna as rolldownPlugin } from "@prawna/plugin-rolldown";

/**
 * @param {{ optimize?: number, sri?: boolean }} options
 */
export function prawna(options = {}) {
  return {
    name: "prawna-vite",

    config(config, { mode }) {
      const target = mode === "onchain" || mode === "ipfs" ? mode : "dev";
      return {
        // Vite 8 uses Rolldown under the hood; pass our plugin through
        build: {
          ...config.build,
          rollupOptions: {
            ...config.build?.rollupOptions,
            plugins: [
              ...(config.build?.rollupOptions?.plugins ?? []),
              target === "dev" ? null : rolldownPlugin({ mode: target, optimize: options.optimize, sri: options.sri }),
            ].filter(Boolean),
          },
        },
      };
    },
  };
}

export default prawna;
