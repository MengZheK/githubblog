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
  const api = local ? 'http://127.0.0.1:8787' : root.dataset.api
  if (!api) {
    form.hidden = refresh.hidden = true
    status.textContent = '留言服务暂未开放。'
    return
  }
  const endpoint = new URL(api)
  endpoint.searchParams.set('page',root.dataset.page)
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
        const article = document.createElement('article')
        const name = document.createElement('strong')
        const date = document.createElement('small')
        const body = document.createElement('p')
        name.textContent = entry.name
        date.textContent = '　' + new Date(entry.created).toLocaleString('zh-CN')
        body.textContent = entry.body
        article.append(name,date,body)
        list.append(article)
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
  refresh.onclick = () => load()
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
    const payload = {token,body,name:fields.get('nickname'),website:fields.get('website')}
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
      form.reset()
      token = null
      feedback.textContent = '留言已发布。'
      await load()
    } catch {
      feedback.textContent = '未确认发布结果，请重试。'
    } finally {
      for (const el of form.elements) el.disabled = false
    }
  }
  submit.disabled = false
  load()
})()
