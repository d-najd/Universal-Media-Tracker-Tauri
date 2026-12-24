import { IdStorageOptions } from "@d-najd/universal-media-tracker-sdk"

export const DefaultIdStorageOptions = (): Partial<IdStorageOptions> => ({
	policy: undefined, // If policy is undefined it checks across all policies
	backend: "indexeddb",
	profile: "default",
	fileExtension: "bin",
	driver: "id-storage",
})
