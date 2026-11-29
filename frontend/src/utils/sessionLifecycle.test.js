import assert from 'node:assert/strict';
import test from 'node:test';
import {
  requestOfficialDashboardStartup,
  requestSecureSession,
  uploadWithSessionRecovery,
} from './sessionLifecycle.js';

function response(status, body = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  };
}

const validProfile = {
  filename: 'apnomart-sales-data.csv',
  row_count: 1200,
  column_count: 15,
  columns: [],
};

test('loads readiness and profile before completing dashboard startup', async () => {
  const requests = [];
  const fetchImpl = async (...args) => {
    requests.push(args);
    if (args[0] === '/api/session/create') {
      return response(201, { session_id: 'server-issued-token' });
    }
    if (args[0] === '/ready') {
      return response(200, {
        ready: true,
        dataset_available: true,
        message: 'Official ApnoMart dataset is ready.',
      });
    }
    return response(200, validProfile);
  };

  const result = await requestOfficialDashboardStartup(fetchImpl);

  assert.equal(result.session.session_id, 'server-issued-token');
  assert.deepEqual(result.profile, validProfile);
  assert.deepEqual(requests.map(([url]) => url), [
    '/api/session/create',
    '/ready',
    '/api/data/profile',
  ]);
  assert.deepEqual(requests[1][1], undefined);
  assert.deepEqual(requests[2][1], {
    headers: { 'X-Session-ID': 'server-issued-token' },
  });
});

test('treats readiness HTTP 503 as an unavailable official dataset', async () => {
  const requests = [];
  const fetchImpl = async (...args) => {
    requests.push(args);
    if (args[0] === '/api/session/create') {
      return response(201, { session_id: 'server-issued-token' });
    }
    return response(503, { detail: 'Official ApnoMart dataset file is missing.' });
  };

  await assert.rejects(
    requestOfficialDashboardStartup(fetchImpl),
    error => error.kind === 'dataset' && /dataset file is missing/i.test(error.message),
  );
  assert.deepEqual(requests.map(([url]) => url), ['/api/session/create', '/ready']);
});

test('sends the session ID when the official profile request fails', async () => {
  let profileRequest;
  const fetchImpl = async (...args) => {
    if (args[0] === '/api/session/create') {
      return response(201, { session_id: 'server-issued-token' });
    }
    if (args[0] === '/ready') {
      return response(200, { ready: true, dataset_available: true });
    }
    profileRequest = args;
    return response(401, { detail: 'Invalid session.' });
  };

  await assert.rejects(
    requestOfficialDashboardStartup(fetchImpl),
    error => error.kind === 'dataset' && /Invalid session/.test(error.message),
  );
  assert.deepEqual(profileRequest[1], {
    headers: { 'X-Session-ID': 'server-issued-token' },
  });
});

test('rejects malformed readiness and profile responses', async () => {
  const malformedReadiness = async url => (
    url === '/api/session/create'
      ? response(201, { session_id: 'server-issued-token' })
      : response(200, { message: 'not a readiness response' })
  );
  await assert.rejects(
    requestOfficialDashboardStartup(malformedReadiness),
    error => error.kind === 'backend' && /invalid readiness response/i.test(error.message),
  );

  const malformedProfile = async url => {
    if (url === '/api/session/create') {
      return response(201, { session_id: 'server-issued-token' });
    }
    if (url === '/ready') {
      return response(200, { ready: true, dataset_available: true });
    }
    return response(200, { filename: 'apnomart-sales-data.csv' });
  };
  await assert.rejects(
    requestOfficialDashboardStartup(malformedProfile),
    error => error.kind === 'dataset' && /profile is invalid/i.test(error.message),
  );
});

test('classifies a failed readiness request as backend unavailable', async () => {
  const fetchImpl = async url => (
    url === '/api/session/create'
      ? response(201, { session_id: 'server-issued-token' })
      : response(500, { detail: 'Internal error.' })
  );

  await assert.rejects(
    requestOfficialDashboardStartup(fetchImpl),
    error => error.kind === 'backend' && /Internal error/.test(error.message),
  );
});

test('rejects unsuccessful or malformed session-creation responses', async () => {
  await assert.rejects(
    requestOfficialDashboardStartup(async () => response(503, { detail: 'Backend unavailable.' })),
    /Backend unavailable/,
  );
  await assert.rejects(
    requestOfficialDashboardStartup(async () => response(201, {})),
    /invalid session token/i,
  );
});

