(() => {
  const links = [...document.querySelectorAll('[data-topic]')]
  const years = document.querySelector('.timeline-nav')
  function filter() {
    const topic = new URLSearchParams(location.search).get('tag')
    const active = links.find(link => link.dataset.topic === topic) || links[0]
    for (const link of links) link.setAttribute('aria-current', String(link === active))
    const tag = active.dataset.topic
    let dated = 0
    let total = 0
    for (const group of document.querySelectorAll('.history section')) {
      let count = 0
      for (const row of group.querySelectorAll('[data-topics]')) {
        row.hidden = !!tag && !row.dataset.topics.split('|').includes(tag)
        if (!row.hidden) count++
      }
      group.hidden = !count
      const label = group.querySelector('h2 small')
      if (label) label.textContent = count + ' 篇'
      if (group.id) {
        const jump = years.querySelector('a[href="#' + group.id + '"]')
        jump.hidden = !count
        if (location.hash === jump.hash) jump.setAttribute('aria-current','location')
        else jump.removeAttribute('aria-current')
        jump.title = count + ' 篇'
        dated += count
      }
      total += count
    }
    document.querySelector('.history [role=status]').textContent = total + ' 篇'
    years.hidden = !dated
  }
  for (const link of links) link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    history.pushState(null, '', link.href)
    filter()
  }
  window.addEventListener('hashchange', filter)
  window.addEventListener('popstate', filter)
  window.addEventListener('pageshow', filter)
  filter()
})()
