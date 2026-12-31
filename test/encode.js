import bencode from 'bencode'
import { arr2text } from 'uint8-util'
import fixtures from 'webtorrent-fixtures'
import parseTorrent, { toTorrentFile } from '../index.js'
import test from 'tape'

test('parseTorrent.toTorrentFile', async t => {
  const parsedTorrent = await parseTorrent(fixtures.leaves.torrent)
  const buf = toTorrentFile(parsedTorrent)
  const doubleParsedTorrent = await parseTorrent(buf)

  t.deepEqual(doubleParsedTorrent, parsedTorrent)
  t.end()
})

test('parseTorrent.toTorrentFile w/ comment field', async t => {
  const parsedTorrent = await parseTorrent(fixtures.leaves.torrent)
  parsedTorrent.comment = 'hi there!'
  const buf = toTorrentFile(parsedTorrent)
  const doubleParsedTorrent = await parseTorrent(buf)

  t.deepEqual(doubleParsedTorrent, parsedTorrent)
  t.end()
})

const a = 'https://a.example/announce'
const b = 'https://b.example/announce'
const c = 'https://c.example/announce'

function torrentWithTrackers (tiers) {
  return bencode.encode({
    announce: tiers[0][0],
    'announce-list': tiers,
    info: fixtures.leaves.parsedTorrent.info
  })
}

function readTiers (torrent) {
  return torrent['announce-list'].map(tier => tier.map(url => arr2text(url)))
}

test('toTorrentFile preserves tracker tiers while announce stays flat', async t => {
  const cases = [
    { tiers: [[a, b]], flat: [a, b] },
    { tiers: [[a, b], [b, c]], flat: [a, b, c] },
    { tiers: [[a], [a], [b]], flat: [a, b] }
  ]
  for (const { tiers, flat } of cases) {
    const parsed = await parseTorrent(torrentWithTrackers(tiers))
    t.deepEqual(parsed.announce, flat)

    const output = toTorrentFile({ ...parsed, comment: 'updated' })
    t.deepEqual(readTiers(bencode.decode(output)), tiers)
    t.equal((await parseTorrent(output)).infoHash, parsed.infoHash)
  }
  t.end()
})

test('toTorrentFile respects edits to the flat tracker list', async t => {
  const parsed = await parseTorrent(torrentWithTrackers([[a, b], [c]]))
  parsed.announce.reverse()
  const output = bencode.decode(toTorrentFile(parsed))
  t.deepEqual(readTiers(output), [[c], [b], [a]])
  t.equal(arr2text(output.announce), c)

  parsed.announce = []
  const cleared = bencode.decode(toTorrentFile(parsed))
  t.deepEqual(cleared['announce-list'], [])
  t.equal(cleared.announce, undefined)
  t.end()
})
