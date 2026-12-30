import { readLogo } from '../utils/logo'

export default defineEventHandler(async () => ({ hasLogo: Boolean(await readLogo()) }))
