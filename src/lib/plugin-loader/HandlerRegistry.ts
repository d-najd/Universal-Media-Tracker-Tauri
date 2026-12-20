import {
	DecoratorHandler,
	DecoratorHandlerArgs,
	DecoratorHandlerResponse,
	HandlerType,
	isThenable,
	MaybePromise,
	PluginSpec,
	PublicHandler,
} from "@d-najd/universal-media-tracker-sdk"

export default class HandlerRegistry {
	constructor(private getSpecs: () => PluginSpec[]) {}

	// TODO perhaps find which decorators weren't applied? add a way for that? but don't think it's feasable (passing decorators won't be possible)?
	private decorate(
		handler: PublicHandler,
		decorators: readonly DecoratorHandler[],
	): PublicHandler {
		if (decorators.length === 0) {
			return handler
		}

		let currentCallback = handler.callback
		const appliedDecorators: DecoratorHandler[] = []

		for (const decorator of decorators) {
			appliedDecorators.push(decorator)

			const previousCallback = currentCallback
			currentCallback = (
				args: DecoratorHandlerArgs, // May also be the args for the decorated function
			): MaybePromise<unknown> => {
				const maybeResponse = decorator.callback({
					handler: {
						...args.handler,
						callback: previousCallback,
						pluginId: handler.pluginId,
						appliedDecorators: [...appliedDecorators],
					},
				})

				const invoke = (
					response: DecoratorHandlerResponse,
				): MaybePromise<unknown> => {
					// Args here is correct since this is the internal function, after the decorator
					return response.handler.callback(args)
				}

				return isThenable(maybeResponse)
					? maybeResponse.then(invoke)
					: invoke(maybeResponse)
			}
		}

		return {
			...handler,
			callback: currentCallback,
			appliedDecorators: [...appliedDecorators],
		}
	}

	/**
	 * Collects all handlers from the current specs, deduped by handler id.
	 *
	 * Winner: last occurrence wins - later-loaded plugins override earlier ones.
	 * Order: result follows load order of the winning handlers.
	 */
	private getDeduped(): readonly PublicHandler[] {
		const specs = this.getSpecs()
		const indexById = new Map<string, number>()
		const deduped: PublicHandler[] = []
		const decorators: DecoratorHandler[] = []

		for (const spec of specs) {
			for (const handler of spec.handlers) {
				let publicHandler: PublicHandler = {
					...handler,
					pluginId: spec.config.id,
					appliedDecorators: [],
				}

				publicHandler = this.decorate(publicHandler, decorators)
				if (publicHandler.type === HandlerType.Decorator) {
					decorators.push(publicHandler as DecoratorHandler)
				}

				const idx = indexById.get(handler.id)
				if (idx !== undefined) {
					// Last-loaded wins, but position is preserved at the first occurrence
					deduped[idx] = publicHandler
				} else {
					indexById.set(handler.id, deduped.length)
					deduped.push(publicHandler)
				}
			}
		}
		return deduped
	}

	/**
	 * Single handler by id, or undefined.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getById(id: string): PublicHandler | undefined {
		const deduped = this.getDeduped()
		return deduped.find((handler) => handler.id === id)
	}

	/**
	 * All handlers of the given type, or empty array.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getByType(type: PublicHandler | string): readonly PublicHandler[] {
		const deduped = this.getDeduped()
		return deduped.filter((handler) => handler.type === type)
	}

	/**
	 * All handlers matching the predicate, or empty array.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getMatching(
		condition: (handler: PublicHandler) => boolean,
	): readonly PublicHandler[] {
		const deduped = this.getDeduped()
		return deduped.filter(condition)
	}

	/**
	 * Invoke a handler by id. Resolves via getById().
	 * Throws if no handler with that id exists.
	 */
	async invoke<T, R>(id: string, args: T): Promise<R> {
		const handler = this.getById(id)

		if (!handler) {
			throw Error(`Handler with requested id: ${id} doesn't exist`)
		}

		return await handler.callback(args)
	}
}
