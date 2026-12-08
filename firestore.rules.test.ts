/**
 * Payload-First Security TDD specification for Dinlipi Firestore rules.
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-user expense read blocked',
    operation: 'get',
    path: '/users/victim-uid/expenses/exp-1',
    auth: { uid: 'attacker-uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Blanket users collection enumeration blocked',
    operation: 'list',
    path: '/users',
    auth: { uid: 'user-1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity spoofing ownerId on activity create blocked',
    operation: 'create',
    path: '/users/user-1/activities/act-1',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: 'act-1',
      ownerId: 'victim-uid',
      categoryId: 'cat-act-office',
      title: 'Work',
      start: '2026-12-08T09:00:00.000Z',
      end: '2026-12-08T10:00:00.000Z',
      durationMin: 60,
      tags: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow ghost field injection blocked by hasOnly',
    operation: 'create',
    path: '/users/user-1/expenses/exp-1',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: 'exp-1',
      ownerId: 'user-1',
      type: 'expense',
      amount: 100,
      categoryId: 'cat-exp-food',
      accountId: 'acc-cash',
      date: '2026-12-08T10:00:00.000Z',
      tags: [],
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified email write rejected',
    operation: 'create',
    path: '/users/user-1/tasks/task-1',
    auth: { uid: 'user-1', email_verified: false },
    payload: {
      id: 'task-1',
      ownerId: 'user-1',
      title: 'Unverified task',
      priority: 'med',
      categoryId: 'cat-tsk-work',
      status: 'todo',
      subtasks: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID poisoning with invalid characters rejected',
    operation: 'create',
    path: '/users/user-1/tasks/bad$id!@#',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: 'bad$id!@#',
      ownerId: 'user-1',
      title: 'Bad ID',
      priority: 'low',
      categoryId: 'cat-tsk-work',
      status: 'todo',
      subtasks: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned subcollection write without parent user doc rejected',
    operation: 'create',
    path: '/users/ghost-user/activities/act-1',
    auth: { uid: 'ghost-user', email_verified: true },
    payload: {
      id: 'act-1',
      ownerId: 'ghost-user',
      categoryId: 'cat-act-office',
      title: 'Orphan',
      start: '2026-12-08T09:00:00.000Z',
      end: '2026-12-08T10:00:00.000Z',
      durationMin: 30,
      tags: [],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable ownerId/createdAt mutation on profile rejected',
    operation: 'update',
    path: '/users/user-1',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      ownerId: 'user-2',
      displayName: 'Tampered',
      createdAt: '2020-01-01T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged updatedAt timestamp rejected',
    operation: 'create',
    path: '/users/user-1/budgets/bgt-1',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: 'bgt-1',
      ownerId: 'user-1',
      categoryId: 'cat-exp-food',
      month: '2026-12',
      limit: 5000,
      updatedAt: '2020-01-01T00:00:00.000Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value poisoning negative/string amount rejected',
    operation: 'update',
    path: '/users/user-1/expenses/exp-1',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      amount: -500,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized string payload rejected',
    operation: 'create',
    path: '/users/user-1/dailyCheckIns/2026-12-08',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: '2026-12-08',
      ownerId: 'user-1',
      dateKey: '2026-12-08',
      waterGlasses: 4,
      waterGoal: 8,
      journalNote: 'x'.repeat(2000),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Malformed or oversized array payload rejected',
    operation: 'create',
    path: '/users/user-1/activities/act-2',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      id: 'act-2',
      ownerId: 'user-1',
      categoryId: 'cat-act-office',
      title: 'Bad tags',
      start: '2026-12-08T09:00:00.000Z',
      end: '2026-12-08T10:00:00.000Z',
      durationMin: 60,
      tags: [12345],
    },
    expected: 'PERMISSION_DENIED',
  },
];
