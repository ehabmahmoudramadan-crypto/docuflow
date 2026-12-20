import type {
  Activity, Approval, Customer, Doc, DocVersion, Integration, Member, Template, Tenant, Workflow, Workspace,
} from './types';

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const daysAhead = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const MEMBER_ID = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';

export const DEFAULT_BRAND = {
  primary: '#4F46E5',
  accent: '#C7D2FE',
  gold: '#D8A65A',
  font: 'DM Sans',
  logoText: 'NF',
};

const template = (
  id: string,
  name: string,
  type: Template['type'],
  description: string,
  blocks: Template['blocks'],
): Template => ({
  id,
  tenant_id: TENANT_ID,
  name,
  type,
  description,
  blocks,
  brand: DEFAULT_BRAND,
  created_at: daysAgo(30),
  updated_at: daysAgo(4),
});

const baseBlocks = (typeLabel: string) => [
  { id: 'b-logo', type: 'logo' as const, label: 'Company logo' },
  { id: 'b-head', type: 'heading' as const, label: 'Document title', value: typeLabel },
  { id: 'b-client', type: 'field' as const, label: 'Client name', variable: 'client_name' },
  { id: 'b-date', type: 'field' as const, label: 'Issue date', variable: 'date' },
  { id: 'b-items', type: 'items_table' as const, label: 'Items and prices' },
  { id: 'b-totals', type: 'totals' as const, label: 'Totals' },
  { id: 'b-sign', type: 'signature' as const, label: 'Signature' },
];

const TEMPLATES: Template[] = [
  template('t-quote', 'Quotation — standard', 'Quotation', 'Client-ready pricing for a scoped piece of work.', baseBlocks('Quotation')),
  template('t-invoice', 'Invoice — standard', 'Invoice', 'Payment request against a completed milestone.', [
    ...baseBlocks('Invoice'),
    { id: 'b-due', type: 'field' as const, label: 'Due date', variable: 'due_date' },
  ]),
  template('t-po', 'Purchase Order', 'Purchase Order', 'Order confirmation sent to a supplier.', baseBlocks('Purchase Order')),
  template('t-proposal', 'Proposal — project', 'Proposal', 'Scope, approach and commercials in one document.', [
    { id: 'b-logo', type: 'logo' as const, label: 'Company logo' },
    { id: 'b-head', type: 'heading' as const, label: 'Document title', value: 'Proposal' },
    { id: 'b-client', type: 'field' as const, label: 'Client name', variable: 'client_name' },
    { id: 'b-project', type: 'field' as const, label: 'Project', variable: 'project' },
    { id: 'b-text', type: 'text' as const, label: 'Introduction', value: 'This proposal sets out the scope, the approach and the commercials for the work described below.' },
    { id: 'b-items', type: 'items_table' as const, label: 'Items and prices' },
    { id: 'b-totals', type: 'totals' as const, label: 'Totals' },
    { id: 'b-sign', type: 'signature' as const, label: 'Signature' },
  ]),
  template('t-contract', 'Contract — services', 'Contract', 'Signed terms for an engagement.', baseBlocks('Contract')),
  template('t-delivery', 'Delivery Note', 'Delivery Note', 'What was delivered, when, and to whom.', baseBlocks('Delivery Note')),
  template('t-report', 'Report — monthly', 'Report', 'Period reporting with a written summary.', baseBlocks('Report')),
  template('t-cert', 'Project Completion Certificate', 'Project Completion Certificate', 'Formal sign-off that a project is complete.', baseBlocks('Project Completion Certificate')),
];

const CUSTOMERS: Customer[] = [
  { id: 'c-1', tenant_id: TENANT_ID, name: 'Mona Khalil', company: 'Nile Studio', email: 'mona@nilestudio.co', phone: '+20 100 000 1122', notes: 'Retainer client, invoices on the 1st.', created_at: daysAgo(120) },
  { id: 'c-2', tenant_id: TENANT_ID, name: 'Omar Selim', company: 'Delta Contracting', email: 'omar@delta-contracting.com', phone: '+20 122 553 8890', notes: 'Requires purchase orders on every order.', created_at: daysAgo(96) },
  { id: 'c-3', tenant_id: TENANT_ID, name: 'Hala Fahmy', company: 'Fahmy Consulting', email: 'hala@fahmyconsulting.com', phone: '+20 111 204 7712', notes: null, created_at: daysAgo(64) },
  { id: 'c-4', tenant_id: TENANT_ID, name: 'Tarek Nabil', company: 'Bluewave Software', email: 'tarek@bluewave.dev', phone: '+20 128 774 3311', notes: 'Two-week payment terms.', created_at: daysAgo(40) },
  { id: 'c-5', tenant_id: TENANT_ID, name: 'Nour Adel', company: 'Cedar Interiors', email: 'nour@cedarinteriors.eg', phone: '+20 106 445 9902', notes: null, created_at: daysAgo(18) },
];

