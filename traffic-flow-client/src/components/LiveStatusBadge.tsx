import type { RealtimeStatus } from '../hooks/useRealtime'

interface LiveStatusBadgeProps {
  status: RealtimeStatus
  viewerCount?: number | null
}

export function LiveStatusBadge({ status, viewerCount }: LiveStatusBadgeProps) {
  const isConnected = status === 'connected'

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
      <span
        className={`w-2 h-2 rounded-full ${
          isConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-[#EAB308]'
        }`}
      />
      <span>{isConnected ? 'Live' : 'Reconnecting…'}</span>
      {typeof viewerCount === 'number' && (
        <span className="text-[#64748B] dark:text-[#94A3B8] font-medium">
          · {viewerCount} online
        </span>
      )}
    </span>
  )
}
