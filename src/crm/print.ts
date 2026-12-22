import { Capacitor, registerPlugin } from '@capacitor/core'

const NativePrint = registerPlugin<{ print(): Promise<void> }>('NativePrint')

export async function printDocument() {
  if (Capacitor.isNativePlatform()) await NativePrint.print()
  else window.print()
}
