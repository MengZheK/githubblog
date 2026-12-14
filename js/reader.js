(function () {
  const story = document.querySelector('#story')
  const get = id => document.getElementById(id)
  const chapters = get('chapters')
  const zoom = get('zoom')
  const headings = story.querySelectorAll('h1,h2,h3,h4')
  headings.forEach((heading, index) => {
    if (!heading.id) heading.id = 'part-' + index
    const link = document.createElement('a')
    link.href = '#' + encodeURIComponent(heading.id)
    link.textContent = heading.textContent
    link.onclick = () => chapters.close()
    chapters.append(link)
  })
  get('toc').hidden = !headings.length
  get('toc').onclick = () => chapters.showModal()
  for (const dialog of [chapters, zoom]) {
    dialog.querySelector('button').onclick = () => dialog.close()
    dialog.onclick = event => {
      if (event.target === dialog) dialog.close()
    }
  }
  for (const image of story.querySelectorAll('img')) {
    if (image.closest('a,h6') || (image.width && image.width < 64)) continue
    image.loading = 'lazy'
    image.tabIndex = 0
    image.classList.add('enlarge')
    image.onclick = () => {
      const full = zoom.querySelector('img')
      full.src = image.currentSrc || image.src
      full.alt = image.alt
      zoom.showModal()
    }
    image.onkeydown = event => {
      if (event.key === 'Enter') image.click()
    }
  }
  for (const pre of story.querySelectorAll('pre')) {
    const button = document.createElement('button')
    button.className = 'copy'
    button.textContent = '复制代码'
    pre.before(button)
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent)
        button.textContent = '已复制'
      } catch {
        const range = document.createRange()
        range.selectNodeContents(pre)
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        button.textContent = '已选中，请手动复制'
      }
      setTimeout(() => button.textContent = '复制代码', 2200)
    }
  }
  let size = 17
  const key = 'reading:' + location.pathname
  let saved = 0
  try {
    size = Number(localStorage.getItem('fontSize')) || size
    saved = Number(localStorage.getItem(key))
  } catch {}
  function resize(delta) {
    size = Math.max(15, Math.min(24, size + delta))
    story.style.fontSize = size + 'px'
    try { localStorage.setItem('fontSize', size) } catch {}
  }
  resize(0)
  get('smaller').onclick = () => resize(-1)
  get('larger').onclick = () => resize(1)
  get('up').onclick = () => window.scrollTo(0, 0)
  get('resume').hidden = !(saved > 0)
  get('resume').onclick = () => {
    window.scrollTo(0, saved)
    get('resume').hidden = true
  }
  const progress = get('progress')
  function update() {
    const rect = story.getBoundingClientRect()
    progress.value = (innerHeight - rect.top) / Math.max(1, rect.height)
  }
  window.addEventListener('scroll', update, {passive:true})
  window.addEventListener('resize', update)
  window.addEventListener('pagehide', () => {
    try {
      if (progress.value >= 1) localStorage.removeItem(key)
      else if (scrollY > 250) localStorage.setItem(key, scrollY)
    } catch {}
  })
  update()
})()

const supportPanel = document.getElementById('support-panel')
document.getElementById('support').onclick = () => supportPanel.showModal()
supportPanel.onclick = event => {
  if (event.target === supportPanel) supportPanel.close()
}

// Collapse legacy manual indentation without changing code samples.
for (const paragraph of document.querySelectorAll('#story p')) {
  for (const node of paragraph.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && /[\u2003\u3000]{6,}/.test(node.data)) {
      node.data = node.data.replace(/[\u2003\u3000]{6,}/g,'　　')
    }
  }
}
