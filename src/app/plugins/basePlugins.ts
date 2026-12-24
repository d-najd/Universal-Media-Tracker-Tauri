import BundledPluginSource from "@/app/plugins/builtin/bundled-plugin-source/index"
import InternalCore from "@/app/plugins/builtin/internal-core/index"
import DefaultUi from "@/app/plugins/builtin/default-ui/index"
import StremioSource from "@/app/plugins/builtin/stremio/index"

// TODO move the base plugins to public/ so that they can be fetched on all platforms without problems

// For debugging and for plugins that can't be normally loaded, these won't be persisted, loaded first
export const builtInPlugins = [
	BundledPluginSource,
	InternalCore,
	DefaultUi,
	StremioSource,
]

const base = "/plugins/bundled/"
const basePlugins: string[] = [
	// `${base}default-ui`
]

basePlugins.push("https://anime-kitsu.strem.fun/manifest.json") // For testing

export default basePlugins
