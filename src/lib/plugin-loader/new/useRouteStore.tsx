import ReactInitializing from "@/lib/init/reactInit"
import { getHandlerRegistry } from "@/lib/plugin-loader/new/pluginBootstrap"
import { CreateScreenHandler } from "@d-najd/universal-media-tracker-sdk"
import React, { useState } from "react"
import { RouteObject } from "react-router"
import { create } from "zustand"

interface RouteStore {
	routes: RouteObject[]
	generateRoutes: () => Promise<RouteObject[]>
}

const routeComponentCache = new Map<string, React.FC>()

function getOrCreateRouteWrapper(handler: CreateScreenHandler) {
	let Wrapper = routeComponentCache.get(handler.id!)
	if (!Wrapper) {
		Wrapper = function RouteWrapper() {
			const [reactLoaded, setReactLoaded] = useState(false)

			const content = handler
				.callback({
					path: window.location.pathname,
					pattern: handler.pattern,
				})
				.content()

			return reactLoaded ? (
				<>{content}</>
			) : (
				<ReactInitializing
					initializedCallback={() => setReactLoaded(true)}
				/>
			)
		}
		routeComponentCache.set(handler.id!, Wrapper)
	}
	return Wrapper
}

export const useRouteStore = create<RouteStore>((set) => ({
	routes: [],
	generateRoutes: async () => {
		const registry = getHandlerRegistry()
		const handlers = registry.getByType(
			"ui-screen",
		) as unknown as CreateScreenHandler[]

		const routes: RouteObject[] = handlers.map((handler) => {
			const Component = getOrCreateRouteWrapper(handler)
			return {
				path: handler.pattern,
				element: <Component />,
			}
		})

		set({ routes })
		return routes
	},
}))
