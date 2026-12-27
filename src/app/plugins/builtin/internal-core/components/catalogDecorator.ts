import {
	CatalogHandlerArgs,
	CatalogHandlerResponse,
	isThenable,
	MaybePromise,
	MetaPreview,
	ResourceBrowseOptionArgs,
} from "@d-najd/universal-media-tracker-sdk"

type CatalogState = {
	// Includes options for searching, except skip, if the options don't match (say user searches with other category) the old state should be wiped
	options: ResourceBrowseOptionArgs[]
	// old fetched items, key is compound key of sorted(ids)
	fetchedItems: Map<string, MetaPreview>
	// plugins aren't perfect, sometimes they return duplicates, sometiems they return less items, so we need to keep track of the real skip number
	realSkip: number
}

// String is the handler id
const catalogStates: Map<string, CatalogState> = new Map()

const DEFAULT_CATALOG_PAGE_SIZE = 20
const MAX_FETCH_FAILED_TIMES = 3

function catalogMiddleware(
	callback: (
		args: CatalogHandlerArgs,
	) => MaybePromise<CatalogHandlerResponse>,
	handlerId: string,
): (args: CatalogHandlerArgs) => MaybePromise<CatalogHandlerResponse> {
	return (args: CatalogHandlerArgs): MaybePromise<CatalogHandlerResponse> => {
		const validatedArgs = validateArgs(args)
		const state = syncCatalogState(args, handlerId)

		const pageSize = validatedArgs.options!.find(
			(o) => o.name === "pageSize",
		)!.input as number
		const skip = validatedArgs.options!.find((o) => o.name === "skip")!
			.input as number

		let failedAttempts = 0

		const getPagedResult = (): CatalogHandlerResponse => ({
			data: state.fetchedItems
				.values()
				.drop(skip)
				.take(pageSize)
				.toArray(),
		})

		const handleResponse = (response: CatalogHandlerResponse): boolean => {
			const batchSize =
				response.data.length > 0
					? response.data.length
					: DEFAULT_CATALOG_PAGE_SIZE
			state.realSkip += batchSize

			const newItems = removeDuplicateMetaPreviews(response.data, state)

			if (newItems.length === 0) {
				failedAttempts++
				if (failedAttempts >= MAX_FETCH_FAILED_TIMES) return true
			} else {
				failedAttempts = 0
			}

			for (const item of newItems) {
				state.fetchedItems.set(createCompoundKey(item.ids), item)
			}

			return false
		}

		const resolveLoop = (): MaybePromise<CatalogHandlerResponse> => {
			while (state.fetchedItems.size < skip + pageSize) {
				const currentArgs = constructRealArgs(validatedArgs, state)
				const result = callback(currentArgs)

				if (isThenable(result)) {
					return result.then((response) => {
						const shouldStop = handleResponse(response)
						return shouldStop ||
							state.fetchedItems.size >= skip + pageSize
							? getPagedResult()
							: resolveLoop()
					})
				} else {
					const shouldStop = handleResponse(result)
					if (shouldStop) break
				}
			}

			return getPagedResult()
		}

		return resolveLoop()
	}
}

function removeDuplicateMetaPreviews(
	mappedData: readonly MetaPreview[],
	state: CatalogState,
): MetaPreview[] {
	return mappedData.filter((item) => {
		const key = createCompoundKey(item.ids)
		return !state.fetchedItems.has(key)
	})
}

function syncCatalogState(
	args: CatalogHandlerArgs,
	handlerId: string,
): CatalogState {
	const currentOptions = [...(args.options ?? [])]
		.filter((opt) => opt.name !== "skip" && opt.name !== "pageSize")
		.sort((a, b) => a.name.localeCompare(b.name))

	const previousState = catalogStates.get(handlerId)

	const isSameOptions =
		previousState &&
		previousState.options.length === currentOptions.length &&
		previousState.options.every((prevOpt, idx) => {
			const currOpt = currentOptions[idx]
			return (
				prevOpt.name === currOpt.name && prevOpt.input === currOpt.input
			)
		})

	if (isSameOptions) {
		return previousState
	}

	const newState: CatalogState = {
		options: currentOptions,
		fetchedItems: new Map(),
		realSkip: 0,
	}

	catalogStates.set(handlerId, newState)
	return newState
}

function validateArgs(args: CatalogHandlerArgs): CatalogHandlerArgs {
	const options = [...(args?.options ?? [])]

	if (typeof options.find((o) => o.name === "pageSize")?.input !== "number") {
		upsertOption(options, {
			name: "pageSize",
			input: DEFAULT_CATALOG_PAGE_SIZE,
		})
	}

	if (typeof options.find((o) => o.name === "skip")?.input !== "number") {
		upsertOption(options, {
			name: "skip",
			input: 0,
		})
	}

	return {
		...args,
		options,
	}
}

function upsertOption(
	options: ResourceBrowseOptionArgs[],
	option: ResourceBrowseOptionArgs,
): void {
	const idx = options.findIndex((o) => o.name === option.name)
	if (idx === -1) options.push(option)
	else options[idx] = option
}

function constructRealArgs(
	args: CatalogHandlerArgs,
	state: CatalogState,
): CatalogHandlerArgs {
	const options = [...(args.options ?? [])].filter((o) => o.name !== "skip")
	options.push({ name: "skip", input: state.realSkip })

	return {
		...args,
		options,
	}
}

function createCompoundKey(ids: readonly string[]): string {
	return ids.toSorted().join("-")
}

export default catalogMiddleware
