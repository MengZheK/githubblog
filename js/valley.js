(function () {
  const get=selector=>document.querySelector(selector)

  let current = ''
  let pending = ''
  let yesterday = false
  const info = get('.photo-info')
  const day = get('#day')
  async function refreshWallpaper(previous = yesterday) {
    const date = new Date(Date.now() + (previous ? -16 : 8) * 3600000)
      .toISOString().slice(0, 10).replaceAll('-', '')
    if (current === date || pending) return
    pending = date
    day.disabled = true
    try {
      const response = await fetch('https://bing.ee123.net/img/?type=json&date=' + date,
        {signal: AbortSignal.timeout(9000), referrerPolicy:'no-referrer'})
      const data = await response.json()
      const url = new URL(data.imgurl)
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.bing.com')) return
      const image = new Image()
      image.referrerPolicy = 'no-referrer'
      image.alt = ''
      image.className = 'scene'
      image.src = url.href
      await image.decode()
      const old = get('.scene.active')
      old.after(image)
      image.classList.add('active')
      old.remove()
      info.hidden = false
      info.querySelector('span').textContent = data.imgtitle
      info.querySelector('small').textContent = 'Bing · ' + data.date + '  ' + data.imgcopyright
      day.textContent = previous ? '今日' : '昨日'
      current = date
      yesterday = previous
    } catch {
      if (current) day.textContent = '重试'
    } finally {
      pending = ''
      day.disabled = false
    }
  }
  day.onclick = () => refreshWallpaper(!yesterday)
  refreshWallpaper()
  setInterval(() => refreshWallpaper(), 300000)
  window.addEventListener('online', () => refreshWallpaper())
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshWallpaper()
  })
  for (const image of document.querySelectorAll('.thumb')) {
    image.onerror = () => image.remove()
    if (image.complete && !image.naturalWidth) image.remove()
  }
  if (matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)').matches) {
    get('.stage-cover').onpointermove = event => {
      if (!document.body.classList.contains('reading')) {
        get('.scene').style.translate = (event.clientX / innerWidth - .5) * 14 + 'px 0'
      }
    }
  }

  function applyTheme(dark) {
    document.body.classList.toggle('night', dark)
    get('#theme').textContent = dark ? '☀' : '☾'
  }
  const system = matchMedia('(prefers-color-scheme: dark)')
  let preference
  try { preference = localStorage.getItem('theme') } catch {}
  applyTheme(preference ? preference === 'dark' : system.matches)
  system.onchange = () => { if (!preference) applyTheme(system.matches) }
  get('#theme').onclick = () => {
    const dark = !document.body.classList.contains('night')
    preference = dark ? 'dark' : 'light'
    applyTheme(dark)
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch {}
  }
  const searchBox = get('#search')
  if (searchBox) {
    const results = get('#results')
    const category = get('#category')
    const year = get('#year')
    get('#random').onclick = () => {
      const pool = results.querySelectorAll('a:not([hidden])')
      if (pool.length) location.assign(pool[Math.floor(Math.random()*pool.length)].href)
    }
    function filter() {
      const query = searchBox.value.trim().toLowerCase()
      const active = !!(query || category.value || year.value)
      results.hidden = !active
      get('#browse').hidden = active
      get('.tools h2').textContent = active ? '搜索结果' : '最新文章'
      let count = 0
      for (const entry of results.querySelectorAll('a')) {
        entry.hidden = (year.value && entry.dataset.year !== year.value)
          || (category.value && !entry.dataset.tags.split('|').includes(category.value))
          || !(entry.textContent + entry.dataset.tags).toLowerCase().includes(query)
        if (!entry.hidden) count++
      }
      results.querySelector('p').textContent = count ? count + ' 篇文章' : '没有匹配的文章'
      get('#random').disabled = !count
    }
    category.onchange = year.onchange = searchBox.oninput = filter
    window.addEventListener('pageshow', filter)
  }
  function navigate() {
    if (document.body.classList.contains('home')) {
      const open = ['#blog', '#search'].includes(location.hash)
      document.body.classList.toggle('reading', open)
      get('.byline').href = open ? '/' : '/#blog'
      get('.byline').textContent = open ? '← 返回封面' : '进入博客　→'
    }
    if (location.hash === '#search' && searchBox) searchBox.focus()
  }
  window.addEventListener('hashchange', navigate)
  window.addEventListener('keydown', event => {
    if (event.key === '/' && !event.target.closest('input,textarea,[contenteditable]')) {
      event.preventDefault()
      if (searchBox && document.body.classList.contains('reading')) searchBox.focus()
      else location.href = '/#search'
    }
  })
  navigate()
})()

if (document.body.classList.contains('home') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const subtitle = document.querySelector('.subtitle')
  const lines = [subtitle.textContent, '记录我的机器人实验', '也写代码之外的生活']
  let index = 0
  setInterval(() => {
    if (document.hidden || document.body.classList.contains('reading')) return
    index = (index + 1) % lines.length
    subtitle.textContent = lines[index]
    subtitle.animate([{opacity:0}, {opacity:1}], {duration:600})
  }, 9000)
}

for (const image of document.querySelectorAll('.prose img:not(#zoom img)')) {
  function missing() {
    const note = document.createElement('span')
    note.className = 'media-missing'
    note.textContent = image.alt ? '图片暂不可用 · ' + image.alt : '图片暂不可用'
    image.replaceWith(note)
    const link = document.createElement('a')
    link.href = image.src
    link.textContent = ' 查看原图地址'
    const parent = note.closest('a') || note
    parent.after(link)
  }
  image.addEventListener('error', missing, {once:true})
  if (image.complete && image.naturalWidth === 0) missing()
}
