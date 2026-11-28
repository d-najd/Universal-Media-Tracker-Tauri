import { PluginSpec, Plugin } from "@d-najd/universal-media-tracker-sdk"

/**
 * see {LocalPluginConfig} in the SDK
 */
export type ResolvedPlugin = {
	readonly plugin: Plugin
	readonly spec: PluginSpec
	readonly code?: string // present for plugin-source only
	readonly handlerId: string
	readonly handlerPluginId: string
	readonly loadedFrom: "plugin-source" | "plugin-factory"
}
