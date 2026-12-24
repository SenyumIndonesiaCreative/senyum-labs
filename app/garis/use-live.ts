import { useSyncExternalStore } from 'react'
import { isLive, onLiveChange } from './stage'

/** Whether this page is drawn. The pages are built without drawings, so it starts as false. */
export const useLive = () => useSyncExternalStore(onLiveChange, isLive, () => false)
