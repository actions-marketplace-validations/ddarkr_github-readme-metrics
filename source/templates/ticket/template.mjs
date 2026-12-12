/**Keep the ticket's XHTML and embedded font license intact during SVG output. */
export default async function({q}, _, {imports}) {
  q.raw = true
  if (q.repo)
    await imports.templates.repository(...arguments)
  else
    await imports.plugins.core(...arguments)
}
