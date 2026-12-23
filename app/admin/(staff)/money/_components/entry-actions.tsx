"use client";

import { useActionState } from "react";
import { Banner, Button } from "@/components/ui";
import { approveEntry, approveReceipt, uploadReceipt, type SimpleState } from "../actions";

function Result({ state }: { state: SimpleState }) {
  if (state.error) return <Banner variant="error" title={state.error} />;
  if (state.message) return <Banner variant="success" title={state.message} />;
  return null;
}

export function ApproveEntryForm({ entryId, number }: { entryId: string; number: number }) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(approveEntry, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <Result state={state} />
      {state.message ? null : (
        <>
          <input type="hidden" name="entryId" value={entryId} />
          <Button type="submit" loading={pending} className="self-start">
            Approve entry #{number}
          </Button>
        </>
      )}
    </form>
  );
}

export function ApproveReceiptButton({ documentId }: { documentId: string }) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(approveReceipt, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <Result state={state} />
      {state.message ? null : (
        <>
          <input type="hidden" name="documentId" value={documentId} />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            loading={pending}
            className="self-start"
          >
            The redaction is right: make it public
          </Button>
        </>
      )}
    </form>
  );
}

export function UploadReceiptForm({ entryId }: { entryId: string }) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(uploadReceipt, {});
  return (
    <form action={action} className="flex flex-col gap-3" key={state.message}>
      <Result state={state} />
      <input type="hidden" name="entryId" value={entryId} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="receipt-upload" className="font-semibold">
          Add a receipt photo
        </label>
        <p id="receipt-upload-hint" className="text-sm text-ink-muted">
          A clear photo of the whole receipt (JPEG or PNG, up to 10 MB). Its location and camera
          details are removed when it is saved. It stays private until it is redacted and approved.
        </p>
        <input
          id="receipt-upload"
          name="receipt"
          type="file"
          accept="image/*"
          capture="environment"
          aria-describedby="receipt-upload-hint"
          className="min-h-12 py-2"
          required
        />
      </div>
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Save receipt
      </Button>
    </form>
  );
}
