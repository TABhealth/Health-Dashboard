import { createServer } from 'node:http'
// Explicit loopback bind; no proxy, credentials, real provider fetch or outbound request.
export async function startImportMock(groups, pageSize = 17) {
  const control = { failures: [], requests: [], groups, watermark: Math.floor(Date.now() / 1000) }
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || !req.url.startsWith('/measure?')) {
      res.writeHead(404).end()
      return
    }
    const url = new URL(req.url, 'http://127.0.0.1'),
      offset = Number(url.searchParams.get('offset')),
      since = Number(url.searchParams.get('lastupdate'))
    control.requests.push({ offset, since })
    if (control.failures.length) {
      const status = control.failures.shift()
      res.writeHead(status, { 'retry-after': '0', 'content-type': 'application/json' }).end('{}')
      return
    }
    const data = control.groups.filter((g) => g.modified > since),
      more = offset + pageSize < data.length ? 1 : 0
    res.writeHead(200, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        status: 0,
        body: {
          timezone: 'Europe/Berlin',
          updatetime: control.watermark,
          more,
          offset: offset + pageSize,
          measuregrps: data.slice(offset, offset + pageSize),
        },
      }),
    )
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    control,
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}
