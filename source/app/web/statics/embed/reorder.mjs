/*eslint-env browser*/

//config.order is a prefix. Keep base sections and manually specified keys in
//their slots, and leave the rest of the template's default order implicit.
export function movePlugin(order, custom, plugins, {from, to}) {
  const names = plugins.map(plugin => plugin.name)
  const end = order.indexOf(names[Math.max(from, to)])
  const slots = new Set(names)
  const [moved] = names.splice(from, 1)
  names.splice(to, 0, moved)
  let next = 0
  return order.slice(0, Math.max(end + 1, custom.size))
    .filter(key => slots.has(key) || key.startsWith("base.") || custom.has(key))
    .map(key => slots.has(key) ? names[next++] : key)
    .join(", ")
}

//Move rows visually while dragging. Only commit on release so the report
//doesn't re-render for every row the pointer crosses.
export function dragRow(event, count, commit) {
  if (!event.isPrimary || event.button !== 0 || event.currentTarget.disabled)
    return
  const {currentTarget: grip, pointerId, clientY} = event
  const row = grip.closest(".plugin")
  const rows = [...row.parentElement.children].slice(0, count)
  const from = rows.indexOf(row)
  const start = clientY + window.scrollY
  const controller = new AbortController()
  const {signal} = controller
  let boxes, frame, to = from, y = clientY
  grip.setPointerCapture(pointerId)

  function update() {
    const delta = y + window.scrollY - start
    const {top, bottom, height} = boxes[from]
    const offset = Math.max(boxes[0].top - top, Math.min(delta, boxes.at(-1).bottom - bottom))
    row.style.transform = `translateY(${offset}px)`
    to = from
    boxes.forEach((box, i) => {
      if (i === from)
        return
      const middle = box.top + box.height / 2
      const above = i < from && top + offset < middle
      const below = i > from && bottom + offset > middle
      if (above)
        to = Math.min(to, i)
      if (below)
        to = i
      rows[i].style.transform = above || below ? `translateY(${above ? height : -height}px)` : ""
    })
  }

  function scroll() {
    const speed = y < 48 ? y - 48 : Math.max(0, y - innerHeight + 48)
    if (row.isConnected && (speed < 0 ? to > 0 : speed > 0 && to < count - 1)) {
      const previous = window.scrollY
      window.scrollBy(0, Math.sign(speed) * Math.min(16, Math.ceil(Math.abs(speed) / 3)))
      if (window.scrollY !== previous) {
        update()
        frame = requestAnimationFrame(scroll)
      }
    }
  }

  function cancel() {
    controller.abort()
    cancelAnimationFrame(frame)
    if (grip.hasPointerCapture(pointerId))
      grip.releasePointerCapture(pointerId)
    row.classList.remove("moving")
    for (const item of rows)
      item.style.transform = ""
  }

  grip.addEventListener("pointermove", e => {
    if (e.pointerId !== pointerId)
      return
    y = e.clientY
    if (!boxes) {
      if (Math.abs(y - clientY) < 4)
        return
      boxes = rows.map(item => item.getBoundingClientRect())
      row.classList.add("moving")
    }
    update()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(scroll)
  }, {signal})
  grip.addEventListener("pointerup", e => {
    if (e.pointerId !== pointerId)
      return
    cancel()
    if (boxes)
      commit(to)
    else
      grip.focus({preventScroll: true})
  }, {signal})
  grip.addEventListener("lostpointercapture", cancel, {signal})
  grip.addEventListener("pointercancel", cancel, {signal})
  window.addEventListener("blur", cancel, {signal})
  window.addEventListener("keydown", e => {
    if (e.key === "Escape")
      cancel()
  }, {signal})
}
