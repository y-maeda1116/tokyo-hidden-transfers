import type { Line } from '../../domain/types.ts'
import { oedoTrack } from '../tracks/oedoTrack.ts'

// 都営大江戸線 全38駅（E01新宿西口→都庁前基点の6の字運転→E38光が丘）。座標は WGS84。
// 座標は OpenStreetMap の route relation (id=3355612, 8019883) の role=stop ノード（停車位置）から取得。
// 蔵前(e11)は浅草線との乗換(kuramae-transfer)参照。
// © OpenStreetMap contributors。
export const oedoLine: Line = {
  id: 'oedo',
  name: '都営大江戸線',
  color: '#b6007a',
  category: 'toei',
  // 線は実際の線路の形で描く（都庁前→新宿西口の区間を含む「6」の字）
  track: oedoTrack,
  stations: [
    { id: 'e01', name: '新宿西口', lineId: 'oedo', lon: 139.6991259, lat: 35.6931378 },
    { id: 'e02', name: '東新宿', lineId: 'oedo', lon: 139.7075537, lat: 35.6979513 },
    { id: 'e03', name: '若松河田', lineId: 'oedo', lon: 139.7183874, lat: 35.6993312 },
    { id: 'e04', name: '牛込柳町', lineId: 'oedo', lon: 139.7255818, lat: 35.6994965 },
    { id: 'e05', name: '牛込神楽坂', lineId: 'oedo', lon: 139.7359264, lat: 35.7009492 },
    { id: 'e06', name: '飯田橋', lineId: 'oedo', lon: 139.7456694, lat: 35.7031771 },
    { id: 'e07', name: '春日', lineId: 'oedo', lon: 139.7527322, lat: 35.7085795 },
    { id: 'e08', name: '本郷三丁目', lineId: 'oedo', lon: 139.7605269, lat: 35.7075797 },
    { id: 'e09', name: '上野御徒町', lineId: 'oedo', lon: 139.7732748, lat: 35.7080416 },
    { id: 'e10', name: '新御徒町', lineId: 'oedo', lon: 139.7818928, lat: 35.7071022 },
    { id: 'e11', name: '蔵前', lineId: 'oedo', lon: 139.7924202, lat: 35.705566 },
    { id: 'e12', name: '両国', lineId: 'oedo', lon: 139.7974842, lat: 35.696861 },
    { id: 'e13', name: '森下', lineId: 'oedo', lon: 139.7983197, lat: 35.6880621 },
    { id: 'e14', name: '清澄白河', lineId: 'oedo', lon: 139.7988284, lat: 35.6825526 },
    { id: 'e15', name: '門前仲町', lineId: 'oedo', lon: 139.7949294, lat: 35.672642 },
    { id: 'e16', name: '月島', lineId: 'oedo', lon: 139.784443, lat: 35.6642025 },
    { id: 'e17', name: '勝どき', lineId: 'oedo', lon: 139.7771843, lat: 35.6589327 },
    { id: 'e18', name: '築地市場', lineId: 'oedo', lon: 139.7668272, lat: 35.6648537 },
    { id: 'e19', name: '汐留', lineId: 'oedo', lon: 139.7602145, lat: 35.6632694 },
    { id: 'e20', name: '大門', lineId: 'oedo', lon: 139.7553731, lat: 35.6567937 },
    { id: 'e21', name: '赤羽橋', lineId: 'oedo', lon: 139.7438912, lat: 35.654987 },
    { id: 'e22', name: '麻布十番', lineId: 'oedo', lon: 139.7361199, lat: 35.6564518 },
    { id: 'e23', name: '六本木', lineId: 'oedo', lon: 139.7319329, lat: 35.6635648 },
    { id: 'e24', name: '青山一丁目', lineId: 'oedo', lon: 139.7241153, lat: 35.6727808 },
    { id: 'e25', name: '国立競技場', lineId: 'oedo', lon: 139.7139227, lat: 35.6800624 },
    { id: 'e26', name: '代々木', lineId: 'oedo', lon: 139.7016424, lat: 35.6835876 },
    { id: 'e27', name: '新宿', lineId: 'oedo', lon: 139.699181, lat: 35.6882153 },
    { id: 'e28', name: '都庁前', lineId: 'oedo', lon: 139.6927735, lat: 35.6907241 },
    { id: 'e29', name: '西新宿五丁目', lineId: 'oedo', lon: 139.6847571, lat: 35.6900311 },
    { id: 'e30', name: '中野坂上', lineId: 'oedo', lon: 139.6828614, lat: 35.6972801 },
    { id: 'e31', name: '東中野', lineId: 'oedo', lon: 139.6832731, lat: 35.7073311 },
    { id: 'e32', name: '中井', lineId: 'oedo', lon: 139.6863936, lat: 35.7140416 },
    { id: 'e33', name: '落合南長崎', lineId: 'oedo', lon: 139.6836262, lat: 35.7232511 },
    { id: 'e34', name: '新江古田', lineId: 'oedo', lon: 139.6704367, lat: 35.7326392 },
    { id: 'e35', name: '練馬', lineId: 'oedo', lon: 139.6544824, lat: 35.7373912 },
    { id: 'e36', name: '豊島園', lineId: 'oedo', lon: 139.6491281, lat: 35.7421716 },
    { id: 'e37', name: '練馬春日町', lineId: 'oedo', lon: 139.6403956, lat: 35.751435 },
    { id: 'e38', name: '光が丘', lineId: 'oedo', lon: 139.6293801, lat: 35.7585523 },
  ],
}
