import { getStore } from '@edgeone/pages-blob'
import { createHash } from 'node:crypto'

const digest = value => createHash('sha256').update(value).digest('hex')

export async function onRequest({ request, clientIp }) {
  const origin = request.headers.get('origin')
  const headers = {'Cache-Control':'no-store',Vary:'Origin'}
  if (['https://robotedu.cc','https://www.robotedu.cc'].includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    headers['Access-Control-Allow-Headers'] = 'Content-Type'
  } else if (request.method !== 'GET') {
    return new Response(null,{status:403})
  }
  const reply = (status,data={}) => Response.json(data,{status,headers})
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
  const params = new URL(request.url).searchParams
  const page = params.get('page')
  if (!/^\/(liuyan|\d{3,10}\.html)$/.test(page)) return reply(400)
  const prefix = 'posts' + page + '/'
  const replies = 'replies' + page + '/'
  const validId = value => typeof value === 'string' && /^\d{13}-[a-f0-9]{64}$/.test(value)
  try {
    const store = getStore({name:'robotkang',consistency:'strong'})
    if (request.method === 'GET') {
      const before = params.get('before') || ''
      const parent = params.get('parent')
      if (parent) {
        if (!validId(parent)) return reply(400)
        const prefix = replies + parent + '/'
        const {blobs} = await store.list({prefix,consistency:'strong'})
        const keys = blobs.map(b=>b.key).filter(k=>!before || k>prefix+before).sort().slice(0,21)
        const items = await Promise.all(keys.map(key=>store.get(key,{type:'json'})))
        return reply(200,items.filter(Boolean))
      }
      const {blobs} = await store.list({prefix,consistency:'strong'})
      const keys = blobs.map(item=>item.key).filter(key=>!before || key < prefix+before).sort().reverse().slice(0,21)
      const entries = await Promise.all(keys.map(key=>store.get(key,{type:'json'})))
      const result = entries.filter(Boolean)
      if (result.length) {
        const {blobs} = await store.list({prefix:replies,consistency:'strong'})
        const counts = new Map()
        for (const item of blobs) {
          const id = item.key.slice(replies.length).split('/')[0]
          counts.set(id,(counts.get(id)||0)+1)
        }
        for (const item of result) item.replyCount = counts.get(item.id)||0
      }
      return reply(200,result)
    }
    if (request.method !== 'POST') return reply(405)
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415)
    if (Number(request.headers.get('content-length'))>8192) return reply(413)
    const input = await request.json().catch(()=>null)
    if (!input || input.website || typeof input.name !== 'string' || typeof input.body !== 'string' ||
        typeof input.token !== 'string' || !/^[a-f0-9-]{36}$/i.test(input.token)) return reply(400)
    const name = input.name.trim() || '匿名访客'
    const body = input.body.trim()
    if (!body || body.length>500 || name.length>24) return reply(400)
    const parent = input.parent
    if (parent !== undefined) {
      if (!validId(parent)) return reply(400)
      if (!await store.get(prefix+parent,{type:'json'})) return reply(404)
    }
    const target = parent ? replies+parent+'/' : prefix
    const now = Date.now()
    const client = 'limits/' + digest(clientIp || 'unknown')
    const token = digest(input.token)
    const last = await store.get(client,{type:'json'})
    if (last && last.token !== token && now-last.created<15000) return reply(429)
    const {blobs} = await store.list({prefix:target,consistency:'strong'})
    const existing = blobs.find(entry=>entry.key.endsWith('-'+token))
    if (existing) return reply(200)
    const created = last?.token === token ? last.created : now
    const id = created + '-' + token
    await store.setJSON(client,{created,token})
    await store.setJSON(target+id,{id,created,name,body,...(parent ? {parent} : {})})
    return reply(201)
  } catch (error) {
    console.error('Guestbook storage error',error.name)
    return reply(503)
  }
}
