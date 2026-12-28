import { useState } from 'react';
import { Flag, ShieldBan, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { REPORT_REASONS } from '../constants';
import { getSocket } from '../services/socket';
import { useCreateReportMutation } from '../redux/api';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  sessionId?: string;
  onBlocked?: () => void;
}

export function ReportModal({ open, onClose, sessionId, onBlocked }: ReportModalProps) {
  const [reason, setReason] = useState<string>('harassment');
  const [description, setDescription] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [createReport, { isLoading }] = useCreateReportMutation();

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const socket = getSocket();
      if (sessionId && socket?.connected) {
        await new Promise((resolve) => {
          socket.emit('user:report', { sessionId, reason, description }, resolve);
        });
        if (alsoBlock) {
          await new Promise((resolve) => {
            socket.emit('user:block', { sessionId }, resolve);
          });
          onBlocked?.();
        }
      } else if (sessionId) {
        await createReport({ sessionId, reason, description }).unwrap();
      }
      toast.success(
        alsoBlock
          ? 'Report submitted and user blocked. Thank you for keeping OmniLiveIn safe.'
          : 'Report submitted for safety review.'
      );
      setDescription('');
      onClose();
    } catch {
      toast.error('Unable to submit report right now.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        className="glass-card-purple rounded-3xl w-full max-w-md p-6 relative"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-muted hover:text-white hover:bg-white/10 transition"
          aria-label="Close report dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-2xl bg-danger/15 border border-danger/40 flex items-center justify-center text-danger">
            <Flag className="w-5 h-5" />
          </div>
          <div>
            <h2 id="report-modal-title" className="text-lg font-bold text-white">
              Report User
            </h2>
            <p className="text-xs text-muted">Always free. Private & reviewed by our safety team.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {REPORT_REASONS.map((r) => (
              <label
                key={r.value}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 border cursor-pointer transition ${
                  reason === r.value
                    ? 'bg-danger/15 border-danger/50 text-white'
                    : 'bg-white/5 border-white/10 text-muted hover:border-white/25'
                }`}
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="accent-red-500"
                />
                <span className="text-sm">{r.label}</span>
              </label>
            ))}
          </div>

          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional details to help our team review..."
            rows={3}
            maxLength={1000}
            className="omni-input resize-none"
          />

          <label className="flex items-center gap-2.5 text-sm text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="w-4 h-4 rounded accent-primary"
            />
            <ShieldBan className="w-4 h-4 text-danger" />
            Also block this user and end the chat immediately
          </label>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-glass flex-1">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition disabled:opacity-50"
            >
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
