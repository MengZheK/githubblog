(() => {
  const body = document.querySelector('.guest textarea[name=body]')
  if (body) {
    const counter = document.createElement('small')
    counter.className = 'counter'
    body.after(counter)
    const update = () => { counter.textContent = body.value.length + ' / ' + body.maxLength }
    body.addEventListener('input', update)
    body.form.addEventListener('reset', () => requestAnimationFrame(update))
    update()
  }

  const search = document.querySelector('#findTopic')
  if (!search) return
  const links = [...document.querySelectorAll('.topics-nav a')]
  const rows = [...document.querySelectorAll('.papers a')].map(el => ({
    el, tags: el.dataset.topics.split('|'),
    text: (el.querySelector('span').textContent + ' ' + el.dataset.topics).toLowerCase()
  }))
  const reset = document.querySelector('#resetTopic')
  function filter() {
    let hash
    try { hash = decodeURIComponent(location.hash) } catch { hash = '#all' }
    const current = links.find(link => link.getAttribute('href') === hash) || links[0]
    links.forEach(link => link.setAttribute('aria-current', String(link === current)))
    const tag = current === links[0] ? '' : hash.slice(1, -4)
    const query = search.value.trim().toLowerCase()
    let count = 0
    for (const { el, tags, text } of rows) {
      el.hidden = (tag && !tags.includes(tag)) || !text.includes(query)
      if (!el.hidden) count++
    }
    document.querySelector('.query span').textContent = count + ' 篇'
    reset.hidden = count > 0
  }
  reset.onclick = () => {
    search.value = ''
    location.hash = 'all'
    filter()
    search.focus()
  }
  search.addEventListener('input', filter)
  window.addEventListener('hashchange', filter)
  filter()
})()
