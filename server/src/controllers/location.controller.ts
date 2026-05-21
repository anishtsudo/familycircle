import type { RequestHandler } from 'express'
import { HttpError } from '../middleware/httpError'
import {
  createLocationBodySchema,
  updateLocationSharingBodySchema,
} from '../validation/location.schema'
import * as locationService from '../services/location.service'

export const create: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const body = createLocationBodySchema.parse(req.body)
  const row = await locationService.createLocationUpdate(req.user.id, body)
  res.status(201).json({
    locationUpdate: {
      id: row.id,
      userId: row.userId,
      latitude: row.latitude,
      longitude: row.longitude,
      city: row.city,
      createdAt: row.createdAt.toISOString(),
    },
  })
}

export const getSharing: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const enabled = await locationService.getLocationSharingEnabled(req.user.id)
  res.status(200).json({ enabled })
}

export const patchSharing: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const body = updateLocationSharingBodySchema.parse(req.body)
  const enabled = await locationService.setLocationSharingEnabled(
    req.user.id,
    body.enabled,
  )
  res.status(200).json({ enabled })
}

export const listLatestForChildren: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'Unauthorized')
  }
  const childLocations =
    await locationService.listLatestChildLocationsForParent(req.user.id)
  res.status(200).json({ childLocations })
}
