import BuiltinPluginSource from "@/app/plugins/builtin/builtin-plugin-source/index"
import InternalCore from "@/app/plugins/builtin/internal-core/index"

// TODO move the base plugins to public/ so that they can be fetched on all platforms without problems

// For debugging and for plugins that can't be normally loaded, these won't be persisted, loaded first
export const builtInPlugins = [BuiltinPluginSource, InternalCore]

const base = "/src/app/plugins/js/"
const basePlugins = [
	// `${base}internal-core.js`,
	`${base}default-ui.js`,
	`${base}stremio.js`,
]

basePlugins.push("https://anime-kitsu.strem.fun/manifest.json") // For testing

export default basePlugins
