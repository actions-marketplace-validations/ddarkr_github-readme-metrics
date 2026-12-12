/**Bento uses the standard profile and single-repository data sources. */
export default async function({q}, _context, {imports}) {
  q.raw = true
  if (q.repo)
    await imports.templates.repository(...arguments)
  else
    await imports.plugins.core(...arguments)
}
