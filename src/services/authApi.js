import { apiRequest } from './apiClient';
import { clearAuthTokens, getAuthTokens, saveAuthTokens } from './secureTokenStorage';
import { readTokensFromPayload } from './authTokenParser';
import { getCachedData, saveCachedData } from './cacheStorage';

const getTaskId = (task) => task?._id || task?.id || null;
const getTaskWorkspaceId = (task) =>
  task?.workspaceId ||
  task?.workspace?._id ||
  task?.workspace?.id ||
  task?.workspace ||
  null;

const updateCachedWorkspaceTaskList = async (workspaceId, updatedTask, limit = 20) => {
  if (!workspaceId || !updatedTask) return;
  const cacheKey = `workspace_tasks_${workspaceId}_1_${limit}`;
  const cached = await getCachedData(cacheKey);
  if (!cached) return;

  const payload = cached?.data ?? cached;
  const items = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.tasks)
      ? payload.tasks
      : Array.isArray(payload)
        ? payload
        : null;

  if (!items) return;

  const updatedTaskId = getTaskId(updatedTask);
  if (!updatedTaskId) return;

  const merged = items.map(item =>
    String(getTaskId(item)) === String(updatedTaskId) ? { ...item, ...updatedTask } : item
  );

  if (Array.isArray(payload?.items)) {
    await saveCachedData(cacheKey, {
      ...cached,
      data: { ...payload, items: merged },
    });
    return;
  }

  if (Array.isArray(payload?.tasks)) {
    await saveCachedData(cacheKey, {
      ...cached,
      data: { ...payload, tasks: merged },
    });
    return;
  }

  if (Array.isArray(payload)) {
    await saveCachedData(cacheKey, merged);
  }
};

export const registerUser = async ({ name, email, password }) => {
  return apiRequest('/auth/register', {
    method: 'POST',
    includeAuth: false,
    body: { name, email, password },
  });
};

export const loginUser = async ({ email, password }) => {
  const response = await apiRequest('/auth/login', {
    method: 'POST',
    includeAuth: false,
    body: { email, password },
  });

  const { accessToken, refreshToken, data } = readTokensFromPayload(response);

  if (!accessToken || typeof accessToken !== 'string') {
    const payloadKeys = Object.keys(response || {}).join(', ') || 'none';
    const dataKeys =
      data && typeof data === 'object'
        ? Object.keys(data).join(', ') || 'none'
        : `non-object:${typeof data}`;
    throw new Error(`Login response missing valid accessToken. payload keys: [${payloadKeys}] data keys: [${dataKeys}]`);
  }

  await saveAuthTokens({ accessToken, refreshToken });
  return response;
};

export const logoutUser = async () => {
  const tokens = await getAuthTokens();
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      includeAuth: false,
      body: tokens?.refreshToken ? { refreshToken: tokens.refreshToken } : undefined,
    });
  } catch (error) {
    // Local logout should still succeed even if server logout fails.
    console.log('Server logout failed, clearing local session only:', error?.message || error);
  } finally {
    await clearAuthTokens();
  }
};

export const getCurrentUser = async () => {
  return apiRequest('/auth/me', { method: 'GET', includeAuth: true });
};

