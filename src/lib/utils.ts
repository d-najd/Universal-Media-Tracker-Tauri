import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs))
}

export const isDev =
	Boolean(import.meta.env.DEV) || Boolean(import.meta.env.TAURI_DEV_HOST)
