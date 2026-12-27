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

// const MANIFEST_STRING = "/manifest.json"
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
		const catalogState = syncCatalogState(args, handlerId)

		const pageSize = validatedArgs.options!.find(
			(o) => o.name === "pageSize",
		)!.input as number
		const skip = validatedArgs.options!.find((o) => o.name === "skip")!
			.input as number

		let failedFetchTimes = 0

		const processBatch = (
			response: CatalogHandlerResponse,
		): MaybePromise<CatalogHandlerResponse | boolean> => {
			catalogState.realSkip =
				response.data.length ?? DEFAULT_CATALOG_PAGE_SIZE

			const newData = removeDuplicateMetaPreviews(
				response.data,
				catalogState,
			)

			if (newData.length === 0) {
				failedFetchTimes += 1
				if (failedFetchTimes === MAX_FETCH_FAILED_TIMES) {
					return true // break loop indicator
				}
			} else {
				failedFetchTimes = 0
			}

			for (const item of newData) {
				const compoundKey = createCompoundKey(item.ids)
				catalogState.fetchedItems.set(compoundKey, item)
			}

			return false
		}

		const finish = (): CatalogHandlerResponse => {
			const itemsToReturn = catalogState.fetchedItems
				.values()
				.drop(skip)
				.take(pageSize)
				.toArray()

			return {
				data: itemsToReturn,
			}
		}

		const nextLoop = (): MaybePromise<CatalogHandlerResponse> => {
			while (catalogState.fetchedItems.size < skip + pageSize) {
				const realArgs = constructRealArgs(validatedArgs, catalogState)
				const maybeResponse = callback(realArgs)

				if (isThenable(maybeResponse)) {
					return maybeResponse.then((response) => {
						const shouldBreak = processBatch(response)
						if (shouldBreak) {
							return finish()
						}
						return nextLoop()
					})
				} else {
					const shouldBreak = processBatch(maybeResponse)
					if (shouldBreak) {
						break
					}
				}
			}

			return finish()
		}

		return nextLoop()
	}
}

function removeDuplicateMetaPreviews(
	mappedData: readonly MetaPreview[],
	catalogState: CatalogState,
) {
	return mappedData.filter((o) => {
		const compoundKey = createCompoundKey(o.ids)

		return !catalogState.fetchedItems.has(compoundKey)
	})
}

function syncCatalogState(args: CatalogHandlerArgs, handlerId: string) {
	const optionsCopy = [...(args.options ?? [])].filter(
		(opt) => opt.name !== "skip" && opt.name !== "pageSize",
	)

	const previousCatalogState = catalogStates.get(handlerId)
	if (
		previousCatalogState &&
		previousCatalogState.options.length === optionsCopy.length &&
		optionsCopy.every((o) => previousCatalogState!.options.includes(o))
	) {
		return previousCatalogState
	} else {
		const cleanCatalogState: CatalogState = {
			options: optionsCopy,
			fetchedItems: new Map(),
			realSkip: 0,
		}

		catalogStates.set(handlerId, cleanCatalogState)

		return cleanCatalogState
	}
}

/**
 * Validate that all the args here are valid such as
 */
function validateArgs(args: CatalogHandlerArgs): CatalogHandlerArgs {
	function upsertOption(
		options: ResourceBrowseOptionArgs[],
		option: ResourceBrowseOptionArgs,
	): void {
		const idx = options.findIndex((o) => o.name === option.name)
		if (idx === -1) options.push(option)
		else options[idx] = option
	}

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
		options: options,
	}
}

/**
 * The real args that will be passed to the callback
 * {validateArgs} is assumed to have been called before
 */
function constructRealArgs(
	args: CatalogHandlerArgs,
	catalogState: CatalogState,
) {
	let options = [...(args.options ?? [])]
	options = options.filter((o) => o.name !== "skip")
	options.push({ name: "skip", input: catalogState.realSkip })

	return {
		...args,
		options: options,
	}
}

function createCompoundKey(ids: readonly string[]): string {
	return ids.toSorted().join("-")
}
