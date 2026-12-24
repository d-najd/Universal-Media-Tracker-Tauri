import { Plugin, PluginSpec } from "@d-najd/universal-media-tracker-sdk"
import LocalPluginConfig from "./LocalPluginConfig"

/**
 * In-memory state of a plugin known to the PluginManager.
 *
 *   unresolved ──resolve──► stored ──load(hydrate)──► enabled
 *        │                        ▲                     │
 *        │                        └────────unload───────┘
 *        │
 *        └──resolve fails──► error
 *
 * `config.status` (on disk) holds user intent ("enabled" | "disabled").
 * `PluginEntry.status` (in memory) holds load state. They are independent.
 */
type PluginEntry =
	/** Loaded, instance in memory, `onLoad()` has run. */
	| {
			readonly status: "loaded"
			readonly plugin: Plugin
			readonly spec: PluginSpec
			readonly config: LocalPluginConfig
	  }
	/** On disk, not loaded. Becomes `enabled` on next load, if user-enabled. */
	| {
			readonly status: "stored-pending"
			readonly config: LocalPluginConfig
	  }
	/** Resolution or activation failed. `config` present if failure was post-persist. */
	| {
			readonly status: "error"
			readonly url?: string
			readonly id?: string
			readonly config?: LocalPluginConfig
			readonly error: Error
	  }

export default PluginEntry
