import {
	Avatar,
	Card,
	CardContent,
	CardHeader,
	createTheme,
	IconButton,
	Stack,
	ThemeProvider,
	Typography,
} from "@mui/material"
import plugin from "../.."
import { Settings } from "@mui/icons-material"
import { PluginState } from "@d-najd/universal-media-tracker-sdk"

const darkTheme = createTheme({
	cssVariables: true,
	shape: {
		borderRadius: "12px",
	},
	palette: {
		mode: "dark",
	},
})

export default function PluginsManagePage() {
	const pluginStates = plugin.app.plugin.getPluginStates()

	console.error(pluginStates)

	return (
		<ThemeProvider theme={darkTheme}>
			<Stack sx={{ px: 2, py: 2 }} spacing={1.5}>
				{pluginStates.map((item) => (
					<PluginStateCard
						key={item.id ?? item.url}
						pluginState={item}
					/>
				))}
			</Stack>
		</ThemeProvider>
	)
}

type PluginStateCardProps = {
	pluginState: PluginState
}

function PluginStateCard({ pluginState }: PluginStateCardProps) {
	const isError = pluginState.loadedStatus === "error"

	const id = pluginState.id ?? undefined
	const logo = !isError ? pluginState.logo : undefined
	const name = !isError ? pluginState.name : id
	const loadedStatus = pluginState.loadedStatus ?? undefined

	const exampleDescription =
		"This impressive paella is a perfect party dish and a fun meal to cook together with your guests. Add 1 cup of frozen peas along with the mussels, if you like."
	const description = isError ? pluginState.error.message : exampleDescription

	return (
		<>
			<Card>
				<CardHeader
					avatar={<Avatar src={logo} alt={name} />}
					title={name}
					subheader={loadedStatus}
					action={
						<IconButton>
							<Settings />
						</IconButton>
					}
				></CardHeader>
				<CardContent>
					<Typography
						variant="body2"
						sx={{ color: "text.secondary" }}
					>
						{description}
					</Typography>
				</CardContent>
			</Card>
		</>
	)
}
