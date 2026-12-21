// Run from repository root with the local test server stopped.
import fs from 'node:fs/promises'
import pg from 'pg'

const db = new pg.Client({
  host: 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: 'pos_test',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
})
await db.connect()
try {
  const playlist = JSON.parse(
    await fs.readFile(new URL('./steam-awards-2026.json', import.meta.url), 'utf8')
  )
  const ownerId = Number(process.env.PREVIEW_OWNER_ID)
  if (!Number.isInteger(ownerId) || ownerId < 1) throw new Error('PREVIEW_OWNER_ID requis')
  await db.query('BEGIN')
  const result = await db.query(
    "INSERT INTO playlists(user_id,slug,title,description,accent,is_public,created_at) VALUES($1,'steam-awards-2026',$2,$3,'sky',true,now()) RETURNING id",
    [ownerId, playlist.title, playlist.description]
  )
  const id = result.rows[0].id
  for (const [position, item] of playlist.items.entries()) {
    await db.query(
      'INSERT INTO playlist_items(playlist_id,title,image_url,position,created_at) VALUES($1,$2,$3,$4,now())',
      [id, item.title, '/moment-steam.jpg', position]
    )
  }
  await fs.copyFile(new URL('./steam-apercu.jpg', import.meta.url), 'public/moment-steam.jpg')
  await db.query('COMMIT')
  console.log('Playlist locale créée, ID ' + id)
} catch (error) {
  await db.query('ROLLBACK')
  throw error
} finally {
  await db.end()
}
