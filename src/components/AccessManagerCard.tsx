import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  emailToGrantId,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { AccessGrant } from '../types';

interface AccessManagerCardProps {
  isPrimaryOwner: boolean;
}

export const AccessManagerCard: React.FC<AccessManagerCardProps> = ({ isPrimaryOwner }) => {
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [emailInput, setEmailInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isPrimaryOwner) {
      setGrants([]);
      return;
    }

    const q = query(collection(db, 'access_grants'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: AccessGrant[] = snap.docs.map((d) => {
          const data = d.data();
          const created =
            data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
          return {
            id: d.id,
            email: String(data.email || ''),
            label: String(data.label || ''),
            grantedBy: String(data.grantedBy || ''),
            createdAtMs: created,
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setGrants(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'access_grants');
      }
    );

    return unsubscribe;
  }, [isPrimaryOwner]);

  if (!isPrimaryOwner) {
    return null;
  }

  const handleAddGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const normalizedEmail = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 120) {
      setErrorMsg('Please enter a valid Google email address.');
      return;
    }

    const grantId = emailToGrantId(normalizedEmail);
    setSaving(true);
    try {
      await setDoc(doc(db, 'access_grants', grantId), {
        email: normalizedEmail,
        label: labelInput.trim().slice(0, 80),
        grantedBy: currentUser.uid,
        createdAt: serverTimestamp(),
      });
      setEmailInput('');
      setLabelInput('');
      setSuccessMsg(`Granted upload & edit access to ${normalizedEmail}.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `access_grants/${grantId}`);
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error ? wrapped.message : 'Unable to grant access right now.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (grant: AccessGrant) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await deleteDoc(doc(db, 'access_grants', grant.id));
      setSuccessMsg(`Revoked access from ${grant.email}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `access_grants/${grant.id}`);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Manage Upload &amp; Edit Access
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Only you and the verified Google accounts listed below can upload, edit, or delete files. Everyone else can browse and download only.
          </p>
        </div>
      </div>

      <form onSubmit={handleAddGrant} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <input
          type="email"
          required
          value={emailInput}
          onChange={(e) => setEmailInput(e.target.value)}
          placeholder="Lecturer or co-admin Gmail (e.g. name@gmail.com)"
          aria-label="Google email to grant access"
          className="min-h-[44px] sm:col-span-6 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <input
          type="text"
          maxLength={80}
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder="Name or role (optional)"
          aria-label="Optional collaborator label"
          className="min-h-[44px] sm:col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] sm:col-span-2 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
        >
          <UserPlus className="h-4 w-4" />
          <span>{saving ? 'Adding...' : 'Grant'}</span>
        </button>
      </form>

      {errorMsg && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      )}
      {successMsg && (
        <p className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {successMsg}
        </p>
      )}

      <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {grants.length === 0 ? (
          <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
            No extra collaborators added yet. Currently only your owner account can upload or edit.
          </div>
        ) : (
          grants.map((grant) => (
            <div
              key={grant.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                  {grant.email}
                </p>
                {grant.label && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{grant.label}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRevoke(grant)}
                aria-label={`Revoke access for ${grant.email}`}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Revoke</span>
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
