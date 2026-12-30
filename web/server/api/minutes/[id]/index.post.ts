import { parseId } from '../../../services/access'
import { actionSchema, applyAction } from '../../../services/actions'
import { requireUser } from '../../../utils/auth'
import { useDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = parseId(getRouterParam(event, 'id'))
  const action = await readValidatedBody(event, actionSchema.parse)
  await applyAction(useDb(), id, user.id, action)
  return { ok: true }
})
