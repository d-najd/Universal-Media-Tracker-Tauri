import {
	CatalogHandlerArgs,
	CatalogHandlerResponse,
	catalogStateFilePath,
	isThenable,
	MaybePromise,
	MetaPreview,
	ResourceBrowseOptionArgs,
	StorageOptions,
} from "@d-najd/universal-media-tracker-sdk"
import plugin from ".."

// NOTE the compound id should be handlerId-sorted(ids)

const catalogStateStorageOptions: Partial<StorageOptions> = {
	policy: "session",
}

type CatalogState = {
	// Includes options for searching, except skip, if the options don't match (say user searches with other category) the old state should be wiped
	options: ResourceBrowseOptionArgs[]
	// old fetched items
	fetchedItems: MetaPreview[]
	// Stemio plugins aren't perfect, sometimes they return duplicates, sometiems they return less items, so we need to keep track of the real skip number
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
): (args: CatalogHandlerArgs) => MaybePromise<CatalogHandlerResponse> {
	return (args: CatalogHandlerArgs): MaybePromise<CatalogHandlerResponse> => {
		// TODO verify with caching layer first before fetching
		const maybeResult = callback(args)

		const processResult = async (
			result: CatalogHandlerResponse,
		): MaybePromise<CatalogHandlerResponse> => {
			args.options

			const pageSize = args!.options!.find((o) => o.name === "pageSize")!
				.input as number

			const skip = args!.options!.find((o) => o.name === "skip")!
				.input as number

			// const processedEntries = []
			// for (const entry of result.data) {
			// 	// const presistedMeta = (await persistMediaItem(
			// 	// 	entry,
			// 	// )) as MetaPreview
			// 	// processedEntries.push(presistedMeta)
			// 	// processedEntries.push(entry)
			// }
			//
			// return {
			// 	...result,
			// 	data: processedEntries,
			// }
		}

		return isThenable(maybeResult)
			? maybeResult.then(processResult)
			: processResult(maybeResult)
	}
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
			fetchedItems: [],
			realSkip: 0,
		}

		catalogStates.set(handlerId, cleanCatalogState)

		return cleanCatalogState
	}
}
