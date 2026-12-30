import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  analyticsQuerySchema,
  bulkLeadsSchema,
  changePasswordSchema,
  commentListQuerySchema,
  commentReplySchema,
  conditionSchema,
  connectInstagramSchema,
  contactListQuerySchema,
  convertLeadSchema,
  createContactSchema,
  createDealSchema,
  createLeadSchema,
  createNoteSchema,
  createPipelineSchema,
  createTaskSchema,
  createUserSchema,
  createWorkflowSchema,
  dealListQuerySchema,
  draftActionSchema,
  idParamSchema,
  IG_DM_MAX_LENGTH,
  leadListQuerySchema,
  loginSchema,
  moveDealSchema,
  notificationListQuerySchema,
  paginationSchema,
  searchQuerySchema,
  sendMessageSchema,
  setupSchema,
  simulateInstagramSchema,
  stageInputSchema,
  taskListQuerySchema,
  testAutoReplySchema,
  timelineQuerySchema,
  updateAutoReplySettingsSchema,
  updateContactSchema,
  updateConversationSchema,
  updateDealSchema,
  updateLeadSchema,
  updateNoteSchema,
  updatePipelineSchema,
  updateSettingsSchema,
  updateTaskSchema,
  updateUserSchema,
  updateWorkflowSchema,
  workflowActionSchema,
  workflowDefinitionSchema,
} from './schemas.js';

/** The user-facing messages a schema reports for `input` (empty when it parses). */
function errorsOf(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

const ID = '3f1c2a4e-8b7d-4c6a-9e2f-1a2b3c4d5e6f';
const OTHER_ID = '7d2e9b10-4c3a-4f5e-8a6b-0c1d2e3f4a5b';
const long = (n: number) => 'x'.repeat(n);

describe('shared field rules', () => {
  it('treats blank optional fields as null', () => {
    const lead = createLeadSchema.parse({ firstName: 'Asha', email: '', phone: ' ' });
    expect(lead.email).toBeNull();
    expect(lead.phone).toBeNull();
    expect(lead.status).toBe('NEW');
  });

  it('trims and lower-cases emails, and explains a bad one', () => {
    expect(createLeadSchema.parse({ firstName: 'A', email: ' Asha@Example.COM ' }).email).toBe(
      'asha@example.com',
    );
    expect(errorsOf(createLeadSchema, { firstName: 'A', email: 'asha' })).toEqual([
      'Enter a valid email address',
    ]);
  });

  it('accepts real phone formats and rejects text or overlong numbers', () => {
    for (const phone of ['+91 98765 43210', '022-2345-6789', '+1 (555) 010-9999']) {
      expect(errorsOf(createLeadSchema, { firstName: 'A', phone })).toEqual([]);
    }
    expect(errorsOf(createLeadSchema, { firstName: 'A', phone: 'call me' })).toEqual([
      'Enter a valid phone number',
    ]);
    expect(errorsOf(createLeadSchema, { firstName: 'A', phone: '1'.repeat(21) })).toEqual([
      'Phone number is too long',
    ]);
  });

  it('names the limit when optional text is too long', () => {
    expect(errorsOf(createLeadSchema, { firstName: 'A', lastName: long(101) })).toEqual([
      'Must be 100 characters or fewer',
    ]);
  });

  it('words unlabelled checks in plain English', () => {
    const r = createLeadSchema.safeParse({ firstName: 'x'.repeat(101), source: 'NOPE' });
    expect(r.success).toBe(false);
    const messages = Object.fromEntries(r.error!.issues.map((i) => [i.path.join('.'), i.message]));
    expect(messages).toEqual({
      firstName: 'Must be 100 characters or fewer',
      source: 'Choose an option',
    });
  });

  it('trims and de-duplicates tags, and caps their number and length', () => {
    expect(createLeadSchema.parse({ firstName: 'A', tags: [' vip ', 'vip', 'hot'] }).tags).toEqual([
      'vip',
      'hot',
    ]);
    expect(createLeadSchema.parse({ firstName: 'A' }).tags).toEqual([]);
    const tooMany = Array.from({ length: 21 }, (_, i) => `tag${i}`);
    expect(errorsOf(createLeadSchema, { firstName: 'A', tags: tooMany })).toEqual([
      'A record can have at most 20 tags',
    ]);
    expect(errorsOf(createLeadSchema, { firstName: 'A', tags: [long(41)] })).toEqual([
      'Tags must be 40 characters or fewer',
    ]);
  });

  it('validates ids', () => {
    expect(idParamSchema.parse({ id: ID })).toEqual({ id: ID });
    expect(errorsOf(idParamSchema, { id: '42' })).toEqual(['Invalid id']);
  });

  it('coerces and bounds pagination', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 25 });
    expect(paginationSchema.parse({ page: '3', limit: '50' })).toEqual({ page: 3, limit: 50 });
    expect(paginationSchema.safeParse({ page: '0' }).success).toBe(false);
    expect(paginationSchema.safeParse({ limit: '101' }).success).toBe(false);
  });
});

