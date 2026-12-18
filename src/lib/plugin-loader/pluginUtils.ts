import { Plugin, PluginSpec } from "@d-najd/universal-media-tracker-sdk"

export async function getPluginSpec(plugin: Plugin): Promise<PluginSpec> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return await (plugin as any).getSpec()
}
