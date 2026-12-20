export type Role = 'owner' | 'admin' | 'manager' | 'agent' | 'viewer';

export const DOC_TYPES = [
  'Quotation',
  'Invoice',
  'Purchase Order',
  'Proposal',
  'Contract',
  'Delivery Note',
  'Report',
  'Project Completion Certificate',
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type DocStatus =
  | 'draft'
  | 'in_review'
  | 'changes_requested'
  | 'manager_approved'
  | 'sent'
  | 'client_approved'
  | 'archived';

export const STATUS_LABEL: Record<DocStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  changes_requested: 'Changes requested',
  manager_approved: 'Manager approved',
  sent: 'Sent to client',
  client_approved: 'Final approval',
  archived: 'Archived',
};

export const STATUS_CLASS: Record<DocStatus, string> = {
  draft: 'draft',
  in_review: 'review',
  changes_requested: 'changes',
  manager_approved: 'approved',
  sent: 'sent',
  client_approved: 'gold',
  archived: 'archived',
};

export type BlockType =
  | 'logo'
  | 'heading'
  | 'text'
  | 'field'
  | 'items_table'
  | 'totals'
  | 'signature'
  | 'note';

export interface Block {
  id: string;
  type: BlockType;
  label: string;
  /** Field blocks read a variable from the document data; text blocks hold literal copy. */
  value?: string;
  variable?: string;
  align?: 'left' | 'right';
}

export interface TemplateBrand {
  primary: string;
  accent: string;
  gold: string;
  font: string;
  logoText: string;
  logoUrl?: string;
}

export interface Template {
  id: string;
  tenant_id: string;
  name: string;
  type: DocType;
  description: string | null;
  blocks: Block[];
  brand: TemplateBrand;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  tenant_id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
}

export interface LineItem {
  description: string;
  qty: number;
  unit_price: number;
  tax_rate: number;
}

export interface DocumentData {
  client_name?: string;
  client_company?: string;
  client_email?: string;
  date?: string;
  due_date?: string;
  project?: string;
  reference?: string;
  notes?: string;
  currency?: string;
  discount?: number;
}

export interface Doc {
  id: string;
  tenant_id: string;
  number: string;
  title: string;
  type: DocType;
  customer_id: string | null;
  template_id: string | null;
  status: DocStatus;
  data: DocumentData;
  items: LineItem[];
  tags: string[];
  attachments: { name: string; size: number; kind: string; path?: string }[];
  allowed_roles: Role[];
  portal_token: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  owner_id: string | null;
}

export interface DocVersion {
  id: string;
  tenant_id: string;
  document_id: string;
  version: number;
  snapshot: { doc: Partial<Doc>; at: string };
  note: string | null;
  actor: string | null;
  created_at: string;
}

export type ApprovalStep = 'review' | 'manager' | 'client' | 'final';
export type ApprovalStatus = 'pending' | 'approved' | 'changes_requested';

export interface Approval {
  id: string;
  tenant_id: string;
  document_id: string;
  step: ApprovalStep;
  status: ApprovalStatus;
  actor: string | null;
  comment: string | null;
  created_at: string;
}

export interface Workflow {
  id: string;
  tenant_id: string;
  name: string;
  trigger: string;
  action: string;
  config: Record<string, unknown>;
  enabled: boolean;
  runs: number;
  last_run_at: string | null;
  created_at: string;
}

export interface Integration {
  id: string;
  tenant_id: string;
  name: string;
  kind: string;
  endpoint: string | null;
  api_key: string;
  enabled: boolean;
  created_at: string;
}

export interface Activity {
  id: string;
  tenant_id: string;
  document_id: string | null;
  kind: string;
  message: string;
  actor: string | null;
  created_at: string;
}

export interface Member {
  id: string;
  tenant_id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  created_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  logo_url: string | null;
  brand: TemplateBrand;
  plan: string;
  created_at: string;
}

export interface Workspace {
  tenant: Tenant;
  member: Member;
  members: Member[];
  customers: Customer[];
  templates: Template[];
  documents: Doc[];
  versions: DocVersion[];
  approvals: Approval[];
  workflows: Workflow[];
  integrations: Integration[];
  activity: Activity[];
}
