import { PluginConfig } from "@d-najd/universal-media-tracker-sdk"

/**
 * The persisted manifest on the disk after the app has touched it
 *
 * @see PluginState for docs
 */
type LocalPluginConfig = PluginConfig & {
	readonly status: "enabled" | "disabled"
	readonly url: string
	readonly handlerId: string
	readonly handlerPluginId: string
	readonly loadedFrom: "plugin-factory" | "plugin-source"
	readonly priority: number
}

export default LocalPluginConfig