describe('auth, users and settings', () => {
  it('normalises the login email', () => {
    expect(loginSchema.parse({ email: ' Admin@LeadOS.app ', password: 'x' }).email).toBe(
      'admin@leados.app',
    );
    expect(errorsOf(loginSchema, { email: 'admin@leados.app', password: '' })).toEqual([
      'Enter your password',
    ]);
  });

  it('enforces the password length on setup and password changes', () => {
    const setup = { companyName: 'Acme', firstName: 'Asha', email: 'a@acme.in' };
    expect(errorsOf(setupSchema, { ...setup, password: 'short' })).toEqual([
      'Password must be at least 8 characters',
    ]);
    expect(
      errorsOf(changePasswordSchema, { currentPassword: 'x', newPassword: long(129) }),
    ).toEqual(['Password must be 128 characters or fewer']);
    expect(setupSchema.parse({ ...setup, password: 'long enough' }).lastName).toBe('');
  });

  it('creates members by default and only knows the defined roles', () => {
    const user = { firstName: 'Ravi', email: 'ravi@acme.in', password: 'password1' };
    expect(createUserSchema.parse(user).role).toBe('MEMBER');
    expect(createUserSchema.safeParse({ ...user, role: 'OWNER' }).success).toBe(false);
    expect(updateUserSchema.safeParse({ status: 'DISABLED' }).success).toBe(true);
  });

  it('upper-cases the currency code and explains a bad one', () => {
    expect(updateSettingsSchema.parse({ defaultCurrency: 'inr' }).defaultCurrency).toBe('INR');
    expect(errorsOf(updateSettingsSchema, { defaultCurrency: 'rupee' })).toEqual([
      'Use a 3-letter currency code, e.g. INR',
    ]);
  });
});

describe('leads and contacts', () => {
  it('fills in lead defaults', () => {
    expect(createLeadSchema.parse({ firstName: 'Asha' })).toMatchObject({
      source: 'MANUAL',
      status: 'NEW',
      tags: [],
    });
  });

  it('rejects WON on create, update and bulk status', () => {
    expect(createLeadSchema.safeParse({ firstName: 'A', status: 'WON' }).success).toBe(false);
    expect(updateLeadSchema.safeParse({ status: 'WON' }).success).toBe(false);
    expect(bulkLeadsSchema.safeParse({ action: 'status', ids: [ID], status: 'WON' }).success).toBe(
      false,
    );
  });

  it('refuses empty updates but lets a blank field clear a value', () => {
    expect(errorsOf(updateLeadSchema, {})).toEqual(['Nothing to update']);
    expect(errorsOf(updateContactSchema, {})).toEqual(['Nothing to update']);
    expect(updateLeadSchema.parse({ company: '' })).toEqual({ company: null });
    expect(updateContactSchema.parse({ jobTitle: ' ' })).toEqual({ jobTitle: null });
  });

  it('reads list filters from repeated or comma-separated query params', () => {
    expect(leadListQuerySchema.parse({ status: 'NEW,QUALIFIED' }).status).toEqual([
      'NEW',
      'QUALIFIED',
    ]);
    expect(leadListQuerySchema.parse({ source: ['WEBSITE', 'REFERRAL'] }).source).toEqual([
      'WEBSITE',
      'REFERRAL',
    ]);
    expect(leadListQuerySchema.parse({ status: '' }).status).toBeUndefined();
    expect(leadListQuerySchema.safeParse({ status: 'NEW,BOGUS' }).success).toBe(false);
  });

  it('sorts lists newest first and accepts me / unassigned / an id as the owner', () => {
    expect(leadListQuerySchema.parse({})).toMatchObject({ sortBy: 'createdAt', sortOrder: 'desc' });
    for (const assignedToId of ['me', 'unassigned', ID]) {
      expect(contactListQuerySchema.safeParse({ assignedToId }).success).toBe(true);
    }
    expect(contactListQuerySchema.safeParse({ assignedToId: 'someone' }).success).toBe(false);
    expect(leadListQuerySchema.parse({ scoreMin: '40' }).scoreMin).toBe(40);
    expect(leadListQuerySchema.safeParse({ scoreMax: '101' }).success).toBe(false);
  });

  it('converts without a deal unless asked', () => {
    expect(convertLeadSchema.parse({}).createDeal).toBe(false);
    expect(convertLeadSchema.parse({ createDeal: true, dealValue: '1500' }).dealValue).toBe(1500);
    expect(convertLeadSchema.safeParse({ dealValue: -1 }).success).toBe(false);
  });

  it('runs each bulk action with its own fields, for 1 to 500 leads', () => {
    expect(bulkLeadsSchema.parse({ action: 'assign', ids: [ID], assignedToId: null })).toEqual({
      action: 'assign',
      ids: [ID],
      assignedToId: null,
    });
    expect(bulkLeadsSchema.safeParse({ action: 'tag', ids: [ID], tag: 'vip' }).success).toBe(true);
    expect(bulkLeadsSchema.safeParse({ action: 'delete', ids: [] }).success).toBe(false);
    expect(
      bulkLeadsSchema.safeParse({ action: 'delete', ids: Array.from({ length: 501 }, () => ID) })
        .success,
    ).toBe(false);
    expect(bulkLeadsSchema.safeParse({ action: 'archive', ids: [ID] }).success).toBe(false);
  });

  it('gives contacts the same blank handling as leads', () => {
    expect(
      createContactSchema.parse({ firstName: 'Meera', company: '', tags: ['a', 'a'] }),
    ).toMatchObject({
      company: null,
      tags: ['a'],
    });
  });
});

