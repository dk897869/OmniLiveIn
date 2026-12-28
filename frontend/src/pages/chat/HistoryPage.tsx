import { useState } from 'react';
import { Clock, MessageCircle, Video } from 'lucide-react';
import { useGetChatHistoryQuery } from '../../redux/api';
import { EmptyState, SkeletonCard } from '../../components/LoadingState';
import { formatDuration } from '../../utils/format';

export default function HistoryPage() {
  const [filter, setFilter] = useState<'all' | 'text' | 'video'>('all');
  const { data, isLoading } = useGetChatHistoryQuery({ mode: filter });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Chat History</h1>
        <p className="text-xs text-muted mt-1">
          Only session metadata is stored by default. Private messages are ephemeral.
        </p>
      </div>

      {/* Filter Tabs matching reference #2 */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-surface/90 border border-white/10">
        {(['all', 'text', 'video'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`py-2 rounded-xl text-xs sm:text-sm font-semibold capitalize transition ${
              filter === tab
                ? 'bg-blue-gradient text-white shadow-neon-blue'
                : 'text-muted hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : data?.data.length ? (
        <div className="glass-panel rounded-3xl divide-y divide-white/5 overflow-hidden">
          {data.data.map((item) => (
            <div
              key={item.sessionId}
              className="p-4 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                    item.mode === 'video'
                      ? 'bg-primary/20 text-purple-300'
                      : 'bg-cyan/15 text-cyan'
                  }`}
                >
                  {item.mode === 'video' ? (
                    <Video className="w-5 h-5" />
                  ) : (
                    <MessageCircle className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{item.partnerAlias}</p>
                  <p className="text-xs text-muted capitalize">
                    {item.mode} chat • {item.preference.replace('_', ' ')} • {item.partnerCountry}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono font-semibold text-cyan">
                  {formatDuration(item.durationSeconds)}
                </p>
                <p className="text-[11px] text-muted">
                  {new Date(item.startedAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Clock className="w-7 h-7" />}
          title="No chat sessions yet"
          description="Your completed random text and video chat session metadata will appear here."
        />
      )}
    </div>
  );
}
