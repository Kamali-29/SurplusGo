import {useEffect, useState} from 'react';
import {X, QrCode, CheckCircle2, Copy, Check} from 'lucide-react';
import {apiRequest} from '../api';

interface QrModalProps {
  donationId: string;
  foodName: string;
  requestId?: string;
  mode: 'view' | 'verify';
  token: string;
  onClose: () => void;
  onVerified?: () => void;
}

export function QrModal({
  donationId,
  foodName,
  requestId,
  mode,
  token,
  onClose,
  onVerified,
}: QrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrToken, setQrToken] = useState<string>('');
  const [enteredCode, setEnteredCode] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{qrDataUrl: string; qrToken: string}>(`/api/donations/${donationId}/qr`, {token})
      .then((res) => {
        if (!active) return;
        setQrDataUrl(res.qrDataUrl);
        setQrToken(res.qrToken);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [donationId, token]);

  async function handleCopy() {
    if (!qrToken) return;
    await navigator.clipboard.writeText(qrToken).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!requestId) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/requests/${requestId}/verify-qr`, {
        method: 'POST',
        token,
        body: {qrToken: enteredCode.trim()},
      });
      onVerified?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2E1F]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#DCE5DF] rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6EDE8]">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#15803D]" aria-hidden="true" />
            <h2 id="qr-modal-title" className="text-base font-semibold text-[#0F241B]">
              {mode === 'verify' ? 'Verify Pickup via QR Code' : 'Pickup Verification QR Code'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4B6358] hover:bg-[#F1F6F3] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#526B5F]">Donation Lot</p>
            <p className="text-sm font-semibold text-[#0F241B] mt-0.5">{foodName}</p>
          </div>

          {loading ? (
            <div className="h-52 flex items-center justify-center bg-[#F8FAF9] border border-[#E6EDE8] rounded-lg">
              <span className="text-sm text-[#526B5F]">Generating verification code...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center bg-[#F8FAF9] border border-[#E6EDE8] rounded-lg p-5">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={`QR verification code for ${foodName}`}
                  className="w-44 h-44 rounded-md border border-[#DCE5DF] bg-white p-2"
                />
              )}
              <div className="mt-3 flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tracking-wide text-[#0A2E1F] tabular-nums">
                  {qrToken}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#15803D] hover:bg-[#E7F3EC] rounded transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-xs text-[#526B5F] text-center mt-2">
                {mode === 'verify'
                  ? 'Scan the donor handoff QR or enter the verification token shown at pickup.'
                  : 'Present this QR code or token to the volunteer or donor at pickup handoff.'}
              </p>
            </div>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleVerify} className="space-y-3">
              <div>
                <label htmlFor="qr-token-input" className="block text-xs font-medium text-[#344E41] mb-1">
                  Enter Verification Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="qr-token-input"
                    type="text"
                    value={enteredCode}
                    onChange={(e) => setEnteredCode(e.target.value)}
                    placeholder="e.g. SMG-BAK-3048"
                    className="flex-1 px-3 py-2 text-sm font-mono uppercase bg-white border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setEnteredCode(qrToken)}
                    className="px-3 py-2 text-xs font-medium text-[#15803D] bg-[#ECF4EF] hover:bg-[#DCEAE2] rounded-lg whitespace-nowrap shrink-0 transition-colors"
                  >
                    Simulate Scan
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#4B6358] hover:bg-[#F1F6F3] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Verifying...' : 'Confirm Pickup'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
