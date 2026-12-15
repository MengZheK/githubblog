(() => {
  const root = document.querySelector('#messages')
  const form = root.querySelector('form')
  const submit = form.querySelector('button')
  const feedback = form.querySelector('[role=status]')
  const status = root.querySelector('#loadStatus')
  const list = root.querySelector('#threads')
  const more = root.querySelector('#olderMessages')
  const refresh = root.querySelector('#refreshMessages')
  const local = ['localhost','127.0.0.1'].includes(location.hostname)
  const api = local ? 'http://127.0.0.1:48733' : root.dataset.api
  if (!api) {
    form.hidden = refresh.hidden = true
    status.textContent = '留言服务暂未开放。'
    return
  }
  const endpoint = new URL(api)
  endpoint.searchParams.set('page',root.dataset.page)
  let parent
  const target = document.createElement('div')
  target.className = 'reply-target'
  target.hidden = true
  const who = document.createElement('span')
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = '取消回复'
  target.append(who,cancel)
  form.prepend(target)
  function choose(entry) {
    parent = entry
    token = null
    target.hidden = !entry
    who.textContent = entry ? '回复 ' + entry.name + ' · ' + entry.body.slice(0,26) : ''
    submit.textContent = entry ? '发布回复' : '发布留言'
    feedback.textContent = ''
  }
  cancel.onclick = () => choose(null)
  function card(entry) {
    const article = document.createElement('article')
    const name = document.createElement('strong')
    const date = document.createElement('small')
    const body = document.createElement('p')
    name.textContent = entry.name
    date.textContent = '　' + new Date(entry.created).toLocaleString('zh-CN')
    body.textContent = entry.body
    article.append(name,date,body)
    return article
  }
  function thread(entry) {
    const article = card(entry)
    list.append(article)
    if (!Number.isInteger(entry.replyCount)) return
    const action = document.createElement('button')
    action.type = 'button'
    action.className = 'reply-action'
    action.textContent = '↳ 回复'
    action.onclick = () => {
      if (submit.disabled) return
      choose({ ...entry, reload })
      form.querySelector('textarea').focus()
    }
    const replies = document.createElement('div')
    const next = document.createElement('button')
    next.type = 'button'
    next.hidden = true
    article.append(action,replies,next)
    let after, batch = 0
    async function reload(append = false) {
      const version = ++batch
      next.disabled = true
      const url = new URL(endpoint)
      url.searchParams.set('parent',entry.id)
      if (append && after) url.searchParams.set('before',after)
      try {
        const res = await fetch(url,{signal:AbortSignal.timeout(12000)})
        if (!res.ok) throw Error()
        const items = await res.json()
        if (version !== batch) return
        if (!append) replies.replaceChildren()
        for (const item of items.slice(0,20)) {
          replies.append(card(item))
          after = item.id
        }
        next.hidden = items.length <= 20
        next.textContent = '更多回复'
      } catch {
        if (version !== batch) return
        next.hidden = false
        next.textContent = '回复加载失败，点击重试'
      } finally {
        if (version === batch) next.disabled = false
      }
    }
    next.onclick = () => reload(!!replies.children.length)
    if (entry.replyCount) reload()
  }
  let cursor
  let revision = 0
  async function load(append = false) {
    const version = ++revision
    const url = new URL(endpoint)
    if (append) url.searchParams.set('before',cursor)
    refresh.disabled = more.disabled = true
    status.textContent = '正在加载…'
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(12000)})
      if (!response.ok) throw Error()
      const entries = await response.json()
      if (version !== revision) return
      if (!append) list.replaceChildren()
      for (const entry of entries.slice(0,20)) {
        thread(entry)
        cursor = entry.id
      }
      more.hidden = entries.length <= 20
      status.textContent = list.children.length ? '' : '还没有留言，来写第一条吧。'
    } catch {
      if (version === revision) status.textContent = '读取失败，请点击刷新重试。'
    } finally {
      if (version === revision) refresh.disabled = more.disabled = false
    }
  }
  refresh.onclick = () => {
    if (parent) return parent.reload()
    load()
  }
  more.onclick = () => load(true)
  let token
  form.oninput = () => { token = null }
  form.onsubmit = async event => {
    event.preventDefault()
    const fields = new FormData(form)
    const body = fields.get('body').trim()
    if (!body) {
      feedback.textContent = '请输入留言内容。'
      return
    }
    token ||= crypto.randomUUID()
    const payload = {parent:parent?.id,token,body,name:fields.get('nickname'),website:fields.get('website')}
    for (const el of form.elements) el.disabled = true
    feedback.textContent = '正在发布…'
    try {
      const response = await fetch(endpoint,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)
      })
      if (response.status === 429) {
        feedback.textContent = '留言间隔为 15 秒，请稍后再试。'
        return
      }
      if (!response.ok) throw Error()
      const sent = parent
      form.reset()
      choose(null)
      feedback.textContent = sent ? '回复已发布。' : '留言已发布。'
      if (sent) await sent.reload()
      else await load()
    } catch {
      feedback.textContent = '未确认发布结果，请重试。'
    } finally {
      for (const el of form.elements) el.disabled = false
    }
  }
  submit.disabled = false
  load()
})()
