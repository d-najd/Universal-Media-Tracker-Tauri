import {
	CatalogHandlerArgs,
	CatalogHandlerResponse,
	DecoratorHandlerArgs,
	DecoratorHandlerResponse,
	HandlerType,
	isThenable,
	MaybePromise,
	Meta,
	MetaHandlerArgs,
	MetaHandlerResponse,
	MetaPreview,
	metaPreviewEntryFilePath,
	Plugin,
	PluginConfig,
	StorageOptions,
} from "@d-najd/universal-media-tracker-sdk"

const options: PluginConfig = {
	logo: "",
	id: "internal-core",
	name: "Core plugin",
	version: "0.0.1",
}

const plugin = new Plugin(options)

plugin.defineDecoratorHandler({
	id: `${plugin.config.id}-decorator-verifier`,
	callback(args: DecoratorHandlerArgs): DecoratorHandlerResponse {
		if (args.handler.type !== HandlerType.Decorator || !plugin.app.isDev) {
			return {
				handler: args.handler,
			}
		}

		let decoratedCallback = args.handler.callback
		decoratedCallback = decoratorHandlerCallbackVerifier(decoratedCallback)

		return {
			handler: {
				...args.handler,
				callback: decoratedCallback,
			},
		}
	},
})

plugin.defineDecoratorHandler({
	id: `${plugin.config.id}-catalog-middleware`,
	callback(args: DecoratorHandlerArgs): DecoratorHandlerResponse {
		if (args.handler.type !== HandlerType.Catalog) {
			return {
				handler: args.handler,
			}
		}

		let decoratedCallback = args.handler.callback
		decoratedCallback = catalogMiddleware(decoratedCallback)

		return {
			handler: {
				...args.handler,
				callback: decoratedCallback,
			},
		}
	},
})

plugin.defineDecoratorHandler({
	id: `${plugin.config.id}-meta-middleware`,
	callback(args: DecoratorHandlerArgs): DecoratorHandlerResponse {
		if (args.handler.type !== HandlerType.Meta) {
			return {
				handler: args.handler,
			}
		}

		let decoratedCallback = args.handler.callback
		decoratedCallback = metaMiddleware(decoratedCallback)

		return {
			handler: {
				...args.handler,
				callback: decoratedCallback,
			},
		}
	},
})

function catalogMiddleware(
	callback: (
		args: CatalogHandlerArgs,
	) => MaybePromise<CatalogHandlerResponse>,
): (args: CatalogHandlerArgs) => MaybePromise<CatalogHandlerResponse> {
	return (args: CatalogHandlerArgs): MaybePromise<CatalogHandlerResponse> => {
		const maybeResult = callback(args)

		const processResult = async (
			result: CatalogHandlerResponse,
		): Promise<CatalogHandlerResponse> => {
			const processedEntries = []
			for (const entry of result.data) {
				// const presistedMeta = (await persistMediaItem(
				// 	entry,
				// )) as MetaPreview
				// processedEntries.push(presistedMeta)
				// processedEntries.push(entry)
			}

			return {
				...result,
				data: processedEntries,
			}
		}

		return isThenable(maybeResult)
			? maybeResult.then(processResult)
			: processResult(maybeResult)
	}
}

// TODO needs testing
function metaMiddleware(
	callback: (args: MetaHandlerArgs) => MaybePromise<MetaHandlerResponse>,
): (args: MetaHandlerArgs) => MaybePromise<MetaHandlerResponse> {
	return (args: MetaHandlerArgs): MaybePromise<MetaHandlerResponse> => {
		const maybeResult = callback(args)

		const processResult = async (
			result: MetaHandlerResponse,
		): Promise<MetaHandlerResponse> => {
			const presistedMeta = (await persistMediaItem(result.data)) as Meta

			return {
				...result,
				data: presistedMeta,
			}
		}

		return isThenable(maybeResult)
			? maybeResult.then(processResult)
			: processResult(maybeResult)
	}
}

// const persistMediaPreviewItem = async (
// 	data: Meta,
// 	handlerId: string,
// ): Promise<Meta | MetaPreview> => {
// 	try {
// 		const paths = plugin.app.storage.paths
// 		const entryPath = metaPreviewEntryFilePath(handlerId, data.ids)
//
// 		paths.write(path, data)
// 	} catch (e) {}
// }

// FIXME may need removal
const persistMediaItem = async (
	data: Meta | MetaPreview,
): Promise<Meta | MetaPreview> => {
	try {
		const mediaStorage = plugin.app.storage.media
		let existingData: MetaPreview | Meta | null = null
		let existingMetadata: StorageOptions | undefined

		for (const id of data.ids) {
			if (await mediaStorage.exists(id)) {
				console.warn("EXISTS")
				console.error(data)
				console.warn(data.ids)
				existingMetadata = await mediaStorage.readMetadataById(id)
				console.warn("META EXISTS")

				const rawData = await mediaStorage.readById(
					// TODO if existing metadata is passed this fails????
					id,
				)

				console.warn("DATA EXISTS")

				existingData = rawData ? JSON.parse(rawData as string) : null

				console.error("EXISTING WAS")
				console.error(existingData?.ids)

				console.error("MERGED IS")

				const mergedIds = Array.from(
					new Set([
						...(existingData?.ids ?? []),
						...(data.ids ?? []),
					]),
				)
				console.error(mergedIds)
				break
			}
		}

		const mergedIds = Array.from(
			new Set([...(existingData?.ids ?? []), ...(data.ids ?? [])]),
		)

		const finalData = {
			...existingData,
			...data,
			ids: mergedIds,
		}

		await mediaStorage.write(
			mergedIds,
			JSON.stringify(finalData),
			existingMetadata,
		)

		return finalData
	} catch (e) {
		console.error(`Failed to process meta/preview for [${data.ids}]: ${e}`)
	}
	return data
}

// TODO needs testing
function decoratorHandlerCallbackVerifier(
	callback: (
		args: DecoratorHandlerArgs,
	) => MaybePromise<DecoratorHandlerResponse>,
): (args: DecoratorHandlerArgs) => MaybePromise<DecoratorHandlerResponse> {
	return (
		args: DecoratorHandlerArgs,
	): MaybePromise<DecoratorHandlerResponse> => {
		const maybeResult = callback(args)

		const validate = (
			result: DecoratorHandlerResponse,
		): DecoratorHandlerResponse => {
			if (
				result.handler.id !== args.handler.id ||
				result.handler.type !== args.handler.type
			) {
				throw new Error(
					`Handler decorator returned invalid result, undecorated with id ${args.handler.id} and type ${args.handler.type} decorated to id ${result.handler.id} and type ${result.handler.type}`,
				)
			}

			return result
		}

		return isThenable(maybeResult)
			? maybeResult.then(validate)
			: validate(maybeResult)
	}
}

export default plugin