describe('pipelines and deals', () => {
  const stages = [{ name: 'New' }, { name: 'Won', isWon: true }, { name: 'Lost', isLost: true }];

  it('accepts a pipeline with one won and one lost stage, keeping the order', () => {
    const pipeline = createPipelineSchema.parse({ name: 'Sales', stages });
    expect(pipeline.isDefault).toBe(false);
    expect(pipeline.stages.map((s) => s.name)).toEqual(['New', 'Won', 'Lost']);
  });

  it('requires exactly one won and one lost stage', () => {
    const base = {
      name: 'Sales',
      stages: [{ name: 'New' }, { name: 'Won', isWon: true }, { name: 'Lost' }],
    };
    expect(createPipelineSchema.safeParse(base).success).toBe(false);
    expect(
      errorsOf(createPipelineSchema, {
        name: 'Sales',
        stages: [...stages, { name: 'Won again', isWon: true }],
      }),
    ).toEqual(['Mark exactly one stage as Won']);
    expect(
      errorsOf(updatePipelineSchema, {
        stages: [{ name: 'New' }, { name: 'Closed', isWon: true, isLost: true }, { name: 'Other' }],
      }),
    ).toEqual(['A stage cannot be both Won and Lost']);
  });

  it('needs at least three stages, but a pipeline update may leave them out', () => {
    expect(errorsOf(createPipelineSchema, { name: 'Sales', stages: stages.slice(1) })).toContain(
      'A pipeline needs at least 3 stages',
    );
    expect(updatePipelineSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });

  it('checks stage colours and probabilities', () => {
    expect(
      stageInputSchema.parse({ name: 'New', color: '#4F46E5', probability: '30' }),
    ).toMatchObject({ color: '#4F46E5', probability: 30, isWon: false, isLost: false });
    expect(errorsOf(stageInputSchema, { name: 'New', color: 'blue' })).toEqual([
      'Use a hex colour like #4F46E5',
    ]);
    expect(stageInputSchema.safeParse({ name: 'New', probability: 101 }).success).toBe(false);
  });

  it('reads deal amounts, currencies and dates from form input', () => {
    const deal = { title: 'Website redesign', pipelineId: ID, stageId: OTHER_ID };
    expect(createDealSchema.parse({ ...deal, value: '', expectedCloseDate: '' })).toMatchObject({
      value: null,
      expectedCloseDate: null,
    });
    const parsed = createDealSchema.parse({
      ...deal,
      value: '2500',
      currency: 'usd',
      expectedCloseDate: '2027-01-31',
    });
    expect(parsed).toMatchObject({ value: 2500, currency: 'USD' });
    expect(parsed.expectedCloseDate).toEqual(new Date('2027-01-31'));
    expect(errorsOf(createDealSchema, { ...deal, value: -5 })).toEqual([
      'Value cannot be negative',
    ]);
    expect(errorsOf(createDealSchema, { ...deal, stageId: 'first' })).toEqual(['Invalid id']);
  });

  it('refuses empty deal updates and treats a blank lost reason as none', () => {
    expect(errorsOf(updateDealSchema, {})).toEqual(['Nothing to update']);
    expect(updateDealSchema.parse({ value: '' })).toEqual({ value: null });
    expect(moveDealSchema.parse({ stageId: ID, lostReason: '' })).toEqual({
      stageId: ID,
      lostReason: null,
    });
  });

  it('filters deals by several statuses', () => {
    expect(dealListQuerySchema.parse({ status: 'OPEN,WON' }).status).toEqual(['OPEN', 'WON']);
    expect(dealListQuerySchema.safeParse({ sortBy: 'probability' }).success).toBe(false);
  });
});

describe('tasks and notes', () => {
  it('fills in task defaults and explains a missing title', () => {
    expect(createTaskSchema.parse({ title: 'Call Asha' })).toMatchObject({
      type: 'FOLLOW_UP',
      priority: 'MEDIUM',
    });
    expect(errorsOf(createTaskSchema, { title: '  ' })).toEqual(['Enter a task title']);
  });

  it('refuses empty task updates', () => {
    expect(errorsOf(updateTaskSchema, {})).toEqual(['Nothing to update']);
    expect(updateTaskSchema.parse({ status: 'COMPLETED' })).toEqual({ status: 'COMPLETED' });
  });

  it('lists tasks by due date, soonest first', () => {
    expect(taskListQuerySchema.parse({})).toMatchObject({ sortBy: 'dueDate', sortOrder: 'asc' });
    expect(taskListQuerySchema.parse({ priority: ['HIGH', 'URGENT'] }).priority).toEqual([
      'HIGH',
      'URGENT',
    ]);
    expect(taskListQuerySchema.safeParse({ due: 'tomorrow' }).success).toBe(false);
  });

  it('attaches a note to exactly one record', () => {
    const message = 'A note must belong to exactly one lead, contact or deal';
    expect(errorsOf(createNoteSchema, { content: 'Called' })).toEqual([message]);
    expect(errorsOf(createNoteSchema, { content: 'Called', relatedLeadId: '' })).toEqual([message]);
    expect(
      errorsOf(createNoteSchema, { content: 'Called', relatedLeadId: ID, relatedDealId: OTHER_ID }),
    ).toEqual([message]);
    expect(createNoteSchema.parse({ content: ' Called ', relatedContactId: ID }).content).toBe(
      'Called',
    );
  });

  it('limits note length', () => {
    expect(errorsOf(createNoteSchema, { content: long(10_001), relatedLeadId: ID })).toEqual([
      'Notes are limited to 10,000 characters',
    ]);
    expect(errorsOf(updateNoteSchema, { content: ' ' })).toEqual(['Write something first']);
  });

  it('pages the timeline by date', () => {
    const query = timelineQuerySchema.parse({ leadId: ID, before: '2026-12-01T10:00:00Z' });
    expect(query.limit).toBe(50);
    expect(query.before).toEqual(new Date('2026-12-01T10:00:00Z'));
  });
});

describe('workflows', () => {
  const trigger = { type: 'LEAD_CREATED' };
  const action = (type: string, config?: unknown) =>
    workflowActionSchema.safeParse(config === undefined ? { type } : { type, config });

  it('validates workflow action configs', () => {
    const ok = workflowDefinitionSchema.safeParse({
      trigger,
      actions: [
        {
          type: 'outbound_webhook',
          config: { url: 'https://example.com/hook', headers: { 'X-Key': 'a' } },
        },
      ],
    });
    expect(ok.success).toBe(true);
    const bad = workflowDefinitionSchema.safeParse({
      trigger,
      actions: [
        { type: 'outbound_webhook', config: { url: 'http://example.com', headers: '{"a":1}' } },
      ],
    });
    expect(bad.success).toBe(false);
  });

  it('only calls webhooks over https', () => {
    expect(
      errorsOf(workflowActionSchema, { type: 'outbound_webhook', config: { url: 'nope' } }),
    ).toContain('Enter a valid URL');
    expect(
      errorsOf(workflowActionSchema, {
        type: 'outbound_webhook',
        config: { url: 'http://example.com/hook' },
      }),
    ).toEqual(['The URL must start with https://']);
    const webhook = workflowActionSchema.parse({
      type: 'outbound_webhook',
      config: { url: 'https://example.com/hook' },
    });
    expect(webhook.config).toEqual({ url: 'https://example.com/hook', headers: {} });
  });

  it('fills in task and notification defaults', () => {
    const task = workflowActionSchema.parse({
      type: 'create_task',
      config: { title: 'Follow up' },
    });
    expect(task.config).toEqual({
      title: 'Follow up',
      taskType: 'FOLLOW_UP',
      priority: 'MEDIUM',
      dueInHours: 24,
      assignTo: 'record_owner',
    });
    expect(action('create_task', { title: 'Later', dueInHours: 24 * 90 + 1 }).success).toBe(false);
    const notify = workflowActionSchema.parse({
      type: 'send_notification',
      config: { recipient: 'all_admins', title: 'New lead' },
    });
    expect(notify.config).toEqual({ recipient: 'all_admins', title: 'New lead', body: '' });
    expect(action('send_notification', { recipient: 'everyone', title: 'Hi' }).success).toBe(false);
  });

  it('checks the remaining action configs', () => {
    expect(action('assign_lead', { strategy: 'round_robin' }).success).toBe(true);
    expect(action('assign_lead', { strategy: 'user', userId: ID }).success).toBe(true);
    expect(action('assign_lead', { strategy: 'user' }).success).toBe(false);
    expect(action('update_lead_status', { status: 'QUALIFIED' }).success).toBe(true);
    expect(action('update_lead_status', { status: 'WON' }).success).toBe(false);
    expect(action('add_tag', { tag: ' ' }).success).toBe(false);
    expect(workflowActionSchema.parse({ type: 'rescore_lead' })).toEqual({
      type: 'rescore_lead',
      config: {},
    });
    expect(action('send_email', {}).success).toBe(false);
  });

  it('nests AND / OR condition groups', () => {
    const condition = {
      type: 'OR',
      conditions: [
        { field: 'source', operator: 'IN', value: ['INSTAGRAM', 'WEBSITE'] },
        { type: 'AND', conditions: [{ field: 'aiScore', operator: 'GREATER_THAN', value: 70 }] },
      ],
    };
    expect(conditionSchema.parse(condition)).toEqual(condition);
    expect(conditionSchema.safeParse({ field: '', operator: 'EQUALS' }).success).toBe(false);
    expect(conditionSchema.safeParse({ field: 'status', operator: 'LIKE' }).success).toBe(false);
  });

  it('needs one to ten actions and defaults the trigger config and conditions', () => {
    expect(errorsOf(workflowDefinitionSchema, { trigger, actions: [] })).toEqual([
      'Add at least one action',
    ]);
    const tags = Array.from({ length: 11 }, () => ({ type: 'add_tag', config: { tag: 'a' } }));
    expect(workflowDefinitionSchema.safeParse({ trigger, actions: tags }).success).toBe(false);
    expect(
      workflowDefinitionSchema.parse({ trigger, actions: [{ type: 'rescore_lead' }] }),
    ).toMatchObject({ trigger: { type: 'LEAD_CREATED', config: {} }, conditions: [] });
  });

  it('creates workflows switched off and refuses empty updates', () => {
    const definition = { trigger, actions: [{ type: 'rescore_lead' }] };
    expect(
      createWorkflowSchema.parse({ name: 'Score', description: '', definition }),
    ).toMatchObject({
      isActive: false,
      description: null,
    });
    expect(errorsOf(updateWorkflowSchema, {})).toEqual(['Nothing to update']);
    expect(updateWorkflowSchema.parse({ isActive: true })).toEqual({ isActive: true });
  });
});

describe('search, analytics and notifications', () => {
  it('needs a search term and caps the results', () => {
    expect(searchQuerySchema.parse({ q: ' asha ' })).toEqual({ q: 'asha', limit: 5 });
    expect(searchQuerySchema.safeParse({ q: ' ' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: 'a', limit: '21' }).success).toBe(false);
  });

  it('defaults analytics to the last 30 days', () => {
    expect(analyticsQuerySchema.parse({})).toEqual({ range: '30d' });
    expect(analyticsQuerySchema.safeParse({ range: '14d' }).success).toBe(false);
  });

  it('reads unreadOnly from a query string', () => {
    expect(notificationListQuerySchema.parse({}).unreadOnly).toBe(false);
    expect(notificationListQuerySchema.parse({ unreadOnly: 'true' }).unreadOnly).toBe(true);
    expect(notificationListQuerySchema.parse({ unreadOnly: true }).unreadOnly).toBe(true);
    expect(notificationListQuerySchema.parse({ unreadOnly: 'false' }).unreadOnly).toBe(false);
  });
});

describe('instagram and auto-reply', () => {
  it('asks for the full access token', () => {
    expect(errorsOf(connectInstagramSchema, { accessToken: 'short' })).toEqual([
      'Paste the full access token from the Meta dashboard',
    ]);
  });

  it("keeps direct messages within Instagram's limit", () => {
    expect(errorsOf(sendMessageSchema, { text: ' ' })).toEqual(['Write a message first']);
    expect(errorsOf(sendMessageSchema, { text: long(IG_DM_MAX_LENGTH + 1) })).toEqual([
      'Instagram messages are limited to 1000 characters',
    ]);
  });

  it('sends a draft as is or edited, or discards it', () => {
    expect(draftActionSchema.parse({ action: 'send' })).toEqual({ action: 'send' });
    expect(draftActionSchema.parse({ action: 'send', text: ' Thanks! ' })).toEqual({
      action: 'send',
      text: 'Thanks!',
    });
    expect(draftActionSchema.parse({ action: 'discard' })).toEqual({ action: 'discard' });
    expect(draftActionSchema.safeParse({ action: 'archive' }).success).toBe(false);
  });

  it('updates a conversation only with something to change', () => {
    expect(errorsOf(updateConversationSchema, {})).toEqual(['Nothing to update']);
    expect(updateConversationSchema.parse({ leadId: '' })).toEqual({ leadId: null });
    expect(updateConversationSchema.safeParse({ markRead: false }).success).toBe(false);
  });

  it('needs a public reply, a private message or both', () => {
    expect(errorsOf(commentReplySchema, { publicReply: ' ', privateReply: '' })).toEqual([
      'Write a public reply, a private message, or both',
    ]);
    expect(commentReplySchema.parse({ publicReply: 'Thanks!' })).toEqual({
      publicReply: 'Thanks!',
    });
    expect(commentReplySchema.parse({ publicReply: '', privateReply: 'Sent you a DM' })).toEqual({
      publicReply: null,
      privateReply: 'Sent you a DM',
    });
    expect(commentReplySchema.safeParse({ privateReply: long(IG_DM_MAX_LENGTH + 1) }).success).toBe(
      false,
    );
  });

  it('filters comments by reply status', () => {
    expect(commentListQuerySchema.parse({ status: 'DRAFT,FAILED' })).toMatchObject({
      status: ['DRAFT', 'FAILED'],
      sortOrder: 'desc',
    });
  });

  it('bounds the auto-reply settings', () => {
    expect(updateAutoReplySettingsSchema.parse({ replyDelaySeconds: '30' })).toEqual({
      replyDelaySeconds: 30,
    });
    expect(updateAutoReplySettingsSchema.safeParse({ replyDelaySeconds: 301 }).success).toBe(false);
    expect(updateAutoReplySettingsSchema.safeParse({ maxRepliesPerDay: 0 }).success).toBe(false);
    expect(errorsOf(updateAutoReplySettingsSchema, { businessInfo: long(8001) })).toEqual([
      'Keep business info under 8,000 characters',
    ]);
    expect(testAutoReplySchema.parse({ text: 'Price?' })).toEqual({ kind: 'dm', text: 'Price?' });
  });

  it('only simulates valid Instagram usernames', () => {
    expect(
      simulateInstagramSchema.safeParse({ kind: 'dm', username: 'asha.k_01', text: 'Hi' }).success,
    ).toBe(true);
    expect(
      errorsOf(simulateInstagramSchema, { kind: 'comment', username: 'asha k', text: 'Hi' }),
    ).toEqual(['Use letters, numbers, dots and underscores']);
  });
});
