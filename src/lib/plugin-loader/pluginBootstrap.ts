import { getStorage } from "@/lib/storage"
import PluginManager from "./PluginManager"
import PluginRepository from "./PluginRepository"
import HandlerRegistry from "./HandlerRegistry"
import PluginResolver from "./PluginResolver"
import getAppApi from "./appApiImpl"

let managerInstance: PluginManager | null = null
let handlerRegistry: HandlerRegistry | null = null

export async function bootstrapPlugins(): Promise<PluginManager> {
	if (managerInstance) return managerInstance

	const storage = await getStorage()
	const repository = new PluginRepository(storage.paths)

	handlerRegistry = new HandlerRegistry(
		() =>
			managerInstance
				?.getPluginEntries()
				.filter((o) => o.status === "loaded")
				.map((o) => o.spec) ?? [],
	)

	const resolver = new PluginResolver(handlerRegistry, () => getAppApi())

	managerInstance = new PluginManager(repository, resolver, () => getAppApi())

	await managerInstance.init()
	return managerInstance
}

export function getPluginManager(): PluginManager {
	if (!managerInstance) {
		throw new Error(
			"PluginManager not initialized. Call bootstrapPlugins() first.",
		)
	}
	return managerInstance
}

export function getHandlerRegistry(): HandlerRegistry {
	if (!handlerRegistry) {
		throw new Error(
			"HandlerRegistry not initialized. Call bootstrapPlugins() first.",
		)
	}
	return handlerRegistry
}
