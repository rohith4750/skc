import { useState, useEffect } from 'react'

/**
 * Custom hook to safely consume Zustand stores with persistence in Next.js SSR environment,
 * preventing hydration mismatch errors.
 */
export function useHydratedStore<T, F>(
    useStore: (selector: (state: T) => F) => F,
    selector: (state: T) => F,
    defaultValue: F
): F
export function useHydratedStore<T, F>(
    useStore: (selector: (state: T) => F) => F,
    selector: (state: T) => F,
    defaultValue?: F
): F | undefined
export function useHydratedStore<T, F>(
    useStore: any,
    selector: (state: T) => F,
    defaultValue?: F
): F | undefined {
    const result = useStore(selector)
    const [hydrated, setHydrated] = useState(false)

    useEffect(() => {
        setHydrated(true)
    }, [])

    return hydrated ? result : defaultValue
}
