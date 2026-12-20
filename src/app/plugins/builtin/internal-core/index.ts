import {
	DecoratorHandlerArgs,
	DecoratorHandlerResponse,
	HandlerType,
	isThenable,
	MaybePromise,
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

// plugin.defineDecoratorHandler({
// 	id: `${plugin.config.id}-meta-enricher`,,
//
// })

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
