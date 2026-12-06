import {
	Handler,
	HandlerType,
	PluginSpec,
} from "@d-najd/universal-media-tracker-sdk"

export default class HandlerRegistry {
	constructor(private getSpecs: () => PluginSpec[]) {}

	/**
	 * Collects all handlers from the current specs, deduped by handler id.
	 *
	 * Winner: last occurrence wins - later-loaded plugins override earlier ones.
	 * Order: result follows load order of the winning handlers.
	 *
	 * TODO add decorating (decorator handlers) here, at runtime before returning a handler
	 */
	private getDedupedWithOwner(): Array<{
		handler: Handler
		pluginId: string
	}> {
		const specs = this.getSpecs()
		const indexById = new Map<string, number>() // To avoid O(n^2)
		const deduped: Array<{ handler: Handler; pluginId: string }> = []

		for (const spec of specs) {
			for (const handler of spec.handlers) {
				const entry = { handler, pluginId: spec.config.id }
				const idx = indexById.get(handler.id)
				if (idx !== undefined) {
					// Last-loaded wins, but position is preserved at the first occurrence
					deduped[idx] = entry
				} else {
					indexById.set(handler.id, deduped.length)
					deduped.push(entry)
				}
			}
		}
		return deduped
	}

	private getDeduped(): Handler[] {
		return this.getDedupedWithOwner().map((o) => o.handler)
	}

	/**
	 * Get the id that a handler belongs to by handler's id
	 */
	getOwnerById(id: string): string | undefined {
		const deduped = this.getDedupedWithOwner()
		const found = deduped.find(
			(handlerWithOnwer) => handlerWithOnwer.handler.id === id,
		)

		if (found) {
			return found.pluginId
		}
		return undefined
	}

	/**
	 * Single handler by id, or undefined.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getById(id: string): Handler | undefined {
		const deduped = this.getDeduped()
		return deduped.find((handler) => handler.id === id)
	}

	/**
	 * All handlers of the given type, or empty array.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getByType(type: HandlerType | string): Handler[] {
		const deduped = this.getDeduped()
		return deduped.filter((handler) => handler.type === type)
	}

	/**
	 * All handlers matching the predicate, or empty array.
	 * Later-loaded plugins override earlier ones. Never throws.
	 */
	getMatching(condition: (handler: Handler) => boolean): Handler[] {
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
