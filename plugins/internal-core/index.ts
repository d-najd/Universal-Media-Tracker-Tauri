import { Plugin, PluginConfig } from "@d-najd/universal-media-tracker-sdk"

const options: PluginConfig = {
	logo: "",
	id: "internal-core",
	name: "Core plugin",
	version: "0.0.1",
}

const plugin = new Plugin(options)

export default plugin
