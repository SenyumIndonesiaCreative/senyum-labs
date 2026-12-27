import type { MediaRef } from './types'

/**
 * What a picture from a video is called: after its file, and after the moment if its author chose one.
 * The build uses this too, so nothing that needs Vite may be imported here.
 */
export const stillOf = ({ fileId, moment }: Pick<MediaRef, 'fileId' | 'moment'>) =>
  moment === undefined ? fileId : `${fileId}.${moment}`
