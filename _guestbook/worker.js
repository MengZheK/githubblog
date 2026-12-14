import { DurableObject } from 'cloudflare:workers'

export class Board extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, token TEXT UNIQUE, page TEXT, name TEXT, body TEXT, created INTEGER)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS recent ON messages(page, id)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS cooldown (visitor TEXT PRIMARY KEY, until INTEGER)')
  }

  list(page, before) {
    return this.sql.exec('SELECT id, name, body, created FROM messages WHERE page=? AND id<? ORDER BY id DESC LIMIT 21', page, before).toArray()
  }

  publish(page, token, name, body, visitor) {
    const now = Date.now()
    const previous = this.sql.exec('SELECT page,name,body FROM messages WHERE token=?', token).toArray()[0]
    if (previous) return previous.page === page && previous.name === name && previous.body === body ? 200 : 409
    this.sql.exec('DELETE FROM cooldown WHERE until<=?', now)
    if (this.sql.exec('SELECT 1 FROM cooldown WHERE visitor=?', visitor).toArray().length) return 429
    this.sql.exec('INSERT INTO messages(token,page,name,body,created) VALUES(?,?,?,?,?)',token,page,name,body,now)
    this.sql.exec('INSERT INTO cooldown VALUES(?,?)',visitor,now+15000)
    return 201
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')
    const local = ['localhost','127.0.0.1'].includes(url.hostname)
    if (!['https://robotedu.cc','https://www.robotedu.cc'].includes(origin) &&
        !(local && /^http:\/\/(localhost|127\.0\.0\.1):48732$/.test(origin))) return new Response(null,{status:403})
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    }
    const reply = (data,status=200) => Response.json(data,{status,headers})
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
    const page = url.searchParams.get('page') || ''
    if (!/^\/(liuyan|\d{3,10}\.html)$/.test(page)) return reply({},400)
    const board = env.BOARD.get(env.BOARD.idFromName('robotedu'))
    if (request.method === 'GET') {
      const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER)
      if (!Number.isSafeInteger(before) || before<1) return reply({},400)
      return reply(await board.list(page,before))
    }
    if (request.method !== 'POST') return reply({},405)
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({},415)
    if (Number(request.headers.get('content-length') || Infinity)>8192) return reply({},413)
    const input = await request.json().catch(()=>null)
    if (!input || typeof input.body !== 'string' || typeof input.name !== 'string' ||
        typeof input.token !== 'string' || !/^[a-f0-9-]{36}$/.test(input.token)) return reply({},400)
    const body = input.body.trim()
    const name = input.name.trim() || '匿名访客'
    if (!body || body.length>500 || name.length>24 || input.website) return reply({},400)
    const visitor = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(request.headers.get('CF-Connecting-IP') || 'local'))
    const status = await board.publish(page,input.token,name,body,new Uint8Array(visitor).join('.'))
    return reply({},status)
  }
}