export const getUserDashboard = async () => {
  const cacheKey = 'dashboard';
  try {
    const response = await apiRequest('/users/dashboard', { method: 'GET', includeAuth: true });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const getUserAssignedTasks = async ({ status, priority, page = 1, limit = 10 } = {}) => {
  const params = { page, limit };
  if (status) {
    params.status = Array.isArray(status) ? status.join(',') : status;
  }
  if (priority) {
    params.priority = Array.isArray(priority) ? priority.join(',') : priority;
  }

  const cacheKey = `user_tasks_${params.status || 'all'}_${params.priority || 'all'}_${page}_${limit}`;
  try {
    const response = await apiRequest('/users/tasks', {
      method: 'GET',
      includeAuth: true,
      params,
    });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const createWorkspace = async ({ name, description }) => {
  return apiRequest('/workspaces', {
    method: 'POST',
    includeAuth: true,
    body: { name, description },
  });
};

export const deleteWorkspace = async (workspaceId) => {
  return apiRequest(`/workspaces/${workspaceId}`, {
    method: 'DELETE',
    includeAuth: true,
  });
};

export const leaveWorkspace = async (workspaceId, userId) => {
  return apiRequest(`/workspaces/${workspaceId}/members/${userId}`, {
    method: 'DELETE',
    includeAuth: true,
  });
};

export const removeMemberFromWorkspace = async (workspaceId, userId) => {
  return apiRequest(`/workspaces/${workspaceId}/members/${userId}`, {
    method: 'DELETE',
    includeAuth: true,
  });
};

export const updateMemberRole = async (workspaceId, userId, role) => {
  return apiRequest(`/workspaces/${workspaceId}/members/${userId}`, {
    method: 'PATCH',
    includeAuth: true,
    body: { role },
  });
};

export const getWorkspaceMembers = async (workspaceId, page = 1, limit = 10) => {
  const cacheKey = `workspace_members_${workspaceId}_${page}_${limit}`;
  try {
    const response = await apiRequest(`/workspaces/${workspaceId}/members`, {
      method: 'GET',
      includeAuth: true,
      params: { page, limit },
    });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const addMemberToWorkspace = async (workspaceId, { email, role = 'member' }) => {
  return apiRequest(`/workspaces/${workspaceId}/members`, {
    method: 'POST',
    includeAuth: true,
    body: { email, role },
  });
};

export const createTask = async (workspaceId, { title, description, priority, assignedTo }) => {
  const normalizedTitle = title?.trim();
  const normalizedDescription = description?.trim();

  const payload = {
    title: normalizedTitle,
    description: normalizedDescription || undefined,
    workspaceId,
    priority: priority || undefined,
    assignedTo: assignedTo || undefined,
  };

  const response = await apiRequest('/tasks', {
    method: 'POST',
    includeAuth: true,
    body: payload,
  });

  const data = response?.data ?? response;
  const createdTaskId = getTaskId(data);
  if (createdTaskId) {
    await saveCachedData(`task_details_${createdTaskId}`, response);
  }

  return response;
};

export const getWorkspaceTasks = async (workspaceId, page = 1, limit = 20) => {
  const cacheKey = `workspace_tasks_${workspaceId}_${page}_${limit}`;
  try {
    const response = await apiRequest('/tasks', {
      method: 'GET',
      includeAuth: true,
      params: { workspaceId, page, limit },
    });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const getTaskDetails = async (taskId) => {
  const cacheKey = `task_details_${taskId}`;
  try {
    const response = await apiRequest(`/tasks/${taskId}`, {
      method: 'GET',
      includeAuth: true,
    });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const updateTask = async (taskId, updates) => {
  const response = await apiRequest(`/tasks/${taskId}`, {
    method: 'PATCH',
    includeAuth: true,
    body: updates,
  });

  await saveCachedData(`task_details_${taskId}`, response);

  const data = response?.data ?? response;
  const workspaceId = getTaskWorkspaceId(data);
  if (workspaceId) {
    await updateCachedWorkspaceTaskList(workspaceId, data);
  }

  return response;
};

export const deleteTask = async (taskId) => {
  return apiRequest(`/tasks/${taskId}`, {
    method: 'DELETE',
    includeAuth: true,
  });
};

export const getTaskComments = async (taskId, page = 1, limit = 20) => {
  const cacheKey = `task_comments_${taskId}_${page}_${limit}`;
  try {
    const response = await apiRequest(`/tasks/${taskId}/comments`, {
      method: 'GET',
      includeAuth: true,
      params: { page, limit },
    });
    await saveCachedData(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;
    throw error;
  }
};

export const addTaskComment = async (taskId, content) => {
  return apiRequest(`/tasks/${taskId}/comments`, {
    method: 'POST',
    includeAuth: true,
    body: { content },
  });
};

export const updateTaskComment = async (taskId, commentId, content) => {
  return apiRequest(`/tasks/${taskId}/comments/${commentId}`, {
    method: 'PATCH',
    includeAuth: true,
    body: { content },
  });
};

export const deleteTaskComment = async (taskId, commentId) => {
  return apiRequest(`/tasks/${taskId}/comments/${commentId}`, {
    method: 'DELETE',
    includeAuth: true,
  });
};
