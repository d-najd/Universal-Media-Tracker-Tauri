import {
	LocalPluginConfig,
	PluginSpec,
} from "@d-najd/universal-media-tracker-sdk"
import PluginRepository from "./PluginRepository"
import PluginResolver from "./PluginResolver"
import HandlerRegistry from "../HandlerRegistry"
import PluginEntry from "./types/PluginEntry"
import PluginManifest from "./types/PluginManifest"

export default class PluginManager {
	private entries = new Map<string, PluginEntry>()
	private manifest: PluginManifest = {
		version: 1,
		loadOrder: [],
		basePluginsInitialized: false,
	}

	constructor(
		private repo: PluginRepository,
		private resolver: PluginResolver,
		private handlers: HandlerRegistry,
	) {}

	/**
	 * Initialize the manager: reads manifest, hydrates local configs from disk,
	 * and loads all enabled plugins in authoritative load order.
	 */
	async init(): Promise<void> {}

	/**
	 * Register a plugin from a URL. Resolves via resolver, persists config & bundle,
	 * inserts into load order, and sets state to "stored-pending".
	 * Does NOT activate/load the plugin.
	 */
	async register(url: string): Promise<{
		ok: boolean
		id?: string
		error?: Error
		needsReload?: boolean
	}> {}

	/**
	 * Load all user-enabled plugins in the authoritative manifest load order.
	 */
	async loadAll(): Promise<void> {}

	/**
	 * Load, enable, and activate a single plugin by ID.
	 * Persists status as enabled, instantiates, sets plugin.app, runs plugin.onLoad(), and gets its spec.
	 */
	async load(id: string): Promise<void> {}

	/**
	 * Deactivate, disable, and unload a single plugin by ID.
	 * Runs spec.onUnload(), persists status as disabled, and transitions entry to "stored-pending".
	 */
	async unload(id: string): Promise<void> {}

	/**
	 * Reload a plugin (unload + load).
	 */
	async reload(id: string): Promise<void> {}

	/**
	 * Permanently remove a plugin. Unloads it, deletes files from disk,
	 * removes from load order, and clears from memory.
	 */
	async remove(id: string): Promise<void> {}

	/**
	 * Get a copy of the authoritative load order array.
	 */
	getLoadOrder(): string[] {}

	/**
	 * Set the full load order array.
	 */
	async setLoadOrder(ids: string[]): Promise<void> {}

	/**
	 * Move a plugin up or down in the load order by delta.
	 */
	async moveInOrder(id: string, delta: number): Promise<boolean> {}

	/**
	 * Get the PluginEntry for a specific plugin ID, or undefined.
	 */
	get(id: string): PluginEntry | undefined {}

	/**
	 * Get all known plugin entries in memory.
	 */
	getAll(): PluginEntry[] {}

	/**
	 * Get all currently loaded and active plugin entries.
	 */
	getActive(): Array<Extract<PluginEntry, { status: "enabled" }>> {}

	/**
	 * Get active plugin specs in load order (for HandlerRegistry consumption).
	 */
	getActiveSpecs(): PluginSpec[] {}

	/**
	 * Get local plugin configurations for all known plugins.
	 */
	getConfigs(): LocalPluginConfig[] {}
}
