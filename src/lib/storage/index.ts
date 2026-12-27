import { StorageApi } from "@d-najd/universal-media-tracker-sdk"
import IDBDirStorage from "./directory-storage/IDBDirStorage"
import DirIdStorage from "./id-storage/DirIdStorage"

let storageApi: StorageApi | null = null

// TODO perhaps think in the future whether to remove media and add catalog one, like an extension if IDBDirStorage which will index based on the compound ids for both
export async function getStorage(): Promise<StorageApi> {
	if (storageApi === null) {
		const pathsApi = await IDBDirStorage.create()
		const mediaApi = await DirIdStorage.create(pathsApi, "media")
		storageApi = {
			paths: pathsApi,
			media: mediaApi,
			factory: {
				createDirIdStorage: (storage, name) =>
					DirIdStorage.create(storage, name),
			},
		}
	}

	return storageApi
}
