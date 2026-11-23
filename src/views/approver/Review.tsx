import { useState } from 'react';
import { navigate, useStore } from '@/lib/store';
import type { Verification } from '@/lib/types';
import { FormulationPanel, ProductGallery, SheetCard } from '@/components/ProductSheet';
import { Alert, Badge, Button, Card, CardHead, Empty, Field, Modal, Mono, PageHeader, Textarea } from '@/components/ui';
import { Info } from '../admin/ProductDetail';

function ResultCard({ title, icon, v }: { title: string; icon: string; v?: Verification }) {
  return (
    <Card>
      <CardHead title={title} icon={icon} action={v && <Badge status={v.result} />} />
      {v ? (
        <dl className="grid gap-4 sm:grid-cols-2">
          <Info label="Checked by">{v.userName ?? 'Unknown'}</Info>
          <Info label="Date">{v.date}</Info>
          <div className="sm:col-span-2">
            <Info label="Remarks">{v.remarks}</Info>
          </div>
          {v.entries.length > 0 && (
            <div className="sm:col-span-2">
              <Info label="Results">
                <ul className="space-y-1">
                  {v.entries.map((e) => (
                    <li key={e.parameter}>
                      <b>{e.parameter}:</b> {e.actual} {e.unit}
                      {e.result ? ` (${e.result})` : ''}
                    </li>
                  ))}
                </ul>
              </Info>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-sm text-muted">No submitted result yet.</p>
      )}
    </Card>
  );
}

// The Approver's view of one product: its images, parts, formulation and sheet details, the
// decision history, and Approve / Reject.
export default function ApproverReview({ id }: { id: string }) {
  const { products, review, approvals, decideProduct } = useStore();
  const [ask, setAsk] = useState<'approve' | 'reject' | null>(null);
  const [remarks, setRemarks] = useState('');
  const [err, setErr] = useState('');
  const p = products.find((x) => x.id === id && !x.archived);
  if (!p)
    return (
      <Card>
        <Empty
          icon="box-seam"
          title="Product not found."
          action={
            <Button variant="outline" onClick={() => navigate('/approver/products')}>
              Back
            </Button>
          }
        />
      </Card>
    );
  const r = review(p);
  if (!r.ready)
    return (
      <Card>
        <Empty
          icon="hourglass-split"
          title="Not ready for approval"
          desc="Only active products can be approved. This one is inactive or still a draft."
          action={
            <Button variant="outline" onClick={() => navigate('/approver/products')}>
              Back
            </Button>
          }
        />
      </Card>
    );
  const history = approvals.filter((a) => a.productId === p.id);
  const open = (k: 'approve' | 'reject') => {
    setRemarks('');
    setErr('');
    setAsk(k);
  };
  const confirm = () => {
    if (ask === 'reject' && !remarks.trim()) return setErr('Give a reason so QA and the Laboratory know what to fix.');
    decideProduct(p.id, ask === 'approve', remarks.trim());
    setAsk(null);
  };

  return (
    <>
      <PageHeader
        title={p.name}
        sub={p.code}
        crumbs={[
          { label: 'Dashboard', to: '/approver' },
          { label: 'Product Approvals', to: '/approver/products' },
          { label: p.code },
        ]}
        actions={
          <>
            <Button variant="outline" icon="arrow-left" onClick={() => navigate('/approver/products')}>
              Back
            </Button>
            <Button variant="outline" icon="x-circle" onClick={() => open('reject')}>
              Reject
            </Button>
            <Button icon="patch-check" onClick={() => open('approve')}>
              Approve
            </Button>
          </>
        }
      />
      {r.decision && (
        <div className="mb-6">
          <Alert
            kind={r.decision.decision === 'Approved' ? 'success' : 'error'}
            title={`${r.decision.decision} by ${r.decision.approverName} on ${r.decision.date} ${r.decision.time}`}
          >
            {r.decision.remarks || 'No remarks.'} You can still change the decision; each one is kept in the history
            below.
          </Alert>
        </div>
      )}
      <div className="space-y-6">
        <Card className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <ProductGallery p={p} clickOnly />
          <div className="space-y-6">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Info label="Product Code">
                <Mono>{p.code}</Mono>
              </Info>
              <Info label="Brand">{p.category}</Info>
              <Info label="Status">
                <Badge status={r.status} />
              </Info>
              <Info label="Last Updated">{p.updated}</Info>
            </dl>
            <div className="border-t border-line pt-4">
              <FormulationPanel p={p} />
            </div>
          </div>
        </Card>
        {/* Older QA and Laboratory results, from before checks were removed, are still shown. */}
        {(r.qa || r.lab) && (
          <div className="grid gap-6 md:grid-cols-2">
            <ResultCard title="QA Result" icon="clipboard-check" v={r.qa} />
            <ResultCard title="Laboratory Result" icon="flask" v={r.lab} />
          </div>
        )}
        <SheetCard p={p} />
        <Card>
          <CardHead title="Approval History" icon="clock-history" />
          {history.length ? (
            <ul className="divide-y divide-line">
              {history.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start gap-3 py-3 text-sm">
                  <Badge status={a.decision} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {a.approverName} · {a.date} {a.time}
                    </div>
                    {a.remarks && <div className="mt-0.5 whitespace-pre-line text-muted">{a.remarks}</div>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No decision yet.</p>
          )}
        </Card>
      </div>
      <Modal
        open={!!ask}
        onClose={() => setAsk(null)}
        title={ask === 'approve' ? 'Approve product?' : 'Reject product?'}
        icon={ask === 'approve' ? 'patch-check' : 'x-circle'}
        footer={
          <>
            <Button variant="outline" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button icon={ask === 'approve' ? 'patch-check' : 'x-circle'} onClick={confirm}>
              {ask === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-muted">
          {ask === 'approve'
            ? `${p.name} (${p.code}) will be marked approved. The Super Admin is notified.`
            : `${p.name} (${p.code}) will be marked rejected. The Super Admin is notified.`}
        </p>
        <Field label={ask === 'approve' ? 'Remarks (optional)' : 'Reason for rejecting'} error={err}>
          <Textarea
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              setErr('');
            }}
            placeholder={ask === 'approve' ? 'Any notes for the record' : 'What needs to be fixed'}
          />
        </Field>
      </Modal>
    </>
  );
}
