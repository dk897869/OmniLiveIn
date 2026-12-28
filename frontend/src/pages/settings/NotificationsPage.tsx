import { Bell, CheckCheck } from 'lucide-react';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../../redux/api';
import { useAppDispatch } from '../../redux/store';
import { setUnreadNotifications } from '../../redux/chatSlice';
import { EmptyState, SkeletonCard } from '../../components/LoadingState';
import { useEffect } from 'react';

export default function NotificationsPage() {
  const { data, isLoading } = useGetNotificationsQuery();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAll] = useMarkAllNotificationsReadMutation();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (data?.data.unreadCount !== undefined) {
      dispatch(setUnreadNotifications(data.data.unreadCount));
    }
  }, [data, dispatch]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Notifications</h1>
        {Boolean(data?.data.unreadCount) && (
          <button onClick={() => markAll()} className="btn-glass py-2 px-3.5 text-xs">
            <CheckCheck className="w-4 h-4 text-cyan" /> Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <SkeletonCard />
      ) : data?.data.items.length ? (
        <div className="space-y-2.5">
          {data.data.items.map((n) => (
            <button
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              className={`w-full text-left glass-panel rounded-2xl p-4 transition border ${
                n.isRead ? 'border-white/5 opacity-75' : 'border-cyan/45'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-white">{n.title}</p>
                  <p className="text-xs text-muted mt-1">{n.body}</p>
                </div>
                {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-cyan shrink-0 mt-1" />}
              </div>
              <p className="text-[11px] text-muted/70 mt-2">
                {new Date(n.createdAt).toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Bell className="w-7 h-7" />}
          title="All caught up"
          description="Subscription updates, payment confirmations, and safety alerts appear here."
        />
      )}
    </div>
  );
}
