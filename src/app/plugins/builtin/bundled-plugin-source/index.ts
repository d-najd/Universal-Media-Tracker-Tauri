import {
	Plugin,
	PluginConfig,
	PluginSourceHandlerArgs,
	PluginSourceHandlerResponse,
} from "@d-najd/universal-media-tracker-sdk"

const options: PluginConfig = {
	logo: "",
	id: "bundled-plugin-source",
	name: "Bundled Plugin Source",
	version: "0.0.1",
	// status: "enabled",
	// url: "localhost",
	// handlerId: "Nan",
	// handlerPluginId: "Nan",
	// loadedFrom: "plugin-source",
	// priority: Number.NEGATIVE_INFINITY,
}

const plugin = new Plugin(options)

plugin.definePluginSourceHandler({
	async callback(
		args: PluginSourceHandlerArgs,
	): Promise<PluginSourceHandlerResponse> {
		const url = args.url
		if (!url.startsWith("/plugins/bundled/")) {
			return { status: "skip" }
		}

		try {
			const bundleUrl = `${url}/index.mjs`

			const response = await fetch(bundleUrl)
			const code = await response.text()
			return { status: "valid", code: code }
		} catch (err: unknown) {
			if (err instanceof Error) {
				return { status: "invalid", reason: err.message }
			}
			return { status: "invalid", reason: String(err) }
		}
	},
})

export default plugin
