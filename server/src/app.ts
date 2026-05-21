import cors from 'cors'
import express, { type Express } from 'express'
import apiRoutes from './routes'
import { errorHandler } from './middleware/errorHandler'

export function createApp(): Express {
  const app = express()

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? true,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  app.use('/api', apiRoutes)

  app.use((_req, res) => {
    res.status(404).json({ message: 'Not found' })
  })

  app.use(errorHandler)

  return app
}
