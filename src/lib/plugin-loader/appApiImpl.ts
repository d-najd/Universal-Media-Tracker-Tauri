import AppApi, {
	StorageApi,
} from "node_modules/@d-najd/universal-media-tracker-sdk/dist/AppApi"
import { getHandlerRegistry, getPluginManager } from "./pluginBootstrap"
import { getStorage } from "@/lib/storage"
import { PluginState } from "@d-najd/universal-media-tracker-sdk"
import PluginEntry from "./types/PluginEntry"
import { isDev } from "../utils"

let appApiPromise: Promise<AppApi> | null = null
let cachedStorage: StorageApi | null = null

export default function getAppApi(): Promise<AppApi> {
	if (!appApiPromise) {
		appApiPromise = (async () => {
			const manager = getPluginManager()
			const handlerRegistry = getHandlerRegistry()

			if (!cachedStorage) {
				cachedStorage = await getStorage()
			}

			return {
				plugin: {
					getPluginStates: (): PluginState[] => {
						return manager.getPluginEntries().map(toPluginState)
					},
					getMatchingHandlers: (condition) =>
						handlerRegistry.getMatching(condition),
					invokeCallbackOnHandler: <T, R>(
						id: string,
						args: T,
					): Promise<R> => handlerRegistry.invoke(id, args),
				},
				storage: cachedStorage,
				isDev: isDev,
			}
		})()
	}
	return appApiPromise
}

function toPluginState(entry: PluginEntry): PluginState {
	switch (entry.status) {
		case "loaded":
		case "stored-pending": {
			const config = entry.config
			return {
				loadedStatus: entry.status,
				status: config.status,
				url: config.url,
				id: config.id,
				name: config.name,
				version: config.version,
				logo: config.logo,
				priority: config.priority,
				handlerId: config.handlerId,
				handlerPluginId: config.handlerPluginId,
				loadedFrom: config.loadedFrom,
			}
		}
		case "error": {
			return {
				loadedStatus: "error",
				url: entry.url,
				id: entry.id,
				error: entry.error,
			}
		}
	}
}
