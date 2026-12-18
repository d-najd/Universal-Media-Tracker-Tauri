import PluginResolver from "./PluginResolver"
import PluginEntry from "./types/PluginEntry"
import PluginManifest from "./types/PluginManifest"
import BuiltinPluginSource from "@/app/plugins/BuiltinPluginSource"
import { AppApi, Plugin } from "@d-najd/universal-media-tracker-sdk"
import basePlugins, { builtInPlugins } from "@/app/plugins/basePlugins"
import { effectivePluginPriority } from "./types/PluginPriority"
import { getPluginSpec } from "./pluginUtils"
import PluginRepository from "./PluginRepository"
import LocalPluginConfig from "./types/LocalPluginConfig"

class PluginError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "PluginError"
	}
}

class PluginRegisterError extends PluginError {
	constructor(url: string) {
		super(`Failed to register plugin with url ${url}`)
	}
}

export default class PluginManager {
	private plugins: PluginEntry[] = []
	private manifest!: PluginManifest
	private state:
		| "idle"
		| "initializingMetadata"
		| "initializingPlugins"
		| "ready" = "idle"

	constructor(
		private repository: PluginRepository,
		private resolver: PluginResolver,
		private getAppApi: () => Promise<AppApi>,
		private defaultBasePlugins: string[] = basePlugins,
	) {}

	async init(): Promise<void> {
		this.state = "initializingMetadata"
		this.manifest = await this.repository.readManifest()

		for (const builtinPlugin of builtInPlugins) {
			await this.loadBuiltinPlugin(builtinPlugin)
		}

		for (const id of this.manifest.loadOrder) {
			this.hydratePlugin(id)
		}

		this.state = "initializingPlugins"

		for (const id of this.manifest.loadOrder) {
			const hydratedPlugin = this.plugins.find((o) =>
				this.isSamePlugin(o, { id: id }),
			)
			if (hydratedPlugin?.config?.status === "enabled") {
				this.load(id)
			}
		}

		this.state = "ready"

		if (!this.manifest.basePluginsInitialized) {
			for (const url of this.defaultBasePlugins) {
				const id = await this.register(url)
				if (id) {
					await this.load(id)
				} else {
					console.error(
						`FAILED REGISTERING INTERNAL PLUGIN WITH URL ${url}, THIS IS PROBABLY UNRECOVERABLE`,
					)
				}
			}
		}
	}

	// TODO return type? bool if simple? or list? or make this one by one?
	// TODO on error remove invalid persisted state if any?
	/*
	 * Registers plugin with status: "disabled"
	 * Also hydrates the plugin so it can be enabled straight away
	 * @returns id of the plugin (even if it didn't register) but was successfull otherwise null
	 *
	 * @see load
	 */
	async register(url: string): Promise<string | null> {
		if (this.state !== "ready") {
			console.error(
				`All persisted plugins must load before registering new ones!`,
			)
			return null
		}

		const existingPlugin = this.plugins.find((o) =>
			this.isSamePlugin(o, { url: url }),
		)
		if (existingPlugin) return existingPlugin.config?.id ?? null

		try {
			const resolvedPlugin = await this.resolver.resolve(url)

			if (!resolvedPlugin) {
				throw new PluginRegisterError(url)
			}

			// Validates the plugin
			await resolvedPlugin.spec.onLoad()
			await resolvedPlugin.spec.onUnload()

			const localPluginConfig: LocalPluginConfig = {
				...resolvedPlugin.spec.config,
				status: "disabled",
				id: resolvedPlugin.spec.config.id,
				url: url,
				handlerId: resolvedPlugin.handlerId,
				handlerPluginId: resolvedPlugin.handlerPluginId,
				loadedFrom: resolvedPlugin.loadedFrom,
				priority: effectivePluginPriority(
					resolvedPlugin.spec,
					resolvedPlugin.spec.config,
				),
			}

			const pluginEntry: PluginEntry = {
				status: "stored-pending",
				config: localPluginConfig,
			}

			const loadOrderInsertionIndex = this.getLoadOrderInsertionIndex(
				pluginEntry.config.priority,
			)

			if (resolvedPlugin.loadedFrom === "plugin-source") {
				await this.repository.writeCode(
					localPluginConfig.id,
					resolvedPlugin.code!,
				)
			}

			await this.repository.writeConfig(localPluginConfig)

			this.manifest.loadOrder.splice(
				loadOrderInsertionIndex,
				0,
				pluginEntry.config.id,
			)

			await this.repository.writeManifest(this.manifest)

			this.plugins.push(pluginEntry)

			return pluginEntry.config.id
		} catch (e) {
			console.error(e)

			return null
		}
	}

