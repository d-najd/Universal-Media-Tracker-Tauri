import PluginRepository from "./PluginRepository"
import PluginResolver from "./PluginResolver"
import PluginEntry from "./types/PluginEntry"
import PluginManifest from "./types/PluginManifest"
import LocalPluginSource from "@/app/plugins/BuiltinPluginSource"
import { LocalPluginConfig } from "@d-najd/universal-media-tracker-sdk"
import getAppApi from "../appApiImpl"
import basePlugins from "@/app/plugins/basePlugins"
import { effectivePluginPriority } from "./types/PluginPriority"
import HandlerRegistry from "./HandlerRegistry"
import { getPluginSpec } from "./pluginUtils"

class PluginError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "PluginError"
	}
}

class PluginRegisterError extends PluginError {
	constructor(url: string) {
		super(`Failed to register plugin with url ${url}`)
		this.message = "PluginRegisterError"
	}
}

export default class PluginManager {
	private plugins: PluginEntry[] = []
	private manifest!: PluginManifest
	// TODO put states and write at which state each method can be used, perhaps use state management like in android
	private state: "" | "loaded"

	constructor(
		private repository: PluginRepository,
		private resolver: PluginResolver,
		private registry: HandlerRegistry,
	) {}

	async init(): Promise<void> {
		this.manifest = await this.repository.readManifest()

		await this.loadBuiltinPluginSource()

		// TODO load the plugins from load order, I.E persisted here in case basePluginsInitialized was not updated

		if (!this.manifest.basePluginsInitialized) {
			for (const url in basePlugins) {
				this.register(url)
			}
		}
	}

	// TODO return type? bool if simple? or list? or make this one by one?
	// TODO on error remove invalid persisted state if any?
	/*
	 * Registers plugin with status: "disabled"
	 *
	 * @see load()
	 */
	private async register(url: string) {
		const alreadyExists = this.plugins.some(
			(o) => this.getPluginUrl(o) === url,
		)
		if (alreadyExists) return

		if (!this.didAllPluginsLoad()) {
			console.error(
				`All persisted plugins must load before registering new ones!`,
			)
			return
		}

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
				status: "stored",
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
		} catch (e) {
			console.error(e)
		}
	}

	/**
	 * Determines the correct insertion index for a new plugin in the load order
	 * based on its priority, respecting existing plugins in the load order.
	 *
	 * @throws {Error} If a plugin listed in manifest.loadOrder is not currently loaded in memory.
	 */
	private getLoadOrderInsertionIndex(priority: number): number {
		let position = 0

		for (const id of this.manifest.loadOrder) {
			const existingEntry = this.plugins.find((o) => o.config?.id === id)

			if (!existingEntry || !existingEntry.config) {
				throw new Error(
					`Invalid state: Plugin with ID ${id} is in manifest.loadOrder but is not loaded in memory.`,
				)
			}

			if (existingEntry.config.priority < priority) {
				break
			}

			position++
		}

		return position
	}

	private async didAllPluginsLoad() {
		const activeLoadOrder = await this.getActiveLoadOrder()
		const enabledIds = this.plugins
			.map((o) => o.config?.id)
			.filter((o) => o != undefined)

		return activeLoadOrder.every((l) => enabledIds.some((o) => o === l))
	}

	/**
	 * Load all user-enabled plugins in the authoritative manifest load order.
	 */
	private async loadAll(): Promise<void> {
		const pluginIds = this.manifest.loadOrder

		for (const pluginId in pluginIds) {
		}
	}

	/**
	 * Load and activate a single plugin by ID.
	 * Instantiates, sets plugin.app, runs plugin.onLoad(), and gets its spec.
	 */
	async enable(id: string): Promise<void> {
		if (!(await this.repository.exists(id))) {
			console.error(
				`Plugin with ${id} can't be loaded since it is not saved`,
			)
			return
		}

		if (
			this.plugins.find(
				(o) => o.status === "enabled" && o.config.id === id,
			)
		) {
			console.warn(
				`Plugin with ${id} is already enabled/loaded, skipping`,
			)
			return
		}

		let config: LocalPluginConfig

		const pendingPlugin = this.plugins.find(
			(o) => o.status === "stored" && o.config.id === id,
		)
		if (pendingPlugin && pendingPlugin.status === "stored") {
			config = pendingPlugin.config
		} else {
			// Errored plugins are loaded from scratch
			config = await this.repository.readConfig(id)
		}

		const resolvedPlugin = await this.resolver.resolve(config.url)

		let pluginEntry: PluginEntry
		if (!resolvedPlugin) {
			console.warn(`Failed to load plugin with id ${id}`)
			pluginEntry = {
				status: "error",
				url: config.url,
				config: config,
				error: new Error(
					`No handler is able to load plugin with url ${config.url}`,
				),
			}
		} else {
			await resolvedPlugin.spec.onLoad()

			pluginEntry = {
				status: "enabled",
				plugin: resolvedPlugin.plugin,
				spec: resolvedPlugin.spec,
				config: config,
			}
		}

		this.plugins = this.plugins.filter(
			(o) => this.getPluginUrl(o) !== config.url,
		)
		this.plugins.push(pluginEntry)
	}

	private getPluginUrl(entry: PluginEntry): string {
		if (entry.status === "enabled" || entry.status === "stored") {
			return entry.config.url
		} else if (entry.status === "error") {
			return entry.url
		} else {
			throw new PluginError("unknown entry status " + entry)
		}
	}

	/**
	 * Whether the plugin is marked as enabled in the pluginConfig, I.E marked for loading
	 */
	private async isPluginUserEnabled(id: string) {
		let config = this.plugins.find((o) => o.config?.id === id)?.config

		if (!config) {
			config = await this.repository.readConfig(id)
		}

		return config.status === "enabled"
	}

	/**
	 * @see isPluginUserEnabled
	 */
	private async getActiveLoadOrder(): Promise<string[]> {
		const results = await Promise.all(
			this.manifest.loadOrder.map(async (id) => ({
				id,
				isEnabled: await this.isPluginUserEnabled(id),
			})),
		)

		return results.filter((r) => r.isEnabled).map((r) => r.id)
	}

	// NOTE there is no validation for LocalPluginSource
	private async loadBuiltinPluginSource() {
		try {
			const plugin = LocalPluginSource
			plugin.app = await getAppApi()

			const spec = await getPluginSpec(plugin)
			const config: LocalPluginConfig = {
				...spec.config,
				status: "enabled",
				url: "lcoal",
				handlerId: "none",
				handlerPluginId: "none",
				loadedFrom: "plugin-source",
				priority: Number.NEGATIVE_INFINITY,
			}

			const pluginEntry: PluginEntry = {
				status: "enabled",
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
