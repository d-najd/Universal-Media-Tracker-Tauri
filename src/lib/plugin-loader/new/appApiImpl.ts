import {
	Handler,
	PublicPluginConfig,
} from "@d-najd/universal-media-tracker-sdk"
import LocalPluginConfig from "./types/LocalPluginConfig"
import AppApi from "node_modules/@d-najd/universal-media-tracker-sdk/dist/AppApi"
import HandlerRegistry from "./HandlerRegistry"
import { getStorage } from "@/lib/storage"
import { getHandlerRegistry, getPluginManager } from "./pluginBootstrap"

let appApiPromise: Promise<AppApi> | null = null

/**
 * Maps internal storage-specific LocalPluginConfig to the public-facing PublicPluginConfig.
 */
function toPublicConfig(local: LocalPluginConfig): PublicPluginConfig {
	const {
		id,
		name,
		version,
		logo,
		url,
		handlerId,
		handlerPluginId,
		loadedFrom,
		priority,
		status,
		...publicConfig
	} = local
	return publicConfig as PublicPluginConfig
}

let appApi: AppApi | null = null
export default async function getAppApi(): Promise<AppApi> {
	if (!appApiPromise) {
		appApiPromise = async () => {
			const manager = getPluginManager()
			const registry = getHandlerRegistry()

			return {}
		}
	}
	// if (!appApi) {
	// 	appApi = {
	// 		plugin: {
	// 			getLocalPluginConfigs: (): LocalPluginConfig[] =>
	// 				PluginManagerStore.getLocalPluginConfigs(),
	// 			getHandlersMatching: (
	// 				condition: (entry: Handler) => boolean,
	// 			): Handler[] => HandlerRegistry.getHandlersMatching(condition),
	// 			getHandlersMatchingWithPluginId: (
	// 				condition: (entry: [string, Handler]) => boolean,
	// 			): Map<string, Handler[]> =>
	// 				HandlerRegistry.getHandlersMatchingWithPluginId(condition),
	// 			invokeCallbackOnHandler: <T, R>(
	// 				id: string,
	// 				args: T,
	// 			): Promise<R> =>
	// 				HandlerRegistry.invokeCallbackOnHandler(id, args),
	// 		},
	// 		storage: await getStorage(),
	// 	}
	// }
	// return appApi!
}
