import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('playlists', (table) => {
      table.boolean('is_featured').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable('playlists', (table) => table.dropColumn('is_featured'))
  }
}