const doc = (i: number, over: Partial<Doc>): Doc => ({
  id: `d-${i}`,
  tenant_id: TENANT_ID,
  number: '',
  title: '',
  type: 'Quotation',
  customer_id: null,
  template_id: 't-quote',
  status: 'draft',
  data: {},
  items: [],
  tags: [],
  attachments: [],
  allowed_roles: ['owner', 'admin', 'manager', 'agent'],
  portal_token: `tok-${i}`,
  created_at: daysAgo(10),
  updated_at: daysAgo(2),
  archived_at: null,
  owner_id: USER_ID,
  ...over,
});

const DOCUMENTS: Doc[] = [
  doc(1, {
    number: 'QT-2026-0148', title: 'Website redesign — Nile Studio', type: 'Quotation', customer_id: 'c-1',
    status: 'sent', created_at: daysAgo(9), updated_at: daysAgo(1),
    data: { client_name: 'Mona Khalil', client_company: 'Nile Studio', date: daysAgo(9).slice(0, 10), project: 'Website redesign', currency: 'USD', discount: 0 },
    items: [
      { description: 'Discovery and content audit', qty: 1, unit_price: 1200, tax_rate: 0 },
      { description: 'UI design, 9 screens', qty: 9, unit_price: 180, tax_rate: 0 },
      { description: 'Front-end build', qty: 1, unit_price: 3400, tax_rate: 0 },
    ],
    tags: ['design', 'priority'],
  }),
  doc(2, {
    number: 'INV-2026-0091', title: 'Retainer — November', type: 'Invoice', customer_id: 'c-1',
    status: 'client_approved', created_at: daysAgo(24), updated_at: daysAgo(6),
    template_id: 't-invoice',
    data: { client_name: 'Mona Khalil', date: daysAgo(24).slice(0, 10), due_date: daysAhead(-2), currency: 'USD' },
    items: [{ description: 'Monthly retainer — November', qty: 1, unit_price: 2400, tax_rate: 0 }],
    tags: ['retainer'],
  }),
  doc(3, {
    number: 'PO-2026-0034', title: 'Fit-out materials order', type: 'Purchase Order', customer_id: 'c-2',
    status: 'manager_approved', created_at: daysAgo(14), updated_at: daysAgo(3), template_id: 't-po',
    data: { client_name: 'Omar Selim', date: daysAgo(14).slice(0, 10), currency: 'USD' },
    items: [
      { description: 'Oak veneer panels', qty: 24, unit_price: 96, tax_rate: 0 },
      { description: 'Aluminium profiles', qty: 40, unit_price: 22, tax_rate: 0 },
    ],
    tags: ['materials'],
  }),
  doc(4, {
    number: 'PR-2026-0012', title: 'Data platform proposal', type: 'Proposal', customer_id: 'c-4',
    status: 'in_review', created_at: daysAgo(5), updated_at: daysAgo(0), template_id: 't-proposal',
    data: { client_name: 'Tarek Nabil', client_company: 'Bluewave Software', project: 'Reporting data platform', date: daysAgo(5).slice(0, 10), currency: 'USD' },
    items: [
      { description: 'Discovery workshops', qty: 3, unit_price: 900, tax_rate: 0 },
      { description: 'Pipeline build', qty: 1, unit_price: 6200, tax_rate: 0 },
    ],
    tags: ['data'],
  }),
  doc(5, {
    number: 'CT-2026-0007', title: 'Services agreement — Cedar Interiors', type: 'Contract', customer_id: 'c-5',
    status: 'changes_requested', created_at: daysAgo(11), updated_at: daysAgo(1), template_id: 't-contract',
    data: { client_name: 'Nour Adel', date: daysAgo(11).slice(0, 10), currency: 'USD' },
    items: [{ description: 'Interior styling engagement', qty: 1, unit_price: 8600, tax_rate: 0 }],
    tags: ['contract'],
  }),
  doc(6, {
    number: 'DN-2026-0056', title: 'Delivery — phase 1 assets', type: 'Delivery Note', customer_id: 'c-3',
    status: 'draft', created_at: daysAgo(2), updated_at: daysAgo(0), template_id: 't-delivery',
    data: { client_name: 'Hala Fahmy', date: daysAgo(2).slice(0, 10), currency: 'USD' },
    items: [{ description: 'Brand asset pack (phase 1)', qty: 1, unit_price: 0, tax_rate: 0 }],
    tags: [],
  }),
  doc(7, {
    number: 'INV-2026-0088', title: 'Consulting — October', type: 'Invoice', customer_id: 'c-3',
    status: 'archived', created_at: daysAgo(58), updated_at: daysAgo(40), template_id: 't-invoice',
    archived_at: daysAgo(40),
    data: { client_name: 'Hala Fahmy', date: daysAgo(58).slice(0, 10), due_date: daysAgo(28).slice(0, 10), currency: 'USD' },
    items: [{ description: 'Consulting hours — October', qty: 22, unit_price: 95, tax_rate: 0 }],
    tags: ['consulting'],
  }),
  doc(8, {
    number: 'INV-2026-0094', title: 'Milestone 2 — Bluewave', type: 'Invoice', customer_id: 'c-4',
    status: 'sent', created_at: daysAgo(12), updated_at: daysAgo(4), template_id: 't-invoice',
    data: { client_name: 'Tarek Nabil', date: daysAgo(12).slice(0, 10), due_date: daysAhead(5), currency: 'USD' },
    items: [{ description: 'Milestone 2 — pipeline build', qty: 1, unit_price: 3100, tax_rate: 0 }],
    tags: ['milestone'],
  }),
  doc(9, {
    number: 'RP-2026-0003', title: 'Monthly report — November', type: 'Report', customer_id: 'c-1',
    status: 'draft', created_at: daysAgo(7), updated_at: daysAgo(1), template_id: 't-report',
    data: { client_name: 'Mona Khalil', date: daysAgo(7).slice(0, 10), currency: 'USD' },
    items: [],
    tags: ['reporting'],
  }),
  doc(10, {
    number: 'PC-2026-0002', title: 'Completion — Nile Studio redesign', type: 'Project Completion Certificate', customer_id: 'c-1',
    status: 'manager_approved', created_at: daysAgo(3), updated_at: daysAgo(0), template_id: 't-cert',
    data: { client_name: 'Mona Khalil', project: 'Website redesign', date: daysAgo(3).slice(0, 10), currency: 'USD' },
    items: [],
    tags: ['handover'],
  }),
];

