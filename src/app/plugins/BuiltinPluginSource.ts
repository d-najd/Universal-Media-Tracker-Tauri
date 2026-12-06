import {
	LocalPluginConfig,
	Plugin,
	PluginConfig,
	PluginSourceHandlerArgs,
	PluginSourceHandlerResponse,
} from "@d-najd/universal-media-tracker-sdk"

const options: PluginConfig = {
	logo: "",
	id: "builtin-plugin-loader",
	name: "Builtin Plugin Loader",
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
		if (!url.startsWith("/src/app/plugins/")) {
			return { status: "skip" }
		}

		try {
			const first = import.meta.glob("@/app/plugins/js/*.js")
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const module = (await first[url]()) as any
			const plugin: Plugin = module.default

			if (!plugin) {
				return { status: "invalid", reason: "No default export found" }
			}

			const config = plugin.config

			if (!config) {
				return {
					status: "invalid",
					reason: "failed to read plugin config",
				}
			}

			const code = (await import(/* @vite-ignore */ url + "?raw"))
				.default as string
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
