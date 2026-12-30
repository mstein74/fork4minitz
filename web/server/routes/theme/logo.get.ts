import { readLogo } from '../../utils/logo'

export default defineEventHandler(async (event) => {
  const logo = await readLogo()
  if (!logo) throw createError({ statusCode: 404 })
  setHeader(event, 'content-type', logo.type)
  return logo.data
})
