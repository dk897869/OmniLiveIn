import { useState } from 'react';
import { HelpCircle, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppSelector } from '../../redux/store';
import { useCreateSupportTicketMutation, useGetMyTicketsQuery } from '../../redux/api';
import { getErrorMessage } from '../../utils/format';

export default function SupportPage() {
  const user = useAppSelector((s) => s.auth.user);
  const { data: tickets } = useGetMyTicketsQuery();
  const [createTicket, { isLoading }] = useCreateSupportTicketMutation();
  const [form, setForm] = useState({
    name: user?.fullName || '',
    email: user?.email || '',
    subject: '',
    category: 'general',
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createTicket(form).unwrap();
      toast.success('Support ticket submitted!');
      setForm({ ...form, subject: '', message: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <HelpCircle className="w-7 h-7 text-cyan" />
        <div>
          <h1 className="text-2xl font-extrabold">Help & Support</h1>
          <p className="text-xs text-muted">Report billing issues, bugs, or safety appeals.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass-card-purple rounded-3xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Your Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="omni-input"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="omni-input"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="omni-input"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="omni-input"
          >
            <option value="general">General</option>
            <option value="billing">Billing / Razorpay</option>
            <option value="technical">Technical / Video</option>
            <option value="safety">Safety / Appeal</option>
            <option value="account">Account</option>
          </select>
        </div>
        <textarea
          required
          rows={4}
          minLength={10}
          placeholder="Describe your issue..."
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="omni-input resize-none"
        />
        <button type="submit" disabled={isLoading} className="btn-blue-gradient w-full">
          <Send className="w-4 h-4" /> {isLoading ? 'Submitting...' : 'Submit Ticket'}
        </button>
      </form>

      {Boolean(tickets?.data.length) && (
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <h2 className="font-bold">My Tickets</h2>
          <div className="divide-y divide-white/5">
            {tickets!.data.map((t) => (
              <div key={String(t._id)} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{String(t.subject)}</p>
                  <p className="text-xs text-muted capitalize">{String(t.category)}</p>
                  {t.adminReply ? (
                    <p className="text-xs text-cyan mt-1">Reply: {String(t.adminReply)}</p>
                  ) : null}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] capitalize">
                  {String(t.status)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
