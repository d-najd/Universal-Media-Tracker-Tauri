type PluginManifest = {
	version: 1
	/**
	 * type: Id's of the plugins.
	 * The load order of the plugins, may be changed by the user in which case {plugin.manifest.priority} and this is updated.
	 * The order at which plugins are loaded, may be changed by the user
	 * Also contains plugins which are disabled so that the load order is not lost
	 */
	loadOrder: string[]
	basePluginsInitialized: boolean
}

export default PluginManifest
