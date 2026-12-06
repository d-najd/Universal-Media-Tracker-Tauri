const basePlugins = Object.keys(import.meta.glob("@/app/plugins/js/*.js"))

basePlugins.push("https://anime-kitsu.strem.fun/manifest.json") // For testing

export default basePlugins