const VERSIONS: DocVersion[] = DOCUMENTS.filter((d) => d.status !== 'draft').flatMap((d, i) => [
  { id: `v-${d.id}-2`, tenant_id: TENANT_ID, document_id: d.id, version: 2, snapshot: { doc: { title: d.title, items: d.items }, at: d.updated_at }, note: 'Client wording applied', actor: 'Ehab Mahmoud', created_at: d.updated_at },
  { id: `v-${d.id}-1`, tenant_id: TENANT_ID, document_id: d.id, version: 1, snapshot: { doc: { title: d.title, items: d.items }, at: d.created_at }, note: 'Created from template', actor: 'Ehab Mahmoud', created_at: d.created_at },
].filter(() => i < 9));

const APPROVALS: Approval[] = [
  { id: 'a-1', tenant_id: TENANT_ID, document_id: 'd-4', step: 'review', status: 'pending', actor: 'Ehab Mahmoud', comment: null, created_at: daysAgo(0) },
  { id: 'a-2', tenant_id: TENANT_ID, document_id: 'd-5', step: 'client', status: 'changes_requested', actor: 'Nour Adel', comment: 'Please add the payment schedule to section 4.', created_at: daysAgo(1) },
  { id: 'a-3', tenant_id: TENANT_ID, document_id: 'd-10', step: 'manager', status: 'approved', actor: 'Ehab Mahmoud', comment: 'Numbers match the signed scope.', created_at: daysAgo(0) },
  { id: 'a-4', tenant_id: TENANT_ID, document_id: 'd-2', step: 'final', status: 'approved', actor: 'Mona Khalil', comment: 'Approved.', created_at: daysAgo(6) },
  { id: 'a-5', tenant_id: TENANT_ID, document_id: 'd-3', step: 'manager', status: 'approved', actor: 'Ehab Mahmoud', comment: null, created_at: daysAgo(3) },
];

