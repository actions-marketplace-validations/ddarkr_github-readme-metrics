/**Keep the embedded pixel art and XHTML layout intact during optimization. */
export default async function({q}, context, {imports}) {
  q.raw = true
  if (q.repo)
    await imports.templates.repository(...arguments)
  else
    await imports.plugins.core(...arguments)
}