	/**
	 * Enables plugin if its not enabled and loads it fully
	 *
	 * Errored plugins must be re-hydrated
	 */
	async load(id: string) {
		if (this.state !== "initializingPlugins" && this.state !== "ready") {
			console.error(
				"Plugins can only be enabled during initializingPlugins or ready state",
			)
			return
		}

		const pendingPluginEntry = this.plugins.find((o) =>
			this.isSamePlugin(o, { id: id }),
		)

		if (!pendingPluginEntry) {
			console.error(
				`plugin with id ${id} is not hydrated and thus can't be loaded/enabled`,
			)
			return
		} else if (pendingPluginEntry.status === "loaded") {
			console.warn(`Plugin with id ${id} is already enabled`)
			return
		} else if (pendingPluginEntry.status === "error") {
			console.error(
				`Plugin with id ${id} errored and thus needs to be rehydrated`,
			)
			return
		}

		const config = pendingPluginEntry.config
		const resolvedPlugin = await this.resolver.resolve(config.url)

		let pluginEntry: PluginEntry
		if (resolvedPlugin) {
			await resolvedPlugin.spec.onLoad()

			const newConfig: LocalPluginConfig = {
				...config,
				status: "enabled",
			}
			await this.repository.writeConfig(newConfig)

			pluginEntry = {
				status: "loaded",
				plugin: resolvedPlugin.plugin,
				spec: resolvedPlugin.spec,
				config: config,
			}
		} else {
			console.warn(`Failed to load plugin with id ${id}`)
			pluginEntry = {
				status: "error",
				url: config.url,
				id: id,
				config: config,
				error: new Error(
					`No handler is able to load plugin with url ${config.url}`,
				),
			}
		}

		this.plugins = this.plugins.filter(
			(o) => !this.isSamePlugin(o, { config: config }),
		)
		this.plugins.push(pluginEntry!)
	}

	async unload(id: string) {
		if (this.state !== "ready") {
			console.error("Plugins can only be enabled during ready state")
			return
		}

		let pluginEntry = this.plugins.find((o) =>
			this.isSamePlugin(o, { id: id }),
		)
		if (!pluginEntry) {
			console.error(
				`plugin with id ${id} is not hydrated and thus can't be disabled`,
			)
			return
		} else if (pluginEntry.status === "stored-pending") {
			console.warn(
				`Plugin with id ${id} must be loaded for it to be disabled, it may be user enabled but not loaded yet but in that case it's invalid state since when state is ready all plugins should be loaded`,
			)
			return
		} else if (pluginEntry.status === "error") {
			console.error(
				`Plugin with id ${id} errored and thus needs to be rehydrated`,
			)
			return
		}

		await pluginEntry.spec.onUnload()

		const newConfig: LocalPluginConfig = {
			...pluginEntry.config,
			status: "disabled",
		}
		await this.repository.writeConfig(newConfig)

		pluginEntry = {
			status: "stored-pending",
			config: pluginEntry.config,
		}

		this.plugins = this.plugins.filter(
			(o) => !this.isSamePlugin(o, { config: pluginEntry.config }),
		)
		this.plugins.push(pluginEntry!)
	}

	getPluginEntries(): readonly PluginEntry[] {
		return this.plugins
	}

