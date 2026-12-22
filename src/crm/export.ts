import { Capacitor } from '@capacitor/core'

export async function exportCsv(name: string, content: string) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'), import('@capacitor/share'),
    ])
    const file = await Filesystem.writeFile({
      path: name, data: content, directory: Directory.Cache, encoding: Encoding.UTF8,
    })
    await Share.share({ title: 'Milling Works report', files: [file.uri] })
    return
  }
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
