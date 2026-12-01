import { useEffect, useState } from 'react';
import { Check, Copy, MessageSquareText } from 'lucide-react';
import { Modal } from './Modal';
import { Field } from './ui';
import { useToast } from './Toast';
import { reminderMessage } from '../../../shared/reminder';
import { todayIso } from '../../../shared/dates';
import type { WorklistItem } from '../../../shared/types';

const CLINIC_KEY = 'immunitrack:clinicName';
const SMS_SEGMENT = 160;

/** Composes an SMS reminder for one child. The text can be edited, copied, or opened in the phone's SMS app. */
export function ReminderModal({ items, onClose }: { items: WorklistItem[] | null; onClose: () => void }) {
  const toast = useToast();
  const [clinic, setClinic] = useState(() => localStorage.getItem(CLINIC_KEY) ?? '');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!items) return;
    setCopied(false);
    setMessage(reminderMessage(items, todayIso(), clinic.trim() || undefined));
    // Only regenerate when the dialog opens for a new child or the clinic name changes.
  }, [items, clinic]);

  const first = items?.[0];
  const phone = first?.phone.replace(/[^\d+]/g, '') ?? '';
  const segments = Math.max(1, Math.ceil(message.length / SMS_SEGMENT));

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast('Reminder copied to clipboard');
    } catch {
      toast('Could not access the clipboard. Select the text and copy it manually', 'error');
    }
  }

  return (
    <Modal
      open={items !== null}
      onClose={onClose}
      title="Send reminder"
      description={first ? `${first.patientName}${first.guardianName ? ` · guardian ${first.guardianName}` : ''}` : undefined}
      footer={
        <>
          <button className="btn-secondary" onClick={copy}>
            {copied ? <Check className="size-4 text-good" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? 'Copied' : 'Copy text'}
          </button>
          {phone ? (
            <a className="btn-primary" href={`sms:${phone}?body=${encodeURIComponent(message)}`}>
              <MessageSquareText className="size-4" aria-hidden /> Open in SMS app
            </a>
          ) : (
            <button className="btn-primary" disabled title="No phone number on file">
              <MessageSquareText className="size-4" aria-hidden /> No phone number
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Clinic name" hint="Saved on this device and used in every reminder">
          <input
            className="input"
            value={clinic}
            placeholder="e.g. Unity Primary Health Centre"
            onChange={(e) => {
              setClinic(e.target.value);
              localStorage.setItem(CLINIC_KEY, e.target.value);
            }}
          />
        </Field>
        <Field label="Message" hint={`${message.length} characters · ${segments} SMS ${segments === 1 ? 'segment' : 'segments'}`}>
          <textarea className="input leading-relaxed" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        {first?.phone && (
          <p className="text-sm text-ink-2">
            To: <span className="font-medium text-ink tabular-nums">{first.phone}</span>
          </p>
        )}
      </div>
    </Modal>
  );
}
