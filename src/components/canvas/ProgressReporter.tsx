import { useEffect } from 'react'
import { useProgress } from '@react-three/drei'
import { useLoading } from '../../store/useLoading'

/**
 * Reports real asset-loading progress into the DOM-side loading store.
 *
 * Lives inside the Canvas because `useProgress` tracks three's loading manager;
 * the overlay lives outside it because it must render before three is fetched.
 */
export function ProgressReporter() {
  const { progress, active } = useProgress()
  const setProgress = useLoading((state) => state.setProgress)
  const setPhase = useLoading((state) => state.setPhase)

  useEffect(() => {
    setProgress(progress)
  }, [progress, setProgress])

  useEffect(() => {
    // `active` covers the gap before the loader registers anything, when
    // progress still reads 0 and would otherwise look finished.
    if (!active && progress >= 100) setPhase('ready')
    else setPhase('asset')
  }, [active, progress, setPhase])

  return null
}
