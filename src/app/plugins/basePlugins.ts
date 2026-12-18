// const basePlugins = Object.keys(import.meta.glob("@/app/plugins/js/*.js"))

const base = "/src/app/plugins/js/"
const basePlugins = [
	`${base}internal-core.js`,
	`${base}default-ui.js`,
	`${base}stremio.js`,
]

basePlugins.push("https://anime-kitsu.strem.fun/manifest.json") // For testing

export default basePlugins