const WORKFLOWS: Workflow[] = [
  { id: 'w-1', tenant_id: TENANT_ID, name: 'New form submission → quotation', trigger: 'form_submission', action: 'create_document', config: { template: 'Quotation — standard' }, enabled: true, runs: 34, last_run_at: daysAgo(0), created_at: daysAgo(60) },
  { id: 'w-2', tenant_id: TENANT_ID, name: 'Project completes → invoice', trigger: 'project_completed', action: 'create_document', config: { template: 'Invoice — standard' }, enabled: true, runs: 12, last_run_at: daysAgo(2), created_at: daysAgo(60) },
  { id: 'w-3', tenant_id: TENANT_ID, name: 'Payment due in 7 days → alert', trigger: 'payment_due', action: 'send_alert', config: { days: 7 }, enabled: true, runs: 48, last_run_at: daysAgo(1), created_at: daysAgo(60) },
  { id: 'w-4', tenant_id: TENANT_ID, name: 'Bulk generation from CSV', trigger: 'bulk_csv', action: 'create_documents', config: {}, enabled: false, runs: 3, last_run_at: daysAgo(21), created_at: daysAgo(45) },
];

const INTEGRATIONS: Integration[] = [
  { id: 'i-1', tenant_id: TENANT_ID, name: 'Inbound form endpoint', kind: 'api', endpoint: 'rpc/df_ingest', api_key: 'df_live_9f3c1a7e42b8', enabled: true, created_at: daysAgo(60) },
  { id: 'i-2', tenant_id: TENANT_ID, name: 'Accounting sync', kind: 'webhook', endpoint: 'https://hooks.example.com/docuflow', api_key: 'df_live_2b7d4c8e19aa', enabled: false, created_at: daysAgo(30) },
];

const ACTIVITY: Activity[] = [
  { id: 'ac-1', tenant_id: TENANT_ID, document_id: 'd-4', kind: 'review', message: 'Proposal PR-2026-0012 sent for review', actor: 'Ehab Mahmoud', created_at: daysAgo(0) },
  { id: 'ac-2', tenant_id: TENANT_ID, document_id: 'd-5', kind: 'changes', message: 'Nour Adel requested changes on CT-2026-0007', actor: 'Nour Adel', created_at: daysAgo(1) },
  { id: 'ac-3', tenant_id: TENANT_ID, document_id: 'd-1', kind: 'sent', message: 'Quotation QT-2026-0148 sent to Mona Khalil', actor: 'Ehab Mahmoud', created_at: daysAgo(1) },
  { id: 'ac-4', tenant_id: TENANT_ID, document_id: 'd-10', kind: 'approved', message: 'Manager approved PC-2026-0002', actor: 'Ehab Mahmoud', created_at: daysAgo(0) },
  { id: 'ac-5', tenant_id: TENANT_ID, document_id: 'd-8', kind: 'automation', message: 'Payment due alert created for INV-2026-0094', actor: 'Automation', created_at: daysAgo(4) },
];

export function seedWorkspace(): Workspace {
  const tenant: Tenant = {
    id: TENANT_ID,
    name: 'Nile Form Co.',
    logo_url: null,
    brand: DEFAULT_BRAND,
    plan: 'Growth',
    created_at: daysAgo(180),
  };
  const member: Member = {
    id: MEMBER_ID, tenant_id: TENANT_ID, user_id: USER_ID,
    email: 'demo@docuflow.app', full_name: 'Ehab Mahmoud', role: 'owner', created_at: daysAgo(180),
  };
  return {
    tenant,
    member,
    members: [
      member,
      { id: 'm-2', tenant_id: TENANT_ID, user_id: 'u-2', email: 'sara@nileform.co', full_name: 'Sara Adel', role: 'manager', created_at: daysAgo(150) },
      { id: 'm-3', tenant_id: TENANT_ID, user_id: 'u-3', email: 'khaled@nileform.co', full_name: 'Khaled Mostafa', role: 'agent', created_at: daysAgo(90) },
      { id: 'm-4', tenant_id: TENANT_ID, user_id: 'u-4', email: 'finance@nileform.co', full_name: 'Rania Fouad', role: 'viewer', created_at: daysAgo(60) },
    ],
    customers: CUSTOMERS,
    templates: TEMPLATES,
    documents: DOCUMENTS,
    versions: VERSIONS,
    approvals: APPROVALS,
    workflows: WORKFLOWS,
    integrations: INTEGRATIONS,
    activity: ACTIVITY,
  };
}

export const SEED_TEMPLATE_NAMES = TEMPLATES.map((t) => t.name);
