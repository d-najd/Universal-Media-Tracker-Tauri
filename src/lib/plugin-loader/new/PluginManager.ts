import PluginRepository from "./PluginRepository"
import PluginResolver from "./PluginResolver"
import PluginEntry from "./types/PluginEntry"
import PluginManifest from "./types/PluginManifest"
import LocalPluginSource from "@/app/plugins/BuiltinPluginSource"
import {
	LocalPluginConfig,
	Plugin,
	PluginSpec,
} from "@d-najd/universal-media-tracker-sdk"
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

	// Duplicate url detection?
	// TODO return type? bool if simple? or list? or make this one by one?
	//
	private async register(url: string) {
		const alreadyExists = this.plugins.some(
			(o) => this.getPluginUrl(o) === url,
		)
		if (alreadyExists) return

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

			if (resolvedPlugin.loadedFrom === "plugin-source") {
				await this.repository.writeCode(
					localPluginConfig.id,
					resolvedPlugin.code!,
				)
			}
			await this.repository.writeConfig(localPluginConfig)

			// Update manifest load order
			// Do this by checking whether all the plugins in loadOrder are loaded first if not crash since that is invalid state
			// can't check the load order if plugin is not loaded. so I know the correct insert position
			//
			// Update in-memory state (this.plugins)
		} catch (e) {
			console.error(e)
		}
	}

	/**
	 * Load all user-enabled plugins in the authoritative manifest load order.
	 */
	async loadAll(): Promise<void> {}

	/**
	 * Load and activate a single plugin by ID.
	 * Instantiates, sets plugin.app, runs plugin.onLoad(), and gets its spec.
	 */
	async load(id: string): Promise<void> {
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

		// Errored plugins are loaded from scratch
		//
		//

		// TODOOOOOOOO JUST GET THE URL AND PASS IT TO RESOLVER, THIS WILL CUT A LOT OF CODE
		const pendingPlugin = this.plugins.find(
			(o) => o.status === "stored-pending" && o.config.id === id,
		)

		if (pendingPlugin && pendingPlugin.status === "stored-pending") {
			config = pendingPlugin.config
		} else {
			config = await this.repository.readConfig(id)
		}

		const resolvedPlugin = await this.resolver.resolve(config.url)

		// Perhaps remove code from below since I use pluginResolver?
		// let plugin: Plugin
		//
		// if (config.loadedFrom === "plugin-source") {
		// 	const code = await this.repository.readCode(id)
		// 	plugin = await this.resolver.materializeFromCode(code)
		// } else {
		// 	// Loading from the handler seems less error prone since user may override the handler with another plugin
		// 	const pluginFactory = this.registry.getById(config.handlerId)
		//
		// 	if (!pluginFactory) {
		// 		console.error(
		// 			`Failed to load plugin with id ${id}, missing handler factory with id ${config.handlerId}`,
		// 		)
		// 		// TODO perhaps set state as error? PluginEntry?
		// 		return
		// 	}
		//
		// 	plugin = await pluginFactory.callback(config.url)
		// 	plugin.app = await getAppApi()
		// }

		// Call onload, the spec may be othten before if the plugin was loaded (stored-pending?)

		// TODO make sure all states, error, enabled, and the other 2 are properly handled

		// TODO perhaps check before if it exists in disabed plugins?
		//

		// const config = await this.repository.readConfig(id)
		//
		// if (config.loadedFrom) {
		//
		// }
	}

	private getPluginUrl(entry: PluginEntry): string {
		if (entry.status === "enabled" || entry.status === "stored-pending") {
			return entry.config.url
		} else if (entry.status === "unresolved" || entry.status === "error") {
			return entry.url
		} else {
			throw new PluginError("unknown entry status " + entry)
		}
	}

	private async initializeBasePlugins() {}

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
