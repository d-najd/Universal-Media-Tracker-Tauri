import { PluginConfig, PluginSpec } from "@d-najd/universal-media-tracker-sdk"

export const classifyPluginPriority = (spec: PluginSpec): number => {
	const types = new Set(spec.handlers.map((h) => h.type))
	if (types.has("plugin-source")) return -20000
	if (types.has("plugin-factory")) return -20000
	if (types.has("decorator")) return -10000
	return 0
}

export const effectivePluginPriority = (
	spec: PluginSpec,
	config: PluginConfig,
) => {
	const specPriority = classifyPluginPriority(spec)

	if (config.priority !== undefined) {
		return Math.min(specPriority, config.priority)
	}
	return specPriority
}
