import BuiltinPluginSource from "@/app/plugins/built-in/BuiltinPluginSource"

const base = "/src/app/plugins/js/"
const basePlugins = [
	`${base}internal-core.js`,
	`${base}default-ui.js`,
	`${base}stremio.js`,
]

basePlugins.push("https://anime-kitsu.strem.fun/manifest.json") // For testing

export default basePlugins

// For debugging and for plugins that can't be normally loaded, these won't be persisted
export const builtInPlugins = [BuiltinPluginSource]
