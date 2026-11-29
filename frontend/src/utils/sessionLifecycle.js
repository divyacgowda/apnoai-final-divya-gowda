export async function requestSecureSession(fetchImpl = fetch) {
  const response = await fetchImpl('/api/session/create', { method: 'POST' });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || `Session creation failed: HTTP ${response.status}`);
  }
  if (typeof data.session_id !== 'string' || !data.session_id.trim()) {
    throw new Error('Session creation returned an invalid session token.');
  }

  return data;
}

function startupError(kind, message) {
  const error = new Error(message);
  error.kind = kind;
  return error;
}

function responseDetail(data) {
  return typeof data?.detail === 'string' && data.detail.trim()
    ? data.detail
    : null;
}

export async function requestOfficialDatasetProfile(sessionId, fetchImpl = fetch) {
  let readinessResponse;
  try {
    readinessResponse = await fetchImpl('/ready');
  } catch {
    throw startupError(
      'backend',
      'The backend is unavailable. Check the connection and retry.',
    );
  }

  const readiness = await readinessResponse.json().catch(() => null);
  if (readinessResponse.status === 503) {
    throw startupError(
      'dataset',
      responseDetail(readiness) || 'The official ApnoMart dataset is unavailable.',
    );
  }
  if (!readinessResponse.ok) {
    throw startupError(
      'backend',
      responseDetail(readiness) || `Backend readiness check failed: HTTP ${readinessResponse.status}.`,
    );
  }
  if (
    !readiness
    || typeof readiness.ready !== 'boolean'
    || typeof readiness.dataset_available !== 'boolean'
  ) {
    throw startupError('backend', 'The backend returned an invalid readiness response.');
  }
  if (!readiness.ready || !readiness.dataset_available) {
    throw startupError('dataset', 'The official ApnoMart dataset is not ready.');
  }

  let profileResponse;
  try {
    profileResponse = await fetchImpl('/api/data/profile', {
      headers: { 'X-Session-ID': sessionId },
    });
  } catch {
    throw startupError(
      'dataset',
      'The official ApnoMart dataset profile could not be loaded.',
    );
  }

  const profile = await profileResponse.json().catch(() => null);
  if (!profileResponse.ok) {
    throw startupError(
      'dataset',
      responseDetail(profile) || `The official ApnoMart dataset profile could not be loaded (HTTP ${profileResponse.status}).`,
    );
  }
  if (
    !profile
    || typeof profile.filename !== 'string'
    || !profile.filename.trim()
    || !Number.isInteger(profile.row_count)
    || !Number.isInteger(profile.column_count)
    || !Array.isArray(profile.columns)
  ) {
    throw startupError('dataset', 'The official ApnoMart dataset profile is invalid.');
  }

  return profile;
}

export async function requestOfficialDashboardStartup(fetchImpl = fetch) {
  const session = await requestSecureSession(fetchImpl);
  const profile = await requestOfficialDatasetProfile(session.session_id, fetchImpl);
  return { session, profile };
}

export async function uploadWithSessionRecovery({
  file,
  session,
  uploadFile,
  createSession,
  onSessionReplaced,
}) {
  if (!session?.session_id) {
    throw new Error('A secure session is required before uploading.');
  }

  let response = await uploadFile(file, session.session_id);
  if (response.status !== 401) return response;

  const freshSession = await createSession();
  if (typeof freshSession?.session_id !== 'string' || !freshSession.session_id.trim()) {
    throw new Error('Could not create a valid secure session. Please try again.');
  }

  onSessionReplaced(freshSession);
  response = await uploadFile(file, freshSession.session_id);

  if (response.status === 401) {
    throw new Error('The new secure session was rejected. Please try the upload again.');
  }

  return response;
}