test('startup can be retried after readiness fails', async () => {
  let sessionCount = 0;
  let readinessCount = 0;
  const fetchImpl = async url => {
    if (url === '/api/session/create') {
      sessionCount += 1;
      return response(201, { session_id: `token-${sessionCount}` });
    }
    if (url === '/ready') {
      readinessCount += 1;
      return readinessCount === 1
        ? response(503, { detail: 'Dataset unavailable.' })
        : response(200, { ready: true, dataset_available: true });
    }
    return response(200, validProfile);
  };

  await assert.rejects(requestOfficialDashboardStartup(fetchImpl));
  const retryResult = await requestOfficialDashboardStartup(fetchImpl);

  assert.equal(sessionCount, 2);
  assert.equal(readinessCount, 2);
  assert.equal(retryResult.session.session_id, 'token-2');
  assert.deepEqual(retryResult.profile, validProfile);
});

test('creates a new secure session from the backend', async () => {
  let request;
  const session = await requestSecureSession(async (...args) => {
    request = args;
    return response(201, { session_id: 'server-issued-token' });
  });

  assert.deepEqual(request, ['/api/session/create', { method: 'POST' }]);
  assert.equal(session.session_id, 'server-issued-token');
});

test('recovers an expired upload session and retries the same file once', async () => {
  const file = { name: 'dataset.csv' };
  const uploadAttempts = [];
  let sessionReplaced;
  let creationCount = 0;

  const result = await uploadWithSessionRecovery({
    file,
    session: { session_id: 'expired-token' },
    uploadFile: async (uploadedFile, sessionId) => {
      uploadAttempts.push({ uploadedFile, sessionId });
      return response(uploadAttempts.length === 1 ? 401 : 201, { ok: true });
    },
    createSession: async () => {
      creationCount += 1;
      return { session_id: 'fresh-server-token' };
    },
    onSessionReplaced: session => { sessionReplaced = session; },
  });

  assert.equal(result.status, 201);
  assert.equal(creationCount, 1);
  assert.equal(uploadAttempts.length, 2);
  assert.equal(uploadAttempts[0].uploadedFile, file);
  assert.equal(uploadAttempts[1].uploadedFile, file);
  assert.equal(uploadAttempts[0].sessionId, 'expired-token');
  assert.equal(uploadAttempts[1].sessionId, 'fresh-server-token');
  assert.deepEqual(sessionReplaced, { session_id: 'fresh-server-token' });
});

test('does not retry indefinitely when the fresh session is rejected', async () => {
  let attempts = 0;

  await assert.rejects(
    uploadWithSessionRecovery({
      file: { name: 'dataset.csv' },
      session: { session_id: 'expired-token' },
      uploadFile: async () => {
        attempts += 1;
        return response(401);
      },
      createSession: async () => ({ session_id: 'fresh-but-rejected-token' }),
      onSessionReplaced: () => {},
    }),
    /new secure session was rejected/i,
  );

  assert.equal(attempts, 2);
});

test('rejects a malformed fresh session without retrying upload', async () => {
  let attempts = 0;
  let replaced = false;

  await assert.rejects(
    uploadWithSessionRecovery({
      file: { name: 'dataset.csv' },
      session: { session_id: 'expired-token' },
      uploadFile: async () => {
        attempts += 1;
        return response(401);
      },
      createSession: async () => ({ session_id: '  ' }),
      onSessionReplaced: () => { replaced = true; },
    }),
    /valid secure session/i,
  );

  assert.equal(attempts, 1);
  assert.equal(replaced, false);
});

test('normal upload succeeds without creating or retrying a session', async () => {
  let attempts = 0;
  let creationCount = 0;

  const result = await uploadWithSessionRecovery({
    file: { name: 'dataset.csv' },
    session: { session_id: 'valid-token' },
    uploadFile: async (_file, sessionId) => {
      attempts += 1;
      assert.equal(sessionId, 'valid-token');
      return response(201);
    },
    createSession: async () => {
      creationCount += 1;
      return { session_id: 'unexpected-token' };
    },
    onSessionReplaced: () => {},
  });

  assert.equal(result.status, 201);
  assert.equal(attempts, 1);
  assert.equal(creationCount, 0);
});
