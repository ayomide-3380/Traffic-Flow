import { useEffect } from 'react'

export const DEFAULT_PAGE_TITLE = 'TrafficFlow — Urban Intelligence'
export const DEFAULT_PAGE_DESCRIPTION =
  'TrafficFlow delivers live traffic alerts, community-verified incident reports, route planning, and urban mobility analytics.'

export function usePageMeta(title: string, description: string): void {
  useEffect(() => {
    const previousTitle = document.title
    document.title = title

    let metaTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const createdMeta = !metaTag
    if (!metaTag) {
      metaTag = document.createElement('meta')
      metaTag.name = 'description'
      document.head.appendChild(metaTag)
    }
    const previousDescription = metaTag.content
    metaTag.content = description

    return () => {
      document.title = previousTitle || DEFAULT_PAGE_TITLE
      if (createdMeta) {
        metaTag.remove()
      } else {
        metaTag.content = previousDescription || DEFAULT_PAGE_DESCRIPTION
      }
    }
  }, [title, description])
}
