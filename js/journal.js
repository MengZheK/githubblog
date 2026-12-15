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
})()
