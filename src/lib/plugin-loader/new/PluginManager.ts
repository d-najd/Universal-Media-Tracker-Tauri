import { resolve } from "dns"
import PluginRepository from "./PluginRepository"
import PluginResolver from "./PluginResolver"
import PluginEntry from "./types/PluginEntry"
import PluginManifest from "./types/PluginManifest"
import LocalPluginSource from "@/app/plugins/BuiltinPluginSource"
import {
	LocalPluginConfig,
	PluginSpec,
} from "@d-najd/universal-media-tracker-sdk"
import getAppApi from "../appApiImpl"
import basePlugins from "@/app/plugins/basePlugins"

export default class PluginManager {
	private plugins: PluginEntry[] = []
	private manifest!: PluginManifest

	constructor(
		private repository: PluginRepository,
		private resolver: PluginResolver,
	) {}

	async init(): Promise<void> {
		this.manifest = await this.repository.readManifest()

		await this.loadBuiltinPluginSource()

		if (!this.manifest.basePluginsInitialized) {
			this.register(...basePlugins)
		}
	}

	// Duplicate url detection?
	async register(...urls: string[]) {}

	private async initializeBasePlugins() {}

	// NOTE there is no validation for LocalPluginSource
	private async loadBuiltinPluginSource() {
		try {
			const plugin = LocalPluginSource
			plugin.app = await getAppApi()
			const spec = (await (plugin as any).getSpec()) as PluginSpec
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

	// private static async loadLocalPluginSource() {
	// 	try {
	// 		const plugin = LocalPluginSource
	// 		// eslint-disable-next-line @typescript-eslint/no-explicit-any
	// 		const spec = (await (plugin as any).getSpec()) as PluginSpec
	// 		const descriptor: PluginDescriptor = {
	// 			config: spec.config as LocalPluginConfig,
	// 			// uri: localPluginSourceRelativePath,
	// 			status: "enabled",
	// 			plugin: plugin,
	// 			spec: spec,
	// 		}
	//
	// 		this.plugins.set(spec.config.id, descriptor)
	// 	} catch (e) {
	// 		console.error(e)
	// 		throw e
	// 	}
	// }
}
