import {
	DecoratorHandlerArgs,
	DecoratorHandlerResponse,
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
	async callback(
		args: DecoratorHandlerArgs,
	): Promise<DecoratorHandlerResponse> {
		if (args.handler.type !== "decorator") {
			return {
				handler: args.handler,
			}
		}

		let decoratedCallback = args.handler.callback
		if (plugin.app.isDev) {
			decoratedCallback =
				decoratorHandlerCallbackVerifier(decoratedCallback)
		}

		return {
			handler: {
				...args.handler,
				callback: decoratedCallback,
			},
		}
	},
})

function decoratorHandlerCallbackVerifier(
	callback: (args: DecoratorHandlerArgs) => Promise<DecoratorHandlerResponse>,
): (args: DecoratorHandlerArgs) => Promise<DecoratorHandlerResponse> {
	return async (
		args: DecoratorHandlerArgs,
	): Promise<DecoratorHandlerResponse> => {
		const result = await callback(args)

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
}

export default plugin
