(() => {
  const box = document.querySelector('.music-box')
  const audio = box.querySelector('audio')
  const select = box.querySelector('select')
  const status = box.querySelector('[role=status]')
  const [prev,next] = box.querySelectorAll('button')
  let timer, failed = 0
  function choose(index, retry = false) {
    clearTimeout(timer)
    if (!retry) {
      failed = 0
      status.textContent = ''
    }
    select.selectedIndex = (index + select.length) % select.length
    audio.src = select.value
    audio.play().catch(error => {
      if (error.name === 'NotAllowedError') status.textContent = '请点击播放按钮继续'
    })
  }
  function skip() {
    clearTimeout(timer)
    if (++failed >= select.length) {
      status.textContent = '暂时无法播放，请重新选曲。'
      failed = 0
      return
    }
    status.textContent = '上一首音源不可用，已自动切换。'
    choose(select.selectedIndex + 1, true)
  }
  audio.onplay = () => {
    clearTimeout(timer)
    timer = setTimeout(skip, 10000)
  }
  audio.onpause = () => clearTimeout(timer)
  audio.onplaying = () => {
    clearTimeout(timer)
    failed = 0
  }
  audio.onerror = skip
  audio.onended = next.onclick = () => choose(select.selectedIndex + 1)
  prev.onclick = () => choose(select.selectedIndex - 1)
  select.onchange = () => choose(select.selectedIndex)
  audio.volume = 0.45
  audio.src = select.value
})()
