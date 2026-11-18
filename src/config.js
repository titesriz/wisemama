export const isDevMode = import.meta.env.VITE_APP_MODE === 'dev'

// Back office (`npm run backoffice`): dev mode on Anna's local server, where
// published packs can be edited and written to the repo files.
export const isBackOffice = import.meta.env.DEV && import.meta.env.MODE === 'backoffice'
