import type { Station } from './types'

export const STATIONS: Station[] = [
  { code: 'ST001', name: '滨江一号充电站', shortName: '滨江一号站' },
  { code: 'ST002', name: '云谷科技园充电站', shortName: '云谷科技园站' },
  { code: 'ST003', name: '东站枢纽充电站', shortName: '东站枢纽站' },
]

export function getStationName(code: string): string {
  return STATIONS.find((station) => station.code === code)?.shortName ?? code
}
