import {
	DecoratorHandlerArgs,
	DecoratorHandlerResponse,
	HandlerType,
	isThenable,
	MaybePromise,
	MetaHandlerArgs,
	MetaHandlerResponse,
	Plugin,
	PluginConfig,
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
	id: `${plugin.config.id}-meta-enricher`,
	callback(args: DecoratorHandlerArgs): DecoratorHandlerResponse {
		if (args.handler.type !== HandlerType.Meta) {
			return {
				handler: args.handler,
			}
		}
	},
})

// TODO implement catalog middleware if needed
function metaMiddleware(
	callback: (args: MetaHandlerArgs) => MaybePromise<MetaHandlerResponse>,
): (args: MetaHandlerArgs) => MaybePromise<MetaHandlerResponse> {
	return (args: MetaHandlerArgs): MaybePromise<MetaHandlerResponse> => {
		const maybeResult = callback(args)

		const processResult = async (
			result: MetaHandlerResponse,
		): Promise<MetaHandlerResponse> => {
			try {
				const mediaStorage = plugin.app.storage.media

				for (const id of result.data.ids) {
					if (await mediaStorage.exists(id)) {
						await mediaStorage.addAliases(id, result.data.ids)
						const oldSavedData = JSON.parse(
							(await mediaStorage.readById(id)) as string,
						)
						// TODO make sure that this properly updates the old data with new, that the ids are properly spread out and user defined data as well.
						//

						const newData = {
							...oldSavedData,
							...result,
						}

						await mediaStorage.write(ids, data)

						return {
							...oldSavedData,
							...result,
						}
					}
				}
			} catch (e) {
				console.error(
					`failed to enrich ${result.data.ids} with error ${e}`,
				)
			}
			return result
		}

		return isThenable(maybeResult)
			? maybeResult.then(processResult)
			: processResult(maybeResult)
	}
}

// function metaEnricher(
// 	callback: (args: any) => MaybePromise<any>,
// ): (args: DecoratorHandlerArgs) => MaybePromise<DecoratorHandlerResponse> {
// 	return async (args: DecoratorHandlerArgs): Promise<any> => {
// 		//        try {
// 		// const result = (await callback(args)) as any as MetaHandlerResponse
// 		// const storageMedia = plugin.app.storage.media
// 		//        } catch (e) {
// 		//
// 		//        }
//
//
// 		//
// 		// const validate = (
// 		// 	result: DecoratorHandlerResponse,
// 		// ): DecoratorH= ()andlerResponse => {
// 		// 	if (
// 		// 		result.handler.id !== args.handler.id ||
// 		// 		result.handler.type !== args.handler.type
// 		// 	) {
// 		// 		throw new Error(
// 		// 			`Handler decorator returned invalid result, undecorated with id ${args.handler.id} and type ${args.handler.type} decorated to id ${result.handler.id} and type ${result.handler.type}`,
// 		// 		)
// 		// 	}
// 		//
// 		// 	return result
// 		// }
// 		//
// 		// return isThenable(maybeResult)
// 		// 	? maybeResult.then(validate)
// 		// 	: validate(maybeResult)
// 	}
// }

// TODO add Decorates the meta to include data from the catalog if omitted

// TODO verify that this is working correctly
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
