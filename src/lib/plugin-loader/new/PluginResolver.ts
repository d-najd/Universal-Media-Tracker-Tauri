import {
	Handler,
	AppApi,
	Plugin,
	PluginFactoryHandlerArgs,
	PluginFactoryHandlerResponse,
	PluginSpec,
	PluginSourceHandlerArgs,
	PluginSourceHandlerResponse,
} from "@d-najd/universal-media-tracker-sdk"
import HandlerRegistry from "./HandlerRegistry"
import { ResolvedPlugin } from "./types/ResolvedPlugin"

export default class PluginResolver {
	constructor(
		private handlerRegistry: HandlerRegistry,
		private getAppApi: () => Promise<AppApi>,
	) {}

	async resolve(url: string): Promise<ResolvedPlugin | null> {
		const sourceResult = await this.trySources(url)
		if (sourceResult) return sourceResult

		const factoryResult = await this.tryFactories(url)
		if (factoryResult) return factoryResult

		return null
	}

	async materializeFromCode(code: string): Promise<Plugin> {
		const blob = new Blob([code], {
			type: "text/javascript",
		})
		const url = URL.createObjectURL(blob)
		const module = await import(/* @vite-ignore */ url)
		URL.revokeObjectURL(url)
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const plugin = module! as any
		plugin.app = await this.getAppApi()
		return module.default
	}

	private async trySources(url: string): Promise<ResolvedPlugin | null> {
		const handlers: Handler<
			PluginSourceHandlerArgs,
			PluginSourceHandlerResponse
		>[] = this.handlerRegistry.getByType("plugin-source")

		const args: PluginSourceHandlerArgs = {
			url: url,
		}

		for (const handler of handlers) {
			try {
				const response = await handler.callback(args)

				if (response.status === "skip") {
					continue
				}

				if (response.status === "invalid") {
					console.error(
						`Plugin source ${handler.id} failed for URL ${url}: ${response.reason}`,
					)
					continue
				}

				if (response.status === "valid") {
					const plugin = await this.materializeFromCode(response.code)

					const pluginId = this.handlerRegistry.getOwnerById(
						handler.id,
					)!

					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					const spec = (await (plugin as any).getSpec()) as PluginSpec

					const resolved: ResolvedPlugin = {
						plugin: plugin,
						spec: spec,
						handlerId: handler.id,
						handlerPluginId: pluginId,
						loadedFrom: "plugin-source",
					}

					return resolved
				}
			} catch (err: unknown) {
				console.error(
					`Error invoking plugin source ${handler.id} for URL ${url}:`,
					err,
				)
			}
		}

		return null
	}

	private async tryFactories(url: string): Promise<ResolvedPlugin | null> {
		const handlers: Handler<
			PluginFactoryHandlerArgs,
			PluginFactoryHandlerResponse
		>[] = this.handlerRegistry.getByType("plugin-factory")

		const args: PluginFactoryHandlerArgs = {
			url: url,
		}

		for (const handler of handlers) {
			try {
				const response = await handler.callback(args)

				if (response.status === "skip") {
					continue
				}

				if (response.status === "invalid") {
					console.error(
						`Plugin factory ${handler.id} failed for URL ${url}: ${response.reason}`,
					)
					continue
				}

				if (response.status === "valid") {
					const plugin = response.plugin

					const pluginId = this.handlerRegistry.getOwnerById(
						handler.id,
					)!

					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					const spec = (await (plugin as any).getSpec()) as PluginSpec

					const resolved: ResolvedPlugin = {
						plugin: plugin,
						spec: spec,
						handlerId: handler.id,
						handlerPluginId: pluginId,
						loadedFrom: "plugin-factory",
					}

					return resolved
				}
			} catch (err: unknown) {
				console.error(
					`Error invoking plugin factory ${handler.id} for URL ${url}:`,
					err,
				)
			}
		}

		return null
	}
}