	private async hydratePlugin(id: string) {
		if (this.state !== "initializingMetadata") {
			console.error(
				"Hydrating plugins must be done in state initializingMetadata",
			)
			return
		}

		if (!(await this.repository.exists(id))) {
			console.error(
				`Plugin with ${id} can't be loaded since it is not saved`,
			)
			return
		}

		if (
			this.plugins.find(
				(o) =>
					(o.status === "loaded" || o.status === "stored-pending") &&
					this.isSamePlugin(o, { id: id }),
			)
		) {
			console.warn(
				`Plugin with ${id} is already enabled/loaded, skipping`,
			)
			return
		}

		let pluginEntry: PluginEntry
		let config: LocalPluginConfig

		try {
			config = await this.repository.readConfig(id)
			pluginEntry = {
				status: "stored-pending",
				config: config,
			}
		} catch (e) {
			console.error(
				`Failed to load persisted plugin with id ${id} with error ${e}`,
			)
			pluginEntry = {
				status: "error",
				id: id,
				error: new Error(
					`No handler is able to load plugin with id ${id}`,
				),
			}
		}

		this.plugins = this.plugins.filter(
			(o) => !this.isSamePlugin(o, { config: config }),
		)
		this.plugins.push(pluginEntry!)
	}

	/**
	 * Determines whether a plugin entry matches a target configuration, ID, or URL.
	 *
	 * @param entry - The plugin entry being evaluated.
	 * @param options - Target criteria to match against (config, id, or url).
	 * @returns true if the entry matches the target criteria, false otherwise.
	 */
	private isSamePlugin(
		entry: PluginEntry,
		options: {
			config?: LocalPluginConfig
			id?: string
			url?: string
		},
	): boolean {
		const targetId = options.config?.id || options.id
		const targetUrl = options.config?.url || options.url

		const entryId =
			entry.config?.id || (entry.status === "error" && entry.id)
		const entryUrl = this.getPluginUrl(entry)

		return (
			(targetId !== undefined && entryId === targetId) ||
			(targetUrl !== undefined && entryUrl === targetUrl)
		)
	}

	/**
	 * Determines the correct insertion index for a new plugin in the load order
	 * based on its priority, respecting existing plugins in the load order.
	 *
	 * @throws {Error} If a plugin listed in manifest.loadOrder is not currently loaded in memory.
	 */
	private getLoadOrderInsertionIndex(priority: number): number {
		let position = 0

		if (this.state !== "initializingPlugins" && this.state !== "ready") {
			throw new Error(
				"metadata must be initialized before determining loadOrder",
			)
		}

		for (const id of this.manifest.loadOrder) {
			const existingEntry = this.plugins.find((o) =>
				this.isSamePlugin(o, { id: id }),
			)

			if (!existingEntry || !existingEntry.config) {
				console.error(
					`Plugin with ID ${id} is in manifest.loadOrder but is not loaded in memory.`,
				)
				continue
			}

			if (existingEntry.config.priority < priority) {
				break
			}

			position++
		}

		return position
	}

	private getPluginUrl(entry: PluginEntry): string | null {
		if (entry.status === "loaded" || entry.status === "stored-pending") {
			return entry.config.url
		} else if (entry.status === "error") {
			if (entry.url) {
				return entry.url
			}
			return null
		} else {
			throw new PluginError("unknown entry status " + entry)
		}
	}

	private async loadBuiltinPluginSource() {
		try {
			const plugin = BuiltinPluginSource
			plugin.app = await this.getAppApi()

			const spec = await getPluginSpec(plugin)
			const config: LocalPluginConfig = {
				...spec.config,
				status: "enabled",
				url: "local",
				handlerId: "none",
				handlerPluginId: "none",
				loadedFrom: "plugin-source",
				priority: Number.NEGATIVE_INFINITY,
			}

			const pluginEntry: PluginEntry = {
				status: "loaded",
				plugin: plugin,
				spec: spec,
				config: config,
			}

			this.plugins.push(pluginEntry)
		} catch (e) {
			console.error(e)
			throw e
		}
	}

	// NOTE there is no validation and persisting for builtin plugins
	private async loadBuiltinPlugin(plugin: Plugin) {
		try {
			plugin.app = await this.getAppApi()

			const spec = await getPluginSpec(plugin)
			const config: LocalPluginConfig = {
				...spec.config,
				status: "enabled",
				url: "local",
				handlerId: "none",
				handlerPluginId: "none",
				loadedFrom: "plugin-source",
				priority: Number.NEGATIVE_INFINITY,
			}

			const pluginEntry: PluginEntry = {
				status: "loaded",
				plugin: plugin,
				spec: spec,
				config: config,
			}

			this.plugins.push(pluginEntry)
		} catch (e) {
			console.error(e)
			throw e
		}
	}
}
