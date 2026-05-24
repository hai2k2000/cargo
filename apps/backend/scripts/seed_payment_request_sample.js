#!/usr/bin/env node
const http = require('http');

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:3200';
const ORG = process.env.DEFAULT_ORGANIZATION_ID;
const USER = process.env.DEFAULT_USER_ID || '16fb9612-4c67-4662-9ad4-e5295bc09650';
const PAYMENT_REQUEST_ID = process.env.PAYMENT_REQUEST_ID || '0731a59a-d177-47c6-b4a3-14f80fa366c2';

if (!ORG) {
  console.error('Missing DEFAULT_ORGANIZATION_ID in environment.');
  process.exit(1);
}

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request(BASE + path, {
      method,
      headers: {
        'x-organization-id': ORG,
        'x-user-id': USER,
        'content-type': 'application/json',
        ...(data ? { 'content-length': data.length } : {}),
      },
    }, (res) => {
      let chunks = '';
      res.on('data', (d) => { chunks += d; });
      res.on('end', () => {
        let parsed = chunks;
        try { parsed = JSON.parse(chunks); } catch {}
        if (res.statusCode >= 400) {
          const err = new Error(`HTTP ${res.statusCode} ${method} ${path}: ${chunks}`);
          err.statusCode = res.statusCode;
          err.payload = parsed;
          reject(err);
          return;
        }
        resolve(parsed);
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function getDetail() {
  const res = await request('GET', `/api/payment-requests/${PAYMENT_REQUEST_ID}`);
  return res.data;
}

async function ensureLine(detail, payload) {
  if ((detail.lines || []).some((row) => row.description === payload.description)) return false;
  await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/lines`, payload);
  return true;
}

async function ensureInvoice(detail) {
  if ((detail.invoices || []).some((row) => row.invoiceNumber === 'INV-SAMPLE-0012')) return false;
  await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/invoices`, {
    invoiceNumber: 'INV-SAMPLE-0012',
    invoiceDate: '2026-04-08T00:00:00.000Z',
    invoiceName: 'Nguyen Inspector Services',
    billToName: 'Demo Client',
    currency: 'USD',
    subtotalAmount: 77,
    totalAmount: 77,
  });
  return true;
}

async function ensureAttachment(detail) {
  if ((detail.attachments || []).some((row) => row.fileName === 'invoice-sample-0012.pdf')) return false;
  await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/attachments`, {
    attachmentType: 'INVOICE_FILE',
    fileName: 'invoice-sample-0012.pdf',
    fileUrl: 'https://example.com/files/invoice-sample-0012.pdf',
    mimeType: 'application/pdf',
  });
  return true;
}

async function ensureWorkflow(detail) {
  let current = detail;
  if (current.requestStatus === 'DRAFT') {
    await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/actions/submit`, {});
    current = await getDetail();
  }
  if (current.requestStatus === 'PENDING_COORDINATOR_REVIEW') {
    await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/actions/coordinator-approve`, {});
    current = await getDetail();
  }
  if (current.requestStatus === 'PENDING_FINANCE_REVIEW') {
    await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/actions/finance-approve`, { approvedAmount: 75 });
    current = await getDetail();
  }
  if (current.requestStatus === 'APPROVED') {
    await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/actions/mark-paid`, {
      approvedAmount: 75,
      paidAt: '2026-04-08T07:30:00.000Z',
      transactionReference: 'TXN-SAMPLE-0012',
      notes: 'Seeded paid sample for UI validation',
    });
    current = await getDetail();
  }
  return current;
}

async function ensureProof(detail) {
  const disb = (detail.disbursements || [])[0];
  if (!disb) return false;
  if (disb.paymentProofAttachment?.fileUrl) return false;
  await request('POST', `/api/payment-requests/${PAYMENT_REQUEST_ID}/queue-attach-proof`, {
    paymentDisbursementId: disb.id,
    fileName: 'payment-proof-sample-0012.png',
    fileUrl: 'https://example.com/files/payment-proof-sample-0012.png',
    mimeType: 'image/png',
    notes: 'Seeded proof for sample request',
  });
  return true;
}

(async () => {
  let detail = await getDetail();
  const changes = [];

  if (detail.requestStatus !== 'DRAFT' && !(detail.lines || []).length) {
    console.error(`Request ${detail.requestNo} is already ${detail.requestStatus} with no lines. Use a fresh DRAFT request for full reseed.`);
    process.exit(1);
  }

  if (await ensureLine(detail, {
    lineType: 'INSPECTION_FEE',
    description: 'Lead inspection service fee',
    quantity: 1,
    unit: 'job',
    unitPrice: 65,
    currency: 'USD',
    amountUsd: 65,
    sortOrder: 1,
  })) changes.push('line:inspection_fee');

  detail = await getDetail();
  if (await ensureLine(detail, {
    lineType: 'TRANSPORTATION',
    description: 'Local transport reimbursement',
    quantity: 1,
    unit: 'trip',
    unitPrice: 12,
    currency: 'USD',
    amountUsd: 12,
    sortOrder: 2,
  })) changes.push('line:transportation');

  detail = await getDetail();
  if (await ensureInvoice(detail)) changes.push('invoice');

  detail = await getDetail();
  if (await ensureAttachment(detail)) changes.push('attachment:invoice_file');

  detail = await getDetail();
  detail = await ensureWorkflow(detail);
  changes.push(`status:${detail.requestStatus}`);

  detail = await getDetail();
  if (await ensureProof(detail)) changes.push('attachment:payment_proof');

  detail = await getDetail();
  console.log(JSON.stringify({
    paymentRequestId: detail.id,
    requestNo: detail.requestNo,
    status: detail.requestStatus,
    reconciliationSummary: detail.reconciliationSummary,
    counts: {
      lines: detail.lines?.length || 0,
      invoices: detail.invoices?.length || 0,
      attachments: detail.attachments?.length || 0,
      disbursements: detail.disbursements?.length || 0,
      approvalSteps: detail.approvalSteps?.length || 0,
      alerts: detail.alerts?.length || 0,
    },
    changes,
  }, null, 2));
})().catch((err) => {
  console.error(err && (err.stack || err.message || err));
  process.exit(1);
});
