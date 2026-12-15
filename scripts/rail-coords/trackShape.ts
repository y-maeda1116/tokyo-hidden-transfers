// scripts/rail-coords/trackShape.ts
// OSM route relation の線路（role が空の way）をつないで、路線の形（[lon, lat] の列）を作る。

/** way を `out geom` で取得したときの要素（本スクリプトが使うフィールドのみ）。 */
export interface TrackWay {
  readonly nodes: readonly number[]
  readonly geometry: readonly { readonly lat: number; readonly lon: number }[]
}

/** route relation の要素（`out body` で取得）。 */
export interface RelationElement {
  readonly type: 'relation'
  readonly id: number
  readonly members: readonly { readonly type: string; readonly ref: number; readonly role: string }[]
}

export type Position = [number, number]

/** 取得する Overpass QL（relation 本体と、その way の形）。 */
export function buildTrackQuery(relationId: number): string {
  return `[out:json][timeout:120];rel(${relationId});out body;way(r);out geom;`
}

/**
 * relation の並び順で線路の way を取り出す（純粋関数）。
 * role が空のメンバーが線路。platform（ホーム）などは除く。
 */
export function extractTrackWays(
  elements: readonly { readonly type: string; readonly id: number }[],
  relationId: number,
): TrackWay[] {
  const relation = elements.find(
    (e): e is RelationElement => e.type === 'relation' && e.id === relationId,
  )
  if (!relation) throw new Error(`relation ${relationId} が応答にない`)
  const ways = new Map(
    elements
      .filter((e) => e.type === 'way')
      .map((e) => [e.id, e as unknown as TrackWay] as const),
  )
  return relation.members
    .filter((m) => m.type === 'way' && m.role === '')
    .map((m) => ways.get(m.ref))
    .filter((w): w is TrackWay => w !== undefined)
}

/**
 * way を端点（ノード id）でつないで折れ線にする（純粋関数）。
 * way の向きはそろっていないことがあるので、つながる向きに反転する。
 * つながらない箇所では新しい折れ線を始める（戻り値は折れ線の配列）。
 */
export function chainWays(ways: readonly TrackWay[]): Position[][] {
  const result: Position[][] = []
  let nodes: number[] = []
  let coords: Position[] = []
  const flush = () => {
    if (coords.length >= 2) result.push(coords)
  }
  ways.forEach((way, i) => {
    const wNodes = [...way.nodes]
    const wCoords = way.geometry.map((p): Position => [p.lon, p.lat])
    if (coords.length === 0) {
      // 最初の way は、次の way とつながる向きにそろえる
      const next = ways[i + 1]
      const shouldFlip =
        next !== undefined &&
        !next.nodes.includes(wNodes[wNodes.length - 1]) &&
        next.nodes.includes(wNodes[0])
      nodes = shouldFlip ? wNodes.reverse() : wNodes
      coords = shouldFlip ? wCoords.reverse() : wCoords
      return
    }
    const tail = nodes[nodes.length - 1]
    if (wNodes[0] === tail) {
      nodes.push(...wNodes.slice(1))
      coords.push(...wCoords.slice(1))
    } else if (wNodes[wNodes.length - 1] === tail) {
      nodes.push(...wNodes.reverse().slice(1))
      coords.push(...wCoords.reverse().slice(1))
    } else {
      // つながらなかった way から新しい折れ線を始める
      flush()
      nodes = wNodes
      coords = wCoords
    }
  })
  flush()
  return result
}

/** 座標を小数 6 桁（約 10cm）に丸める。生成ファイルを小さくするため。 */
export function roundPosition([lon, lat]: Position): Position {
  return [Math.round(lon * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6]
}
