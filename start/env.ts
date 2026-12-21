/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),
  STEAM_AWARDS_PLAYLIST_ID: Env.schema.number.optional(),
  VITE_GOOGLE_ANALYTICS_ID: Env.schema.string.optional(),
  EDITORIAL_ADMIN_DISCORD_IDS: Env.schema.string.optional(),
  MCP_OAUTH_ISSUER: Env.schema.string.optional(),
  MCP_OAUTH_JWKS_URL: Env.schema.string.optional(),
  MCP_ALLOWED_ORIGINS: Env.schema.string.optional(),
  EDITORIAL_GENERATION_URL: Env.schema.string.optional(),
  EDITORIAL_GENERATION_TOKEN: Env.schema.string.optional(),
  EDITORIAL_NOTIFICATION_URL: Env.schema.string.optional(),
  EDITORIAL_NOTIFICATION_TOKEN: Env.schema.string.optional(),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string(),
  DB_DATABASE: Env.schema.string(),

  DISCORD_CLIENT_ID: Env.schema.string(),
  GOOGLE_CLIENT_ID: Env.schema.string.optional(),
  GOOGLE_CLIENT_SECRET: Env.schema.string.optional(),

  DISCORD_CLIENT_SECRET: Env.schema.string(),

  DISCORD_REDIRECT_URI: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Variables for configuring the drive package
  |----------------------------------------------------------
  */
  DRIVE_DISK: Env.schema.enum(['s3'] as const),
  AWS_ACCESS_KEY_ID: Env.schema.string(),
  AWS_SECRET_ACCESS_KEY: Env.schema.string(),
  AWS_REGION: Env.schema.string(),
  S3_BUCKET: Env.schema.string(),

  S_3_ENDPOINT: Env.schema.string(),

  S_3_FORCE_PATH_STYLE: Env.schema.boolean(),
})
